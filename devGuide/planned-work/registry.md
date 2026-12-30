# Planned Work Registry（巡检入口）

Last updated: 2026-12-30（分销商自提方案已合并后续确认）

**日常巡检：「检查规划」** — 打开本文件；需要细节再进 Entry。

Cursor plan 三桶：草稿 `C:/Users/lance/.cursor/plans/`；待做 / 已完成见 `xituan_module/.cursor/plans_planned|plans_completed/`（随 **xituan_cursor** git）。

---

## 活跃（Active）

| ID | 状态 | 简述 | 目标阶段/触发 | 下一动作 | Entry | Last updated |
|----|------|------|---------------|----------|-------|--------------|
| `partner-pickup` | `in_progress` | 分销商自提：供货自提单走发货单月结；按批自提走订单并向分销商结算服务费 | **high** 最高优先 | 第一期 CMS、Site、结算和定时任务已在开发环境手动走通；团购自提页面已补测；代码已进 master，未上线。上线前先在生产执行迁移 427、428，之后做微信和两个 App | [entry](./entries/2026-12-partner-pickup.md) | 2026-12-31 |
| `merchant-ai-assistant` | `planned` | CMS 助手已落地；商家 App 先发打字、按住说话、手动流式，不听唤醒词 | planned | 先发无唤醒词 App；流式打开后听唤醒词后置 | [entry](./entries/2026-12-merchant-ai-assistant.md) | 2026-12-21 |
| `merchant-enabled-languages` | `planned` | 商户启用语言选择、套餐语言上限、翻译审核后写入 | planned | 从助手计划拆出，单独排期 | [entry](./entries/2026-12-merchant-enabled-languages.md) | 2026-12-18 |
| `mobile-markdown-body-image-insert` | `planned` | 商家 App 与微信商户正文 Markdown 插图；CMS 与阅读端已落地 | **mid** 主动启动 | 单独做，不接 CMS 裁剪弹窗 | [entry](./entries/2026-11-mobile-markdown-body-image-insert.md) | 2026-11-27 |
| `system-message-inbox` | `in_progress` | 系统消息 PG inbox + 双端混排会话；Platform Support 行宽/i18n | **high** 本轮实现 | Migration+双写+App UI | [entry](./entries/2026-11-system-message-inbox.md) | 2026-11-14 |
| `account-deletion-self-serve` | `planned` | 自助删号 7 天可取消；ADMIN 关店 inactive；用户 status=deleted | **high** App Store 5.1.1(v) | 重提前落地 API+双端+CMS/Site；iOS 去 PassKit | [entry](./entries/2026-11-account-deletion-self-serve.md) | 2026-11-11 |
| `merchant-ios-iap-pay-restore` | `planned` | Merchant iOS IAP：Connect+验票+expo-iap 已接线；待沙盒实测/提审 | **mid** | 本地 `build:local:ios` + 沙盒购；Paid Apps 后正式售 | [entry](./entries/2026-11-merchant-ios-iap-pay-restore.md) | 2026-11-17 |
| `delivery-phone-merchant-mask` | `planned` | 履约手机对商户脱敏/中间号；自配送与 AusPost 各路径 | **mid** | 拍场景矩阵；先脱敏+AusPost 直传；中间号后置（勿用 AWS） | [entry](./entries/2026-11-delivery-phone-merchant-mask.md) | 2026-11-08 |
| `multilingual-ai-empty-locale-fill` | `planned` | 长文本空槽 AI 填充 + 数据块挖洞；保存前/语言切换批处理 | **high** | `fillEmptyLocales` + `MULTILINGUAL_TEXT_TRANSLATE` + shouldRunFill | [entry](./entries/2026-11-multilingual-ai-empty-locale-fill.md) | 2026-11-08 |
| `auspost-mypost-dual-track` | `in_progress` | MyPost **CMS MVP**（加固已齐；Sign Off 交 Production Request） | **high** 当前窗口 | 补真实 JSON/标签 PDF + 签 Tech Sign Off → 回传 Abdul | [entry](./entries/2026-11-auspost-mypost-dual-track.md) | 2026-11-11 |
| `auspost-mypost-app-mvp` | `planned` | MyPost **Merchant App MVP**（连接+打包台+CSV 分享） | **high** | CMS 加固后启动；微信面板仍 CSV | [entry](./entries/2026-11-auspost-mypost-app-mvp.md) | 2026-11-09 |
| `auspost-mypost-oauth-pickup` | `planned` | MyPost **OAuth（生产）+ Pickup Phase 2** | **high** 后置 | Production 凭证后 OAuth；出标稳后再 Pickup | [entry](./entries/2026-11-auspost-mypost-oauth-pickup.md) | 2026-11-09 |
| `wechat-c-business-error-i18n` | `planned` | 微信 C 端 code→i18n；禁 toast message | high | 审计 SimpleErrorHandler；「我的网店」不专项做 | [entry](./entries/2026-11-wechat-c-business-error-i18n.md) | 2026-11-07 |
| `app-update-check-ux` | `in_progress` | 硬/soft 按 OS 拆；底部条按钮；OTA reload；4h | high | 真机/发版验收；Platform 填 recommended/apk | [entry](./entries/2026-11-app-update-check-ux.md) | 2026-11-07 |
| `android-apk-sidecar-trust` | `planned` | 官网 APK 同签名/HTTPS/哈希公示（旁路可信实践） | mid | 有无 Play 或要挂包时；下载页+发布清单 | [entry](./entries/2026-11-android-apk-sidecar-trust.md) | 2026-11-07 |
| `category-cache-cross-clients` | `planned` | 分类 sync 契约复用到 CMS/Site/微信/Customer | mid | Merchant App 已完成；其余端待启动 | [entry](./entries/2026-11-category-cache-cross-clients.md) | 2026-11-07 |
| `profile-error-copy-i18n` | `planned` | 登录/资料错误文案从 codebase `PROFILE_ERROR_COPY` 挪到各端 i18n | **mid** | 空窗做；API 已是 BusinessError code | [entry](./entries/2026-06-profile-error-copy-i18n.md) | 2026-11-16 |
| `last-used-delivery-address` | `planned` | 默认地址→最近配送地址 | **low** | 空窗再做 | [entry](./entries/2026-11-last-used-delivery-address.md) | 2026-11-16 |
| `cms-help-articles-remaining` | `planned` | CMS 帮助稿还缺仪表盘、系统设置、报表报税 3 页、系统监控 2 页 | **low** | 空窗再写；语言稿和商家 App 后置 | [entry](./entries/2026-12-cms-help-articles-remaining.md) | 2026-12-29 |
| `gst-effective-date-cutover` | `blocked` | GST 生效日 D 切齐（**仅 todo，不实施**） | **未决：ATO 的 D** | 等 D；未决项见 entry；SQL 草稿已备勿跑 | [entry](./entries/2026-10-gst-effective-date-cutover.md) | 2026-10-30 |
| `fb-product-reports-enforcement` | `planned` | 商品合规举报 App+S3 备份+Platform 商品 Tab；下架/`pt::`/商户邮件/协议 | Platform 聊天反馈管理页上线后主动启动 | SQL 已在 0373；先实现聊天管理页，再开本 entry | [entry](./entries/2026-10-fb-product-reports-enforcement.md) | 2026-10-20 |
| `platform-feedback-ai-triage` | `planned` | 多类型反馈 AI 预处理 + 自动/人工裁定 | IM 举报/屏蔽上架后主动启动设计 | 先写反馈类型/报告 schema；Phase 1 IM 勿接真模型 | [entry](./entries/2026-10-platform-feedback-ai-triage.md) | 2026-10-20 |
| `async-jobs-retention` | `planned` | `platform.async_jobs` 终态行定期清理 | 统一替换 ECS cron 调度后，或表明显变大前 | 勿加 Backend cron；调度方案落地后再做 purge | [entry](./entries/2026-09-async-jobs-retention.md) | 2026-09-05 |
| `node-runtime-upgrade-22` | `planned` | 全平台 Node 20 → **22 LTS**（本机/CI、Backend ECS、Lambda） | 下次 Backend 发版窗口，或升 AWS SDK / 退出 nodejs20.x 前 | 先本机 22 烟测，再 Dockerfile，再统一改 Lambda runtime；勿长期 ECS22+Lambda20 双轨 | [entry](./entries/2026-09-node-runtime-upgrade-22.md) | 2026-09-17 |
| `openim-attachment-direct-upload` | `planned` | OpenIM 附件全端直传 | 主动启动直传实施时（现维持 multipart） | 框架已 completed；业务清单 [plan](../../../.cursor/plans_planned/direct_upload_business_migration_2026-11.plan.md) | [entry](./entries/2026-09-openim-attachment-direct-upload.md) | 2026-11-13 |
| `catalog-image-direct-upload` | `planned` | 目录/业务图直传 | 主动启动或与 OpenIM 同窗口 | 框架已 completed；业务清单 [plan](../../../.cursor/plans_planned/direct_upload_business_migration_2026-11.plan.md) | [entry](./entries/2026-10-catalog-image-direct-upload.md) | 2026-11-13 |
| `openim-voice-message` | `planned` | OpenIM 语音气泡 | 主动启动语音实施时（现暂不排期） | 先 Customer Phase A | [entry](./entries/2026-10-openim-voice-message.md) | 2026-10-13 |

---

## 已归档（Done / Cancelled）

| ID | 状态 | 完成日 | Entry | 备注 |
|----|------|--------|-------|------|
| `backend-internal-cron` | `done` | 2026-11-10 | [entry](./entries/2026-11-backend-internal-cron.md) | EB+框架+迁旧 cron；待发版镜像与跑 0408 |
| `auspost-mpb-track-poll` | `done` | 2026-11-10 | [entry](./entries/2026-11-auspost-mpb-track-poll.md) | tick+读API+全端 UI；demo 已验 Delivered/异常通知；生产仍待 0408/0409+镜像 |
| `merchant-app-account-bind-wechat` | `done` | 2026-11-09 | [entry](./entries/2026-11-merchant-app-account-bind-wechat.md) | 「更多」账号区登录后绑微信；对齐 Customer account-bind |
| `app-release-update-flow` | `done` | 2026-11-07 | [entry](./entries/2026-09-app-release-update-flow.md) | 基建+iOS TF+prod OTA 已验；提示 UX 见 `app-update-check-ux`；自由 channel 未触发 |
| `cms-refund-line-returns` | `done` | 2026-11-07 | [entry](./entries/2026-11-cms-refund-line-returns.md) | CMS+Backend 已上 production；App/微信对等 UI 未触发，另开 entry |
| `image-normalize-full-backfill` | `done` | 2026-09-17 | [entry](./entries/2026-09-image-normalize-full-backfill.md) | 本机全量 IMAGE_NORMALIZE 已跑完；jpeg 主路径下线仍看 post-deploy `sih-format-allowlist-webp-png` |
