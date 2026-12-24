# PDF Lambda（发货单 / 结算单）

Last updated: 2026-12-24

单一函数 `xituan-pdf-{env}`，按 `(type, schemaVersion)` 渲染。第一期只注册 `PDF_PARTNER_INVOICE` / `PDF_PARTNER_SUMMARY` schemaVersion 1。未知 type / schemaVersion 必须 FAILED。

**Dev / demo / staging：** 不要部署本栈。Backend `pdfInlineWorker` 跑同一套 snapshot → renderer → S3。

Renderer 源码只有一份：`xituan_backend/src/domains/partner/services/pdf-generator.service.ts`。打包时 esbuild 打进 `handler.js`。

## Env（Lambda）

| Variable | Required | Notes |
|----------|----------|--------|
| `JOB_CALLBACK_SECRET` | yes | HMAC PATCH `/api/internal/jobs/:jobId` |
| `MEDIA_BUCKET` | yes | 与 Backend `S3_BUCKET` 同一媒体桶 |
| `AWS_REGION` | Lambda 注入 | IAM role 读 snapshot / logo，写 PDF |

## 打 zip（production CFN）

在本目录：

```bash
npm install
npm run bundle
mkdir -p assets/fonts
cp ../../../xituan_backend/assets/fonts/SimHei-Regular.ttf assets/fonts/
zip -r pdf.zip handler.js package.json assets
```

Windows 可用同样步骤（Git Bash / WSL）。`handler.js` 与 `assets/` 是构建产物，不入库。

部署只走 [`../../aws-setup/10_pdf_jobs.yaml`](../../aws-setup/10_pdf_jobs.yaml)（`Environment=production`）。无 SQS；ECS `SYNC_INVOKE` RequestResponse。
