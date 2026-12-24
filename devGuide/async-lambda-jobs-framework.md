# Async Lambda Jobs 框架（Phase C1 + C2）

Last updated: 2026-12-24

## 结论

Backend 统一旁路任务：写 `platform.async_jobs` → 按环境投递 → 回写 job 状态。

| 环境 | IMAGE_NORMALIZE 怎么跑 |
|------|------------------------|
| **production** | CFN：SQS → Lambda（Sharp）→ HMAC `PATCH /api/internal/jobs/:jobId`；**上传 API 默认 SYNC_INVOKE**（按 `NODE_ENV` 拼 `xituan-{slug}-{env}` RequestResponse；dev/demo inline await）+ **waitForTerminal** |
| **dev / demo** | **无 CFN**；`JOB_SQS_QUEUE_URL` 空 → Backend **inline** Sharp；上传路径 **await run**（同步），异步路径仍 `schedule` |
| 本地手工 | 可选 `local-invoke.js`（agent handler + HMAC），或走 `dispatch` |

| delivery | 语义 |
|----------|------|
| **`SYNC_INVOKE`** | 同步：worker 跑完并完成 status 回调（含 completion hook）后，`dispatch` 才返回；上传默认 |
| **`ASYNC_QUEUE`** | 异步：投递 SQS / inline `schedule` 后立刻返回（fire-and-forget）；回填等后台路径 |

`dispatch({ waitForTerminal: true })`：无论 delivery，都等到 job 终态（SUCCEEDED/FAILED/DEAD）再返回（上传与 SYNC 一起用）。

| 阶段 | 状态 |
|------|------|
| **C1** | 表、dispatcher、HMAC、双 key、投递客户端 |
| **C2** | payload + Lambda 代码 + **production-only** CFN；dev/demo inline |
| **C3** | 上传 enqueue（product/news/logo）+ completion 回写 canonical；**上传默认 sync**；URL 优先 `_w*` |
| C4+ | 存量回填：**桶内全部业务老图**预生成 canonical + `_w*`（**`mode: 'async'`**，不阻塞 HTTP） |

## C3 上传接线

`imageNormalizeEnqueueUtil`（唯一入口）：

- **默认 `mode: 'sync'`**：`SYNC_INVOKE` + `waitForTerminal` → API 在 `_w*` 写好、completion 跑完后再 `res.json`（前端可立刻打 `_w512`）
- **`mode: 'async'`**：`ASYNC_QUEUE` fire-and-forget（仅回填 / 明确不需要立刻展示变体的路径）

上传仍先写 **源 path** 入库存 S3 → sync normalize → completion 按需把业务字段换成 `canonicalKey`。

成功后 `imageNormalizeCompletionHook`：

1. 按 `payload.bind` 把业务字段里的 `sourceKey` 换成 `canonicalKey`
2. **暂不删**临时源（避免误删 `_w*` / 前端仍握着旧 path）；用户删图时用 `removeCatalogImageKeysFromS3` 清兄弟 key
3. 展示：`getContentUrlImage` 对 64/128/256/512 + `.webp`/`.png` 直链 `_w*`

| bind.kind | 实体 |
|-----------|------|
| `product_images` | `products.images[]` |
| `news_images` | `news.images[]` |
| `merchant_logo` / `merchant_logo_rect` | operation settings jsonb（`format: png`） |
| `offer_header_image` / `offer_featured_images` | `offers.header_image` / `featured_images[]` |
| `preorder_header_image` / `preorder_carousel_images` | `preorder_promotes` 头图/轮播 |
| `product_preset_preview` | `product_custom_presets.preview_image_path` |
| `cart_note_images` | 购物车备注图（Site/微信 `upload-images`；`entityId=userId`，可无 merchantId） |
| `order_note_images` | 下单转移后的订单行备注图（`entityId=orderItemId`） |
| `user_avatar` | 用户头像（Site/微信；`entityId=userId`，可无 merchantId） |
| `expense_receipt` | CMS 费用收据图 |
| `print_temp_image` | CMS 打印模板图（`format: png`；path 常嵌在模板 JSON，completion 可不回写） |
| `openim_chat_image` | OpenIM 聊天**图片**附件（`im.message_attachments`；跳过 gif；PDF/文件不 enqueue） |

**覆盖原则（CMS / Site / 小程序 / Platform）：** 凡上传到业务/用户/IM S3 的**图片**均应 `enqueue`。PDF 与其它非图片文件**不**走 IMAGE_NORMALIZE。Platform 当前无图片上传入口，新增时同样接线。

展示（**过渡期**）：`.webp`/`.png` → 优先直链 `_w*`（含 **`_w512`**）；`.jpg`/`.jpeg` → 仍可能走 SIH（**Gate Phase N 清理**）。  
渐进加载：**`_w64` + `_w512`**（≈512）；更大展示 → `_w128` + **canonical**（暂不补 512–2048 中间档）。契约：`getProgressivePair`。  
**前端不暴露 SIH**；需要时由后端把 SIH/Sharp 当处理工具。  
**不做** 展示层 `onError`→SIH。
**终态（C4 + Gate）：业务图只保留 webp / png**；不再支持 jpeg/jpg 主路径。见 post-deploy [`sih-format-allowlist-webp-png`](./post-deploy-ledger/entries/2026-09-sih-format-allowlist-webp-png.md)。

## 状态机

| From | To |
|------|-----|
| PENDING | RUNNING / SUCCEEDED / FAILED / DEAD |
| RUNNING | SUCCEEDED / FAILED / DEAD |
| 终态 | 不可再迁出（同状态回调幂等） |

## 信封（投递体）

| 字段 | 说明 |
|------|------|
| `jobId` | `async_jobs.id` |
| `type` | `epJobType`（含 `IMAGE_NORMALIZE`、PDF_* 占位） |
| `delivery` | `ASYNC_QUEUE` \| `SYNC_INVOKE` |
| `callbackBaseUrl` | dispatch 时解析；**生产 Lambda** 只读信封做 HMAC；inline **不走 HTTP** |
| `payload` | 业务 JSON（见下 IMAGE_NORMALIZE） |

## IMAGE_NORMALIZE payload（C2）

类型：`imageNormalizePayloadUtil` / `iImageNormalizePayload`。

| 字段 | 默认 | 说明 |
|------|------|------|
| `sourceKey` | 必填 | 源 S3 key |
| `bucket` | Backend `S3_BUCKET` / Lambda `MEDIA_BUCKET` | 可覆盖 |
| `format` | `webp` | logo 用 `png` |
| `variants` | `[64,128,256,512]` | 等比例 fit inside（边长上限，不 crop） |
| `maxEdge` | `2048` | canonical 最长边，保比例 |
| `quality` | `80` | |
| `force` | false | true 时覆盖已存在目标 |

命名：源 `…/foo.jpg` → `…/foo.webp` + `…/foo_w64.webp` / `_w128` / `_w256` / **`_w512`** 等。

成功 `result`：`{ sourceKey, canonicalKey, variants, skipped? }`。

## Env / 部署

| 变量 | 用途 |
|------|------|
| `JOB_CALLBACK_SECRET` | 生产 Lambda HMAC；inline 不需要 |
| `JOB_CALLBACK_SECRET_PREVIOUS` | Backend 轮换验签 |
| `JOB_SQS_QUEUE_URL` | **仅 production**（CFN Output）；dev/demo **留空**；异步 `ASYNC_QUEUE` 用 |
| `JOB_IMAGE_NORMALIZE_INLINE` | 可选；`true` 强制 inline（sync/async）；默认=无 queue 时 async inline schedule |
| `NODE_ENV` | 与 CFN `Environment` 一致（ECS 已注入）。IMAGE_NORMALIZE：`production`/`staging` → SYNC 调 `xituan-{jobSlug}-{NODE_ENV}`；`development`/`demo` → inline。PDF：仅 `production` 调 `xituan-pdf-production`，其余环境 inline |

### Demo（单 EC2）

- 不部署 `08_async_image_jobs.yaml`
- 不配 `JOB_SQS_QUEUE_URL`
- `dispatch(IMAGE_NORMALIZE, ASYNC_QUEUE)` → `imageNormalizeInlineWorker`（与本地逻辑同契约：读/写同一业务桶）

### Production CFN（人工）

1. 打 Linux zip：[`lambda/image-normalize/README.md`](../lambda/image-normalize/README.md)  
2. 部署 [`aws-setup/08_async_image_jobs.yaml`](../aws-setup/08_async_image_jobs.yaml)（`Environment=production`）  
3. Output `JobQueueUrl` → GHA secret `JOB_SQS_QUEUE_URL`  
4. Lambda 与 Backend 同一 `JOB_CALLBACK_SECRET`；Backend `NODE_ENV` = CFN `Environment`（无需再配 Lambda 函数名）

## 本地联调

| 方式 | 说明 |
|------|------|
| `dispatch` + inline | Backend 已跑、queue 空 → 与 demo 相同 |
| Fixture | `node local-invoke.js --fixture` |
| 手工 HMAC | 自备 `async_jobs` envelope + `local-invoke.js --envelope`（验生产 handler.js） |
| 批量回填 | `npm run backfill:script:media`（选 job → dry-run → 确认） |

## HMAC（生产 Lambda）

- `PATCH /api/internal/jobs/:jobId`；签名用 current secret  
- C2 只更新 job；业务 path / 删临时 → C3 `jobCompletionNotifier`

## 代码入口

| 路径 | 作用 |
|------|------|
| `shared/jobs/image-normalize.inline.worker.ts` | dev/demo inline |
| `shared/jobs/job-lambda-target.util.ts` | SYNC Lambda 名：`xituan-{slug}-{NODE_ENV}` |
| `xituan_agent/lambda/image-normalize/` | 生产 Lambda 源码 |
| `aws-setup/08_async_image_jobs.yaml` | **production only** |
| `migrations/1710000000352_async_jobs.sql` | 表 |

## Retention（延后）

见 [`planned-work`](./planned-work/registry.md) → `async-jobs-retention`。

## 与后续阶段

| 阶段 | 内容 |
|------|------|
| **C3** | 上传 enqueue + completion；**默认 sync waitForTerminal**；`_w*` URL 优先 |
| **C4** | 存量回填：本机批处理全量老图 → canonical + `_w*`；DB 对齐 webp/png；**终态不再保留 jpeg/jpg 业务主路径** |
| **D** | 合作商发货单 / 结算单 PDF：见 [partner-pdf-lambda-jobs.md](./partner-pdf-lambda-jobs.md)。第一期 `SYNC_INVOKE`；production Lambda `xituan-pdf-production`；dev/demo/staging inline。订单票/收据未做。 |

## 相关文档

- [SIH Phase A/B](./sih-image-size-phase-a.md)
- [媒体 CDN 与 SIH 域名拆分清单](./media-cdn-sih-domain-split.md)（`media`/`wechatMedia`→S3 展示；`SIH`/`wechatSIH`→后端工具）
- [Planned work 台账](./planned-work/README.md)
- [Post-deploy ledger](./post-deploy-ledger/README.md)
- [合作商 PDF Lambda](./partner-pdf-lambda-jobs.md)
