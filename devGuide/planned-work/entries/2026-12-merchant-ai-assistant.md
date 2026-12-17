# merchant-ai-assistant

Last updated: 2026-12-17

## 摘要

先在 CMS 网页做只读 AI 助手，允许麦克风后可按住发语音、前台听唤醒或开流式。商家 App 用同一套后端，排在后面。planned。商户启用语言与套餐语言上限不在本项实施。

能力台账（已做、缺口、建议）：[ai-assistant-support.md](../ai-assistant-support.md)

Cursor plan：`c:/Users/lance/Documents/projects/xituan_module/.cursor/plans_planned/merchant_ai_mcp_7610532e.plan.md`

关联项：[merchant-enabled-languages](./2026-12-merchant-enabled-languages.md)

## 当前掌握的信息

- 第一期只读查询商品、活动、订单、发货单和结算单，并跳转商家 App 对应页
- 词表按商户和语言保留；商品匹配支持同音、顺序不同和部分覆盖；查询等语音定稿后再做
- 助手界面和提示流程尚未设计，落地前用 Impeccable 的 `shape` 与 `clarify`
- 商户选择启用语言、套餐多语言数量上限、切换时的批量翻译与人工确认，拆到关联 planned 项
- 本项只消费已确认写入的语言数据

## 期望目标结果

### 计划要做的

- [ ] 按关联 Cursor plan 实施只读助手与工具层
- [ ] 实施时读取关联项确认后的产品语言数据，不在本项做语言选择和套餐上限

### 触发后才做的

- [ ] 商户启用语言与套餐语言上限 — 触发：启动 [merchant-enabled-languages](./2026-12-merchant-enabled-languages.md)

## 触发条件 / 目标窗口

planned。与 merchant-enabled-languages 分开排期。
