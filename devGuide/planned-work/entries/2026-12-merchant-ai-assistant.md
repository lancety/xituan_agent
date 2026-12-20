# merchant-ai-assistant

Last updated: 2026-12-20

## 摘要

CMS 网页只读助手已落地：文字查询、按住说话、浏览器唤醒、按静音切段的流式转写。商家 App 已有文字助手、结果卡、前往，以及订阅页用量和加购。按住说话、唤醒和系统快捷方式还没做。planned。商户启用语言与套餐语言上限不在本项实施。

能力台账（已做、缺口、建议）：[ai-assistant-support.md](../ai-assistant-support.md)

Cursor plan：`c:/Users/lance/Documents/projects/xituan_module/.cursor/plans_planned/merchant_ai_mcp_7610532e.plan.md`

关联项：[merchant-enabled-languages](./2026-12-merchant-enabled-languages.md)

## 当前掌握的信息

- 只读查询商品、活动、订单、发货单和结算单。CMS 跳转现有 CMS 页；商家 App 跳转现有 App 页
- 商铺支持语言是细化的 `zh_cn`、`zh_tw`、`en`。产品名词表建的时候合并成 `zh` 和 `en`，名字是 `{商户id}-zh`、`{商户id}-en`；dev 加 `-dev`，prod 不加。demo 不挂 L1，只用 L2，并提示功能不完整。staging 不在这次范围。页顶偏好只选择已有的 `zh` 或 `en`，不建表、不删表。当前每个商户固定这两份。只有对应语言的产品名变化才更新那一份；不支持的字符跳过；超过 50KB 从最长的名字开始丢。L1 用原词，不改单复数。L2 在查询时用 `pinyin-pro` 现场转拼音，两边收成单数后按产品 id 读取。7 天保留期属于商铺语言设定，还没做。商品匹配支持同音、顺序不同和部分覆盖
- CMS 唤醒识别走浏览器在线服务，本机做拼音匹配。流式是本机按静音切段后整段转写。商家 App 文字助手会话只在内存，没有加载更多，枚举值仍显示原始字符串
- 商户选择启用语言、套餐多语言数量上限、切换时的批量翻译与人工确认，拆到关联 planned 项
- 本项只消费已确认写入的语言数据

## 期望目标结果

### 计划要做的

- [x] CMS 只读助手、工具层、按住说话、浏览器唤醒和切段流式
- [x] 商家 App 文字助手、结果卡、前往，以及用量和加购
- [ ] 商家 App 按住说话、前台唤醒和系统快捷方式
- [ ] CMS 助手界面等你在页面上确认
- [ ] 实施时读取关联项确认后的产品语言数据，不在本项做语言选择和套餐上限

### 触发后才做的

- [ ] 商户启用语言与套餐语言上限 — 触发：启动 [merchant-enabled-languages](./2026-12-merchant-enabled-languages.md)

## 触发条件 / 目标窗口

planned。与 merchant-enabled-languages 分开排期。
