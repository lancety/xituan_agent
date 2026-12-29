# cms-help-articles-remaining

Last updated: 2026-12-29

## 摘要

CMS 帮助稿第一期仍缺 8 个主菜单对象。已有 25 篇 `zh_cn` JSON 和对应使用说明页。剩余对象做完前不排进当前窗口。优先级 **low**。不是 post-deploy。

架构与后续语言/App 仍见帮助 plan。本条只登记尚未写的 CMS 对象稿。

## 当前掌握的信息

- 本地草稿：`xituan_agent/help_local/zh_cn/`。推送：`xituan_backend` 下 `NODE_ENV=development npx ts-node scripts/help-article.ts push zh_cn <articleId>`。
- 写稿规范：`.cursor/skills/help-article-writing/SKILL.md`。一对象一篇。CMS 展示说明，口语问法只放 `queries`。亮色截图宽 500。余弦阈值保持 `0.45`，漏检改标题、正文或 `queries`。
- 已有稿件：assistant、product、category、metadata-migration、product-barcode、offer、preorder-promote、news、order、manual-order、payment-record、client、customer-message、partner、partner-invoice、partner-invoice-summary、store、merchant-member、revenue、expense、supplier、equipment、subscription、print-temp、print-temp-statistics。
- 系统设置已有跳转：`settings` → `/settings`。其余 7 个对象尚未登记 `help-href.util.ts`。
- 使用统计页当前不是本店真实数据；模板列表的「统计报表」窗口本地显示异常，补稿时不要把这些数字写成真实对账依据。

尚未写稿的 CMS 对象：

| 菜单组 | 对象 | 路由 |
|--------|------|------|
| CORE | 仪表盘 | `/dashboard` |
| CORE | 系统设置 | `/settings` |
| 报表报税 | 流水动态 | `/financial/ledger-turnover` |
| 报表报税 | 流水入账 | `/financial/ledger-intake` |
| 报表报税 | 报税总结 | `/financial/tax-return-report` |
| 系统监控 | 订单支付监控 | `/monitoring/order-payment` |
| 系统监控 | Webhook 监控 | `/monitoring/webhooks` |

系统设置按页签拆节，不另开 11 篇：运营设置、入驻资质、账务设置、线上业务收款、线下业务收款、运费设置、预约订单设置、使用偏好、通知偏好、集成、订单设置。

## 期望目标结果

### 计划要做的

- [ ] 按对象写 8 篇 `zh_cn` 帮助 JSON，并补 CMS 使用说明页、菜单、i18n
- [ ] 新页面补 `help-href.util.ts` 跳转
- [ ] 难跟的界面补亮色截图，推送 `s3://xituan-dev` 并同步本地索引
- [ ] 用标准问、口语问和邻近对象问检查 0.45 命中

### 触发后才做的

- [ ] `en`、`zh_tw` 帮助稿 — 触发：CMS `zh_cn` 主菜单对象稿写完并确认
- [ ] 商家 App 助理接帮助 — 触发：CMS 帮助问答在本地测完并决定上 App

## 触发条件 / 目标窗口

低优先；有空窗或改到上述 CMS 页时再做。不打断当前高优先项。
