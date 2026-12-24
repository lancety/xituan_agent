/**
 * PDF Lambda entry (production SYNC_INVOKE).
 * Bundled from this file + Backend renderer. HMAC PATCH job status.
 */

import { createHmac } from 'crypto';
import { executePdfJob } from '../../../xituan_backend/src/domains/partner/pdf/partner-pdf-job.worker';
import type { iJobEnvelope } from '../../../xituan_backend/src/shared/jobs/job-envelope.type';

function signCallback(jobId: string, timestamp: string, rawBody: string, secret: string): string {
  const payload = `${jobId}.${timestamp}.${rawBody}`;
  return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

async function patchJob(
  callbackBaseUrl: string,
  jobId: string,
  body: Record<string, unknown>,
  secret: string
): Promise<void> {
  const base = String(callbackBaseUrl || '').replace(/\/$/, '');
  if (!base) {
    throw new Error('callbackBaseUrl is empty');
  }
  if (!secret) {
    throw new Error('JOB_CALLBACK_SECRET is not configured on Lambda');
  }
  const rawBody = JSON.stringify(body);
  const timestamp = String(Date.now());
  const signature = signCallback(jobId, timestamp, rawBody, secret);
  const url = `${base}/api/internal/jobs/${encodeURIComponent(jobId)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-Job-Timestamp': timestamp,
      'X-Job-Signature': signature,
    },
    body: rawBody,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Job callback HTTP ${res.status}: ${text.slice(0, 500)}`);
  }
}

function parseEnvelope(event: unknown): iJobEnvelope {
  if (!event || typeof event !== 'object') {
    throw new Error('Unsupported event shape (expected job envelope)');
  }
  const envelope = event as iJobEnvelope;
  if (!envelope.jobId) {
    throw new Error('envelope.jobId is required');
  }
  return envelope;
}

export async function handler(event: unknown): Promise<{ ok: true }> {
  const secret = (process.env.JOB_CALLBACK_SECRET || '').trim();
  const envelope = parseEnvelope(event);
  try {
    const result = await executePdfJob(envelope);
    await patchJob(
      envelope.callbackBaseUrl,
      envelope.jobId,
      { status: 'SUCCEEDED', result },
      secret
    );
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[pdf-lambda] process failed', message);
    try {
      await patchJob(
        envelope.callbackBaseUrl,
        envelope.jobId,
        { status: 'FAILED', error: message },
        secret
      );
    } catch (cbErr) {
      console.error('[pdf-lambda] failure callback failed', cbErr);
    }
    throw err;
  }
}
