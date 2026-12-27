# 合作商发货单 / 结算单 PDF（Lambda Jobs）

Last updated: 2026-12-24

框架总览：[async-lambda-jobs-framework.md](./async-lambda-jobs-framework.md)。S3 私有前缀：[s3/README.md](./s3/README.md)。评审底稿：[../docs/partner-pdf-lambda-jobs-review.md](../docs/partner-pdf-lambda-jobs-review.md)。

## 结论

按需生成的发货单、结算单 PDF 走现有 Async Jobs：Backend 写 snapshot → `SYNC_INVOKE` + `waitForTerminal` → worker 出 PDF → completion 回写 `pdfPaths` / `pdfGeneratedVersion`。CMS / 邮件 / 合作方打开的 HTTP 契约不变。

| 环境 | 怎么跑 |
|------|--------|
| **production** | ECS `RequestResponse` Invoke `xituan-pdf-production`（CFN [`10_pdf_jobs.yaml`](../aws-setup/10_pdf_jobs.yaml)） |
| **development / demo / staging** | Backend `pdfInlineWorker`。staging **不得** Invoke 不存在的 `xituan-pdf-staging` |

第一期只做这两种单据、只做同步。不建 PDF SQS。`ASYNC_QUEUE` 对 PDF 直接失败。

## 流程

1. `ensureInvoicePdf` / `ensureInvoiceSummaryPdf`：`pdfGeneratedVersion` 命中且 S3 成品存在 → 直接返回已有 `pdfPath`，不 dispatch。
2. 否则 Backend 组装 snapshot（品名、条码、展示串、冻住的 `generatedAt`），写入 `merchant/{merchantId}/jobs/pdf/{jobId}.json`。
3. 信封 payload 只带 `snapshotKey`、`schemaVersion`、`entityId`、`docContentVersion`、`outputKey`。
4. idempotencyKey：`PDF_PARTNER_INVOICE:{id}:v{n}` / `PDF_PARTNER_SUMMARY:{id}:v{n}`。重出时 `force: true`。
5. Worker 读 snapshot + logo，写成品 PDF。成品 key 仍为 `merchant/{merchantId}/partner/{partnerId}/invoices|invoice-summaries/...`。
6. 成功：completion hook 回写路径与版本，再删 snapshot。失败：不回写 version，snapshot 保留供排查；14 天 lifecycle 兜底。

未知 `type` / `schemaVersion` 必须 FAILED，不能 skip。Breaking change 升 `schemaVersion` 并保留旧 renderer。

## 代码

| 路径 | 作用 |
|------|------|
| `xituan_backend/src/domains/partner/pdf/` | snapshot 类型、DB 组装、S3、enqueue |
| `xituan_backend/src/domains/partner/services/pdf-generator.service.ts` | 无 DB renderer（inline 与 Lambda 共用） |
| `xituan_backend/src/shared/jobs/pdf.inline.worker.ts` | 非 production inline |
| `xituan_agent/lambda/pdf/` | production handler 打包 |
| `xituan_agent/aws-setup/10_pdf_jobs.yaml` | production only，无 SQS |
| `xituan_agent/aws-setup/06_ecs-services.yaml` | ECS `lambda:InvokeFunction` → `xituan-pdf-${Environment}` |

Renderer：`pdf-lib` + `bwip-js` + `SimHei-Regular.ttf`；logo 用商户设置 `logoRect` 的 S3 `GetObject`，不裁切，画进 `180×60`（3:1），失败回退文字 logo。

## 部署（人工）

1. 按 [`lambda/pdf/README.md`](../lambda/pdf/README.md) 打 `pdf.zip`，部署 `10_pdf_jobs.yaml`（仅 production）。
2. 更新 ECS task role（`06_ecs-services.yaml`）使 Backend 能 Invoke。
3. 合并四桶 Deny `merchant/*/jobs/pdf/*`（`prefixes.json` + `apply-cdn-deny.py`）。demo 下次 deploy `demo-media-stack` 会带上该 Sid。
4. 合并 lifecycle 规则 `xituan-pdf-snapshot-expire-14d`。
5. 无 Invoke 权限时 production 生成应失败可见。

2026-12-24 现网已完成：栈 `xituan-pdf-production`、ECS 角色内联策略 `pdf-lambda-invoke`、四桶 Deny、四桶 lifecycle。

## 明确不做（本期）

- 订单 TAX INVOICE / RECEIPT
- 保存后预生成、批量重出、PDF SQS
- 合作方 PDF 成品私有化
- 改 CMS 打开 PDF 的交互
