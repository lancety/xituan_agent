# 发货单 / 结算单 PDF 迁 Lambda — 方案评审

Last updated: 2026-12-24

> 未定稿。对照现有 Async Lambda Jobs 框架（IMAGE_NORMALIZE / EXPENSE_RECEIPT_OCR），评估把合作商发货单、结算单 PDF 从 ECS 挪到 Lambda。  
> 框架文档：[async-lambda-jobs-framework.md](../devGuide/async-lambda-jobs-framework.md)（Phase D 仅占位「PDF 异步」）。

## 1. 现状

### 1.1 现有 Jobs 框架（可复用）

| 项 | 约定 |
|----|------|
| 入口 | `JobDispatcherService.dispatch`：写 `platform.async_jobs` → 按 `delivery` 投递 |
| `SYNC_INVOKE` | 生产 `Lambda RequestResponse`；dev/demo **inline await**。上传图默认这条 |
| `ASYNC_QUEUE` | 生产独立 SQS → Lambda；dev/demo queue 空则 inline `schedule` |
| 终态等待 | `waitForTerminal`：等到 SUCCEEDED/FAILED/DEAD（含 completion hook）再返回 HTTP |
| 生产回调 | Worker HMAC `PATCH /api/internal/jobs/:jobId`；业务回写走 `jobCompletionNotifier` |
| 函数命名 | `xituan-{slug}-{NODE_ENV}`，与 CFN `Environment` 对齐 |
| 环境 | **production 才上 CFN**；dev/demo 不部署 Lambda 栈 |

已落地两套 worker：

- IMAGE_NORMALIZE：CFN `08`，独立队列 `JOB_SQS_QUEUE_URL`，ECS 可 SQS + **SYNC Invoke**
- EXPENSE_RECEIPT_OCR：CFN `09`，独立队列 `JOB_EXPENSE_OCR_SQS_QUEUE_URL`（禁止共用压图队列），ECS **只配了 SQS**，未配 OCR 的 `lambda:InvokeFunction`

`epJobType` 已预留 `PDF_PARTNER_INVOICE` / `PDF_PARTNER_SUMMARY`（以及订单票/收据），`job-lambda-target.util` 也预留了 **每种 PDF 一个函数 slug**，但 **delivery / inline / CFN / IAM 都还没接 PDF**。落地时应改成：所有 `PDF_*` 共用一个 slug（例如 `pdf`），不要按单据种类拆函数。

### 1.2 发货单 / 结算单 PDF 现在怎么跑

按需生成，不在保存单据时出 PDF。

| 触发 | 路径 |
|------|------|
| CMS 打开发货单 PDF | `GET /admin/partner-invoices/:id/documents/pdf` → `ensureInvoicePdf` |
| CMS 打开结算单 PDF | `GET /admin/partner-invoice-summaries/:id/documents/pdf` → `ensureInvoiceSummaryPdf` |
| 发邮件 | `ensurePdf` 后再从 S3 取附件 |
| 合作方面向页 | accessKey 校验后同样 `ensureInvoicePdf`，Backend **把 PDF 字节流回客户端** |

版本契约：`doc_content_version` 与 `pdf_generated_version` 一致且 S3 对象存在 → 直接返回已有 `pdfPath`；否则在 **当前 ECS 请求线程** 里：

1. `getMerchantId()` 读财务/运营设置、商户法定抬头
2. 读产品名、条码偏好，查产品表
3. 本地 `assets/fonts/SimHei-Regular.ttf`（约 9.3MB）+ `pdf-lib` / `bwip-js` 画 A4
4. Logo：HTTP GET 媒体 CDN（`logoRect`）
5. 上传 S3：`uploadFileToS3` 会加商户前缀，实际 key 为 `merchant/{merchantId}/partner/{partnerId}/invoices|invoice-summaries/..._v{n}.pdf`
6. 回写 `pdfPaths` + `pdfGeneratedVersion`

CMS 在 PDF 未就绪时会 `message.loading(generatingPdf)`，接口返回后才开新标签。合作方面向页、发邮件同样 **必须等 PDF 字节/路径就绪**。

订单 TAX INVOICE / RECEIPT 是另一套 `order-document-pdf.service`，本次范围外。

## 2. 结论（建议）

**可以、也应该复用现有 Jobs 框架，不要另起一套 PDF 专用投递。**

交互路径与「上传后立刻要 `_w*`」同类：调用方要马上拿到结果 → 默认 **`SYNC_INVOKE` + `waitForTerminal`**。`ASYNC_QUEUE` 留给以后「保存后预生成 / 批量重出」，第一期不必做。

Worker 形态对齐 IMAGE_NORMALIZE：**Lambda 不连 RDS、不进 VPC**。Backend 在 dispatch 前把画 PDF 所需数据打成 snapshot；Lambda 只负责读 snapshot、拉 logo、画 PDF、写 S3、HMAC 回调。`pdfPaths` / `pdfGeneratedVersion` 由 Backend completion hook 回写。

第一期范围建议只做合作商 **发货单 + 结算单**。Lambda 本身按可扩展 `PDF_*` type 注册表设计，订单票/收据以后往同一函数加 renderer。

## 3. 为何不能把现有 `PdfGeneratorService` 原样塞进 Lambda

| 耦合 | 现状 | Lambda 含义 |
|------|------|-------------|
| 请求上下文 | `getMerchantId()` | Lambda 无 HTTP 会话 |
| 数据库 | MerchantSetting / Product / Merchant 仓储 | 现有 worker 都不连库；连库就要 VPC、密钥、连接池 |
| 字体 | `process.cwd()/assets/fonts` | 必须打进 zip 或 Lambda layer |
| Logo | `fetch(CDN URL)` | 应改为 IAM `GetObject`，与 SIH/压图一致 |
| 业务回写 | `PartnerDocumentUrlService` 生成后立刻改库 | 应对齐 C3：worker 只产 S3，hook 改库 |
| 多语言工具 | `PdfMultilingualUtil` 依赖 Backend `iLanguageRequest` | 需抽成无 Express 的纯函数，或 snapshot 里先解析好展示字符串 |

`pdf-lib` + `bwip-js` 是纯 JS，适合 Lambda；不必上 Chromium/Puppeteer。

## 4. 推荐架构

```
CMS / 邮件 / 合作方 PDF 申请
  → Backend ensure*Pdf
      → 版本命中且 S3 存在：直接返回（与现在相同）
      → 否则：组装 snapshot → dispatch(PDF_*, SYNC_INVOKE, waitForTerminal)
          → production: Invoke xituan-pdf-{env}（所有 PDF_* 共用）
          → dev/demo: inline 同一套 renderer registry
      → completion hook 写 pdfPaths / pdfGeneratedVersion
      → 返回 pdfPath（合作方面向页再 GetObject 回字节）
```

### 4.1 一个可扩展的 PDF Lambda

所有 PDF 任务共用 **一个函数、一个 zip、一个字体包**。函数名：`xituan-pdf-{Environment}`。

Handler 不写死发货单/结算单，而是 **type → renderer 注册表**：

```
PDF_RENDERERS[type][schemaVersion] = renderer
// 例：PDF_RENDERERS.PDF_PARTNER_INVOICE[1] = renderPartnerInvoiceV1
```

收到信封后：用 `(type, schemaVersion)` 取 renderer → 读 snapshot → 画 PDF → 写目标 key → HMAC 回调。未知 type 或未知 schemaVersion 直接 FAILED，不要静默 skip（压图 handler 对非本类型是 skip，PDF 共用函数后不能 skip，否则 SYNC 调用方会一直等到超时）。

扩展一种新 PDF 时只加：

1. `epJobType` 新枚举值  
2. Backend 该业务的 snapshot 组装 + ensure 入口  
3. Lambda/inline 注册 `(type, schemaVersion)` renderer  
4. completion hook（若回写字段与现有 PDF 不同）

**不必**新 CFN 函数、新字体包、新 IAM Invoke 目标。`job-lambda-target.util` 里所有 `PDF_*` 映射到同一 slug `pdf`。

第一期注册表只挂发货单、结算单两个 renderer；订单票等以后往同一注册表加。

### 4.1.1 SQS 在这里是干什么的

现有框架有两条投递，**不是 PDF 生成本身要用队列**：

| delivery | 生产怎么跑 | 谁在用 |
|----------|------------|--------|
| `SYNC_INVOKE` | Backend **直接** `lambda:Invoke`（RequestResponse），等函数跑完 | 上传压图默认；PDF 查看/邮件/合作方打开也应走这条 |
| `ASYNC_QUEUE` | Backend 把信封 **SendMessage 进 SQS**，Lambda 被队列触发，HTTP 立刻返回 | 压图回填、OCR 这类不堵请求的后台活 |

SQS 的用途是：**异步、削峰、重试、DLQ**。调用方不需要当场拿到结果时，才把任务丢进队列。

发货单/结算单当前是「点开就要 PDF」，第一期 **可以完全不建 PDF 的 SQS**。没有队列时，`ASYNC_QUEUE` 在 dev/demo 会走 inline schedule；生产若误用 `ASYNC_QUEUE` 且没配 queue URL，delivery 会失败。

256KB 是 **SQS 单条消息上限**。只有以后做「保存后预生成 / 批量重出」并走 `ASYNC_QUEUE` 时才碰到。同步 Invoke 的请求上限是 **6MB**。第一期若 snapshot 放 payload，按 6MB 评估即可；若希望以后无痛接上 SQS，再把 snapshot 放到 S3、payload 只带 key。

独立 SQS（若以后做异步）：`JOB_PDF_SQS_QUEUE_URL`，不要丢进压图或 OCR 队列。

### 4.2 Snapshot 放哪

| 方案 | 优点 | 风险 |
|------|------|------|
| A. 整份 snapshot 放 `envelope.payload` | 实现简单；第一期同步 Invoke 上限 6MB，一般够 | 以后若走 SQS，单条消息 256KB，大结算单可能超 |
| B. Backend 把 snapshot JSON 写入 S3，payload 只带 `snapshotKey` + `entityId` + `docContentVersion` | 同步/以后异步都稳；Lambda 仍不连库 | 多一次 S3；要定 snapshot 前缀与生命周期 |
| C. payload 只带 id，Lambda 回调 Backend 拉数 | payload 最小 | Lambda 依赖 Backend 读接口；同步路径多一跳 |

**SQS 256KB：用 B 解决。** 队列和 Lambda Invoke 只传小信封；大正文在 S3。同步 6MB 通常也够，但 B 让以后接 `ASYNC_QUEUE`、以及更大的订单 PDF 都不用再改投递契约。

#### Snapshot S3 路径（定稿建议）

跟现网 `uploadFileToS3` 一样，落在商户目录下：

```
merchant/{merchantId}/jobs/pdf/{jobId}.json
```

| 段 | 含义 |
|----|------|
| `merchant/{merchantId}/` | 现网所有 `uploadFileToS3` 都会加此前缀 |
| `jobs/pdf/` | 任务中间件，与业务 PDF 成品目录分开 |
| `{jobId}.json` | 等于 `async_jobs.id`，一次 dispatch 一份 |

成品 PDF **不要**改路径，仍写现网：

```
merchant/{merchantId}/partner/{partnerId}/invoices/{fileName}
merchant/{merchantId}/partner/{partnerId}/invoice-summaries/{fileName}
```

Snapshot 含银行账号、合作方邮箱/ABN，必须当 **私有前缀**：登记 `merchant/*/jobs/pdf/*`，CloudFront Deny，禁止 `getContentUrl`。Lambda / Backend 只用 IAM GetObject。不要放到桶根 `jobs/pdf/...`（对不上现网 `merchant/{id}/…` 惯例，私有 Deny 的 `merchant/*/` 模式也罩不住）。

`schemaVersion` 写在 JSON 里，不必写进文件名。同一 `jobId` 只对应一份 snapshot。

生成成功后 completion 可删 snapshot；失败保留便于重试。也可加短生命周期（例如 7 天）。业务重出 PDF 时 **重新从 DB 打当前 schema 的 snapshot**，不依赖旧文件。

产品名、条码、展示用字符串在 Backend 解析进 snapshot。Lambda 不再查库、不再做多语言 fallback。

#### 信封 `payload`（进 SQS / Invoke / `async_jobs.payload`，保持很小）

各 `PDF_*` 共用：

```json
{
  "snapshotKey": "merchant/{merchantId}/jobs/pdf/{jobId}.json",
  "schemaVersion": 1,
  "entityId": "invoice-or-summary-uuid",
  "docContentVersion": 3,
  "outputKey": "merchant/{merchantId}/partner/{partnerId}/invoices/{fileName}_v3.pdf"
}
```

`outputKey` 也可只放在 snapshot 里；信封至少要有 `snapshotKey`。`force` 仍按现框架约定。

#### Snapshot 文件（S3 JSON）

公共头 + 按 `type` 变化的 `body`。日期一律 ISO 字符串；展示用日历日由 renderer 按 `timezone` 格式化。结算单的 Issue/Due 现网用「生成时刻」，snapshot 里要冻住 `generatedAt`，重试才不会改日期。

```json
{
  "schemaVersion": 1,
  "type": "PDF_PARTNER_INVOICE",
  "merchantId": "...",
  "entityId": "...",
  "docContentVersion": 3,
  "generatedAt": "2026-12-24T04:00:00.000Z",
  "timezone": "Australia/Sydney",
  "output": {
    "key": "merchant/{merchantId}/partner/{partnerId}/invoices/{partnerSlug}_{packCode}_v3.pdf",
    "fileName": "{partnerSlug}_{packCode}_v3.pdf",
    "contentType": "application/pdf"
  },
  "merchant": {
    "legalName": "...",
    "abn": "...",
    "logoRectKey": "merchant/.../logo_rect.png",
    "contactNumber": "...",
    "contactEmail": "...",
    "website": "..."
  },
  "bank": {
    "bankName": "...",
    "accountName": "...",
    "bsb": "...",
    "accountNumber": "..."
  },
  "partner": {
    "displayName": "...",
    "clientCode": "DL10001",
    "emailDisplay": "...",
    "abn": "..."
  },
  "address": {
    "contactNumber": "...",
    "addressText": "formattedAddress + additionalInfo"
  },
  "body": {}
}
```

`logoRectKey` 可空：Lambda `GetObject` 失败或无 key 时回退文字 logo，与现网一致。不要把 `partner.accessKey`、完整多语言对象、产品全表打进 snapshot。

**`PDF_PARTNER_INVOICE` 的 `body`**

```json
{
  "packCode": "20251002001",
  "issueDate": "2026-12-20T00:00:00.000Z",
  "totalAmount": 123.45,
  "discountRate": 0.9,
  "gstRegisteredOnIssueDate": true,
  "lines": [
    {
      "productId": "...",
      "displayName": "已按 partner.preferredLanguage 解析的品名",
      "quantity": 2,
      "retailPrice": 10,
      "retailPriceBase": 9.09,
      "retailPriceGst": 0.91,
      "unitPrice": 8.18,
      "gst": 0.82,
      "gstAmount": 1.64,
      "amount": 16.36,
      "subtotal": 18,
      "barcode": { "text": "9300...", "symbology": "ean13" }
    }
  ]
}
```

行金额字段对齐现网 `calculateInvoiceItemPdfDisplay` 的输入；`barcode` 可空。合计块现网用 `calculateInvoicePdfSummary(detail)`，renderer 用 `lines` 现算即可。

**`PDF_PARTNER_SUMMARY` 的 `body`**

结算单表格不画每张发货单的商品行，但折扣/过期清单需要品名。`invoices` 不要带完整 `detail`。

```json
{
  "summaryCode": "20251002001",
  "startDate": "2026-12-01T00:00:00.000Z",
  "endDate": "2026-12-31T00:00:00.000Z",
  "totalAmount": 1000,
  "totalLoss": 50,
  "invoices": [
    {
      "packCode": "20251002001",
      "issueDate": "2026-12-20T00:00:00.000Z",
      "totalAmount": 200,
      "gstAmount": 18.18,
      "discountedLoss": 10,
      "outdatedLoss": 5,
      "totalLoss": 15,
      "discountItems": [
        { "displayName": "...", "quantity": 1, "discounted": 0.9 }
      ],
      "outdatedItems": [
        { "displayName": "...", "quantity": 2 }
      ]
    }
  ]
}
```

`discountItems` / `outdatedItems` 由 Backend 把 `discountDeduction` / `outdatedDeduction` 和产品名拼好。日期过滤、按 issueDate + packCode 排序也在 Backend 做完，Lambda 按数组顺序画。

以后新 PDF type：公共头复用，只新增该 type 的 `body` 与 renderer。

### 4.2.1 Snapshot 版本兼容

`schemaVersion` 与 `docContentVersion` 分开：前者是 **snapshot 契约版本**，后者是 **业务单据内容版本**。

Renderer **不要**在同一函数里堆 `if (v1) … else if (v2)`。按你说的做版本注册表：

```
PDF_RENDERERS[type][schemaVersion] = renderXxxV1 | renderXxxV2 | …
```

规则：

| 变更 | 怎么做 |
|------|--------|
| 只加可选字段、旧字段语义不变 | **不 bump**。当前 renderer 忽略未知字段；缺省可选字段用默认 |
| 删字段、改语义、改必填、改 `body` 形状 | **bump** `schemaVersion`。新增 `renderXxxV2`，**保留** `renderXxxV1` |
| 新 PDF type | 该 type 从 `schemaVersion: 1` 起 |

Dispatch **永远写当前版本** snapshot，信封和 JSON 都带同一个 `schemaVersion`。Worker 用 `(type, schemaVersion)` 取 renderer；没有对应版本 → FAILED，不要猜、不要降级到最新 renderer 去读老 JSON。

老 snapshot 只会出现在：发布窗口里尚未跑完的 job、失败重试、人工重放。业务上用户再点「查看 PDF」会重新 snapshot，走新版本。

旧 renderer 不必永久保留。Gate：没有 `PENDING`/`RUNNING` 且 `payload.schemaVersion = N` 的 job，并且该版本 snapshot 已过保留期 → 删除 `renderXxxVN`。PDF 成品仍以 S3 上已生成的文件为准，不靠旧 snapshot 重画。

这样当前 renderer 只服务一个 schema，兼容成本是「多留一份旧 renderer 一段时间」，不会把新 renderer 写成兼容层。

### 4.3 同步 / 异步怎么用

| 场景 | delivery | 原因 |
|------|----------|------|
| CMS 查看、发邮件、合作方打开 PDF | `SYNC_INVOKE` + `waitForTerminal` | 调用方要马上打开或附上 PDF |
| 保存发货单/结算单后预生成 | 第一期不做；以后 `ASYNC_QUEUE` | 现在保存接口并不出 PDF |
| GST 切日 / 批量 bump version 后重出 | 以后 `ASYNC_QUEUE` | 不堵 HTTP |

并发：同一单据同一 `docContentVersion` 用 idempotencyKey，例如 `PDF_PARTNER_INVOICE:{invoiceId}:v{n}`。进行中的 job 复用并 wait；已成功则 ensure 路径应先看版本+S3，不必再 dispatch。`force` 仅用于明确重跑。

超时建议：

- Lambda timeout：60–90s（CJK 字体 subset + 多页条码）
- `waitForTerminal`：略大于 Lambda timeout（现默认 90s，可按 PDF 单独加大）
- ALB idle timeout 现为 300s，同步等待够用
- 内存：先 1024–1536MB（9.3MB 字体 + pdf-lib）

失败：job FAILED → ensure 接口对 CMS 仍返回失败（与现在生成失败一致）。不要在失败时回写 `pdfGeneratedVersion`。

### 4.4 环境与部署（对齐现框架）

| 环境 | 行为 |
|------|------|
| development / demo | 不部署 PDF CFN；无 PDF 队列；SYNC 走 inline renderer（仍跑同一 snapshot 契约） |
| production | 新 CFN 栈（建议 `10_pdf_jobs.yaml`）；zip 放 `xituan_agent/lambda/pdf/`；函数名 `xituan-pdf-production` |
| staging | 若 `NODE_ENV=staging` 会走 Lambda 命名；当前 08/09 的 CFN `AllowedValues` 只有 `production`。PDF 栈跟现网 jobs 一样先 production-only，避免 staging 去 Invoke 不存在的函数 |

人工步骤：打 Linux zip → 部署 CFN → Lambda 与 Backend 同一 `JOB_CALLBACK_SECRET`。第一期同步路径 **不需要** 配 PDF 的 queue URL。

**必须改的 IAM（现网缺口）：** `06_ecs-services.yaml` 里 `lambda:InvokeFunction` **只授权了** `xituan-image-normalize-${Environment}`。PDF 的 SYNC_INVOKE 上线前要加上 `xituan-pdf-${Environment}`。第一期不做异步则不必加 PDF 队列权限。OCR 当初就没给 Invoke，PDF 不能再漏。

Lambda 角色：日志、媒体桶 `GetObject`（logo + snapshot）+ `PutObject`（PDF）。第一期无队列则不必收 SQS。不需要 Textract、不需要 RDS。

### 4.5 代码落点（实施时）

| 层 | 做什么 |
|----|--------|
| Backend `shared/jobs` | PDF payload 类型、enqueue util、inline worker、delivery 分支、completion hook |
| Backend partner | `ensureInvoicePdf` / `ensureInvoiceSummaryPdf` 改为 dispatch；snapshot 组装留在 partner 域 |
| 纯渲染 | 从 `pdf-generator.service.ts` 抽出无 DB / 无 `getMerchantId` 的 renderer，Backend inline 与 Lambda 共用契约（Lambda 侧目前是 JS handler，需决定：抽 JS renderer，或 Lambda 跑编译后的同一 TS） |
| agent | `lambda/pdf/`（type 注册表 + 各 renderer）、`aws-setup/10_pdf_jobs.yaml`、更新 `async-lambda-jobs-framework.md` Phase D |
| CMS / 合作方页 | 接口仍返回 `pdfPath` / PDF 流，**不必改交互**；生成中 loading 可保留 |

订单 PDF、合作方 PDF 私有化（S3 文档里结算单仍走公开 CDN）都不绑在这一期。

## 5. 风险

1. **渲染抽离工作量大于投递接线。** 2400+ 行 `PdfGeneratorService` 与 TypeORM、request-context、CDN fetch 缠在一起；不先抽 snapshot + 纯 renderer，Lambda 无法保持「无库 worker」。
2. **Lambda 代码形态。** 现有 worker 是独立 `handler.js`，不是 Backend `dist`。PDF 布局必须与现网像素级一致，双份实现会漂。优先：一份 renderer 源，Backend inline `require`/`import`，Lambda zip 打同一份。
3. **冷启动 + 9.3MB 字体。** 同步查看 PDF 会感到第一次更慢。可考虑字体 layer、或 provisioned concurrency（先观察，不必第一期上）。
4. **ECS 内存。** 迁走后 ECS 不再加载字体画 PDF，这是迁移动机之一；inline 的 dev/demo 仍会在 Backend 进程内画。
5. **Logo 从 CDN fetch 改为 S3 GetObject** 后，缺对象时应保持现网「回退文字 logo」，不要让整份 PDF 失败。
6. **合作方面向 PDF** 仍由 Backend 读 S3 再回字节；Lambda 只替换「生成」这一段。
7. **staging / demo 命名。** `resolveFunctionName` 把 `staging` 算作 Lambda 环境；PDF 若只部署 production，staging 必须继续 inline，否则 Invoke 失败。

## 6. 建议实施顺序

1. 抽出 snapshot 组装 + 纯 renderer；ECS 上先改为「snapshot → renderer → S3」，行为与现网 PDF 对齐（仍不经过 Lambda）。
2. 接 Jobs：dev/demo inline + `SYNC_INVOKE`/`waitForTerminal` + completion 回写。
3. 生产 Lambda zip + CFN + ECS IAM Invoke。
4. 对照现网抽几张发货单/结算单 PDF（含中文品名、条码、logo、多页、GST 注册/未注册）。
5. 以后再做保存后预生成、批量重出的 `ASYNC_QUEUE`。

## 7. 待拍板

1. 第一期是否 **只做发货单 + 结算单**（建议是；订单票/收据以后往同一 PDF Lambda 注册表加）。
2. ~~Lambda 一个函数还是两个~~ **已定：一个 `xituan-pdf-{env}`，按 `envelope.type` 注册表扩展。**
3. Snapshot 用 **S3 key** 还是第一期同步路径先塞 payload（同步 6MB 通常够；S3 是为以后 SQS/更大单据留口）。
4. 第一期是否只做同步查看/邮件/合作方打开（建议是；此时 **不必建 PDF SQS**）。
5. staging 是否部署 PDF Lambda，还是与 08/09 一样 production-only + 非生产 inline。
