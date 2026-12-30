# 商家只读助手

Last updated: 2026-12-20

CMS 已登录后台里的只读助手。同一套后端工具给商家 App 和 MCP 用。商家 App 已有文字助手、结果卡和前往；按住说话、唤醒和系统快捷方式还没做。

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

聊天先把名称、日期和指代解析成明确参数，再调用 `callAssistantTool`。`tools/call` 不负责这层解析。解析提示词会举例「这个」「本」「该页」；意图仍由模型写成结构化字段。

一次请求最多收下 40 轮。最近 6 轮仍是结构化历史，用来认上一轮卡片序号。更早的轮次收成一段不超过 2000 字的笔记交给模型，不能拿来点卡片。CMS 用 `Accept: text/event-stream`。商家 App 仍读取整段 JSON。当前请求带 `sessionId`、当前页、上一轮商品和结果 id，不带 `history` 和 `previousResults`。

Chat 响应是 `sessionId`、`replyText`、`toolResults`、`navigations`、`aliasPending`、`recordList`。普通命中时 `replyText` 通常为空。解析结果带 `ask` 时，命中后仍会再写一句资料回答。没查到或放宽后需要选择时，再写一句引导。

MCP 传输在 `POST /api/mcp`。发现文档在 `/.well-known/oauth-protected-resource` 和 `/.well-known/oauth-authorization-server`。授权端点把浏览器转到 CMS `/oauth/mcp`，已登录用户确认后签发授权码。访问令牌和刷新令牌用现有 `JWT_SECRET` 签名，受众是 `/api/mcp`，范围是 `assistant_read`。没有第二把钥匙。CMS 登录令牌不能调用 MCP。工具结果带 `display` 和 `data`，不带 `navigation`。

清单里的只读工具：`get_product`、`get_order`、`get_client`、`get_activity`、`get_activity_product_qty`、`get_partner_invoice`、`get_partner_summary`、`list_orders`、`list_recent_activities`（最多 3 条）、`list_activity_products`（最多 20 条）、`query_records`（沿用查询白名单，每页至少 20，含本店客户）。`accept_alias` 会写叫法表，只留在聊天里，不进清单。

客户查询只覆盖本商户的 `user_client_merchants`。可以按昵称找客户，读最近一张订单上的收货人、收货电话和收货地址。不读账户登录手机，不读账户邮箱，不查 `/api/admin/users`。客户姓名不会代替零售、团购、预定这三种订单。列出订单走 `query_records` 的 `object order`，出订单卡；没说种类时三种一起列，不先问。要数量、销售额或汇总时才走 `list_orders`。统计没说种类、也没点明某一个活动时仍先问种类。用户用任何语言表示三种都要时，解析结果 `allKinds` 为真，三种各数一张，不靠词表。说了种类后，`list_orders` 可以带这个客户的 `userId`。

`tools/call` 的 body 是 `{ "name", "arguments" }`。返回 `{ results, recordList }`。`results` 是卡片数组。`recordList` 只在 `query_records` 还有下一页时出现，里面是本页查询、`total`、`totalPages`。id 必须是 uuid。`get_activity` 的 `mode` 可省略，省略时先按团购再按预定。`list_orders` 的 `mode` 是零售 `REGULAR`、团购 `OFFER` 或预定 `PREORDER`。带 `modeInstanceId` 时只数那一个活动；不带则数这一种的全部。可带 `statuses`、`paymentStatuses`，只在用户点明状态时才传。不传时统计排除已删除、已取消、已过期之外的全部订单，不按付款状态过滤；卡片的 `display.fields` 会带 `statusExcluded`（不传状态时）或 `statusIncluded`（传了状态时），有付款条件时再带 `paymentStatusIncluded`，值是逗号分隔的枚举。CMS 把枚举和范围码译成界面文案。商家 App 只翻译了部分字段名，枚举值和范围码仍显示原始字符串。列表类（`query_records`、`list_recent_activities`）同一原则：用户没点明状态时，每页第一张卡的 `fields` 带范围。产品和分类没指定状态时 `statusExcluded=deleted`，指定了则 `statusIncluded=<状态>`；不同含义的状态各用各的字段，不混在一起：发布开关（已发布、未发布）是 `releaseStatusIncluded`，活动日程阶段（未开始、进行中、已结束、已归档，枚举 `epActivityListPhase`）是 `phaseStatusIncluded` 或 `phaseStatusExcluded`。活动（团购、预定，含最近活动）的 `query_records` 有 `published` 和 `phase` 两个独立过滤，没传 `published` 时 `releaseStatusIncluded=published,unpublished`，没传 `phase` 时 `phaseStatusExcluded=archived`；活动卡片同时带 `published`（是否已发布）和 `phase`（阶段）。「进行中」只设 `phase=in_progress`，不隐含已发布。新闻没指定时 `releaseStatusIncluded=published,unpublished`，指定发布与否则只列对应一项。发货单（`invoice`）总是带 `emailStatusIncluded`（已发邮件、未发邮件）和 `deliveryStatusIncluded`（已配送、未配送），传了 `isEmailSent` 或 `isDelivered` 就只列对应的一项；汇总单（`summary`）可按 `isPaid` 筛，没点明时两种都在，并带 `paidStatusIncluded`。已收款按关联收款是否盖住应付金额。这几个附加码在 `ai-assistant.enum.ts` 的 `epAssistantScopeStatus`。聊天里统计订单、没说种类、也没点明某一个活动时，先问零售、预定活动还是团购活动，不查当前打开的页面。列出订单不走这步追问。名字和口语日期不从 `tools/call` 传入。

工具返回 `ok`、`data`、`display`、可选 `navigation`。CMS 把 `navigation.screen` 对到现有页面。`activity-orders` 打开该活动订单页并带上状态、付款和商品筛选。

`query_records` 另外可以查订单、收入、支出、合作方、支付记录。列出订单默认走这条，订单卡含客户（收货快照联系人）、日期、订单状态、付款状态、金额；口述订单号走 `get_order` 的 `orderNumber`，整号相等。没说种类的今日 / 本周 / 本月汇总让 `allKinds` 为真，`list_orders` 三种各一张，带数量、销售额和日期。未付款、备货日是订单过滤。缺货是可卖数量 0；用户没给数字时低库存是可卖 1 到 5，卡片写明上限。条码查商品码或共享码，8 到 14 位数字。收入和支出按日期与分类列明细，第一张卡带整段合计。合作方每张卡带未结发货单笔数和金额。支付记录按订单号或日期，对得上订单时点卡片打开订单。单个客户的累计单数、销售额、最近下单时间在 `get_client`。查不到记录时仍返回一张卡，写明这次包含或排除了什么。活动产品超过 20 个时，第一张卡的 `omittedCount` 是没列出的个数。客户列表每张卡带订单数、销售额和最近下单，可按创建、订单数、销售额排序。发货单可按开票日、创建、金额、单号排序。汇总单可按开始、结束、创建、金额排序；`isPaid` 按收款记录是否盖住应付来筛，没点明时两种都在。CMS 卡片展示全部字段，枚举走界面文案，列表可加载更多。商家 App 会列出返回字段，字段名只覆盖了一部分，枚举值仍是原始字符串，也没有加载更多。S11 起的门店、消息、订阅、成员、账本税务、支付异常先不做。

## CMS 语音

按住说话：本机录音，去掉首尾静音后 `POST /assistant/transcribe`，定稿文字再进聊天。单次最长约 60 秒。

实时唤醒：只在打开过助手的标签页听。识别用浏览器 `SpeechRecognition`。Chrome 默认把麦克风音频送到 Google 在线服务。本机把听到的文字和账户保存的唤醒词做无调拼音匹配，同音字可以命中。没有唤醒前音频缓存。未设定唤醒词时不启用。浏览器唤醒不走本项目转写，不扣 ASR 用量。

流式：本机按静音切段，每段整段转写后再查询。界面显示正在听或正在识别，不先画出未定稿半句。关闭指令在前端用固定句子判断。

名称打分在查询时现场转拼音。闭集匹配会剥一层中文口头语，例如「帮我查一下」。

## 与单次用例的区别

翻译、流水入账、规则推荐仍是 `use-cases` 下的单次调用。助手是多轮只读查询，用量记在 `MERCHANT_ASSISTANT_READ`。助手模型按所选模型卡的货币和该卡高峰窗口扣费：人民币直接扣，澳币和美元先按汇率换成人民币额度。转写按整段或流式的美元 / 分钟另计，先换成澳币，再按澳币兑人民币换成额度。0 单价不扣。

## 相关文档

- [能力台账](../planned-work/ai-assistant-support.md)
- [README](./README.md)
- [商户 AI 用量](./merchant-ai-usage.md)
- [语音实体解析调研](../../docs/merchant-voice-entity-resolution-research.md)
