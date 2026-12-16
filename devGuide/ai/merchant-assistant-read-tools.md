# 商家只读助手

Last updated: 2026-12-16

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
| POST | `/api/admin/ai/assistant/chat` | 一句话。闭集解析后读工具，返回结果卡。请求头 `Accept: text/event-stream` 时先推 `cards`，回复写完再推 `reply`，最后 `done`。不带这个头时仍是整段 JSON |
| POST | `/api/admin/ai/assistant/transcribe` | 音频转文字 |
| GET / PUT | `/api/admin/ai/assistant/wake` | 当前用户的唤醒词 |
| GET | `/api/admin/ai/assistant/tools` | 和聊天共用的工具清单。形状接近 MCP `tools/list`，但是普通 HTTP，不是 MCP 传输 |
| POST | `/api/admin/ai/assistant/tools/call` | 同一份 `callAssistantTool`。参数已经是明确的 id 或 `query_records` 筛选 |

聊天先把名称、日期、「这个」「第二个」解析成明确参数，再调用 `callAssistantTool`。`tools/call` 不负责这层解析。

一次请求最多收下 40 轮。最近 6 轮仍是结构化历史，用来认「第二个」。更早的轮次收成一段不超过 2000 字的笔记交给模型，不能拿来点卡片。商家 App 仍读取整段 JSON。

MCP 传输在 `POST /api/mcp`。发现文档在 `/.well-known/oauth-protected-resource` 和 `/.well-known/oauth-authorization-server`。授权端点把浏览器转到 CMS `/oauth/mcp`，已登录用户确认后签发授权码。访问令牌和刷新令牌用现有 `JWT_SECRET` 签名，受众是 `/api/mcp`，范围是 `assistant_read`。没有第二把钥匙。CMS 登录令牌不能调用 MCP。工具结果带 `display` 和 `data`，不带 `navigation`。

清单里的只读工具：`get_product`、`get_order`、`get_client`、`get_activity`、`get_activity_product_qty`、`get_partner_invoice`、`get_partner_summary`、`list_orders`、`list_recent_activities`（最多 3 条）、`list_activity_products`（最多 20 条）、`query_records`（沿用查询白名单，每页至少 20，含本店客户）。`accept_alias` 会写叫法表，只留在聊天里，不进清单。

客户查询只覆盖本商户的 `user_client_merchants`。可以按昵称找客户，读最近一张订单上的收货人、收货电话和收货地址。不读账户登录手机，不读账户邮箱，不查 `/api/admin/users`。客户姓名不会代替零售、团购、预定这三种订单；没说种类时仍先问。用户用任何语言表示三种都要时，解析结果 `allKinds` 为真，三种各数一张，不靠词表。说了种类后，`list_orders` 可以带这个客户的 `userId`。

`tools/call` 的 body 是 `{ "name", "arguments" }`。返回 `{ results, recordList }`。`results` 是卡片数组。`recordList` 只在 `query_records` 还有下一页时出现，里面是本页查询、`total`、`totalPages`。id 必须是 uuid。`get_activity` 的 `mode` 可省略，省略时先按团购再按预定。`list_orders` 的 `mode` 是零售 `REGULAR`、团购 `OFFER` 或预定 `PREORDER`。带 `modeInstanceId` 时只数那一个活动；不带则数这一种的全部。可带 `statuses`、`paymentStatuses`。聊天里没说种类、也没点明某一个活动时，先问零售、预定活动还是团购活动，不查当前打开的页面。名字和口语日期不从 `tools/call` 传入。

工具返回 `ok`、`data`、`display`、可选 `navigation`。CMS 把 `navigation.screen` 对到现有页面。`activity-orders` 打开该活动订单页并带上状态、付款和商品筛选。

## 与单次用例的区别

翻译、流水入账、规则推荐仍是 `use-cases` 下的单次调用。助手是多轮只读查询，用量记在 `MERCHANT_ASSISTANT_READ`。转写按整段或流式的 AUD / 分钟另计，0 单价不扣。

## 相关文档

- [README](./README.md)
- [商户 AI 用量](./merchant-ai-usage.md)
- [语音实体解析调研](../../docs/merchant-voice-entity-resolution-research.md)
