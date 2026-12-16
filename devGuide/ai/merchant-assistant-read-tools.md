# 商家只读助手

Last updated: 2026-12-15

CMS 已登录后台里的只读助手。同一套后端工具以后给商家 App 和 MCP 传输层用。商家 App 界面还没做。

## 边界

助手只读。事实来自现有订单、商品、活动和伙伴单据服务。模型不编 id，也不编数量和状态。说出来的商品名、活动名先在本店闭集里打分，再拿 id 去读。

| 能力 | 行为 |
|------|------|
| 商品 | 正式名、已接受叫法、当次派生叫法。分差不够时最多 3 张可点卡片 |
| 活动 | 未归档团购标题、预定标题，同一套打分。说出日期时，按商家时区找覆盖该日的活动 |
| 订单 | 当前打开的活动。可按订单状态、付款状态筛选，并打开同一套筛选 |
| 活动商品件数 | 当前活动加已认定的商品 |
| 发货单 / 结算单 | 已打开的单据直接读。口语日期按商家运营时区换成日期或区间 |

口语日期：今天、昨天、前天、本周、上周、周几、几号、几号到几号。一周从周一开始。发货单看 `issue_date` 的当地日期。结算单看 `start_date` / `end_date` 是否与区间重叠。一句里带了活动，并且只有一个活动盖住该日，单据改用这个活动的起止日期。多张单据时，伙伴名能唯一对上就收窄，否则最多返回 3 张卡片。

叫法写入 `merchant.product_name_aliases`，按 `merchant_id` HASH 50 分区。只有用户确认、点「前往」或接着问这个商品时才写入。

## 接口

鉴权与 CMS 其它 admin 接口相同，要有商户上下文。

| 方法 | 路径 | 作用 |
|------|------|------|
| POST | `/api/admin/ai/assistant/chat` | 一句话。闭集解析后读工具，返回结果卡 |
| POST | `/api/admin/ai/assistant/transcribe` | 音频转文字 |
| GET / PUT | `/api/admin/ai/assistant/wake` | 当前用户的唤醒词 |
| GET | `/api/admin/ai/assistant/tools` | MCP `tools/list` 同构清单 |
| POST | `/api/admin/ai/assistant/tools/call` | `callTool`。参数只接受已经解析好的 id |

`tools/call` 的 body 是 `{ "name", "arguments" }`。`arguments` 里的 id 必须是 uuid。活动还要 `mode`：`OFFER` 或 `PREORDER`。名字、日期不从这里传入，仍走 chat。

工具返回 `ok`、`data`、`display`、可选 `navigation`。CMS 把 `navigation.screen` 对到现有页面。`activity-orders` 打开该活动订单页并带上状态、付款和商品筛选。

## 与单次用例的区别

翻译、流水入账、规则推荐仍是 `use-cases` 下的单次调用。助手是多轮只读查询，用量记在 `MERCHANT_ASSISTANT_READ`。转写按整段或流式的 AUD / 分钟另计，0 单价不扣。

## 相关文档

- [README](./README.md)
- [商户 AI 用量](./merchant-ai-usage.md)
- [语音实体解析调研](../../docs/merchant-voice-entity-resolution-research.md)
