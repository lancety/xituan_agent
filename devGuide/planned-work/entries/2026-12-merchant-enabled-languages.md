# merchant-enabled-languages

Last updated: 2026-12-13

## 摘要

商户选择启用语言，以及套餐可启用语言数量上限。planned。从商家只读助手计划拆出。

Cursor plan：`c:/Users/lance/Documents/projects/xituan_module/.cursor/plans_planned/merchant_enabled_languages_7c3e91a2.plan.md`

关联项：[merchant-ai-assistant](./2026-12-merchant-ai-assistant.md)

## 当前掌握的信息

- 不同套餐限制商户可启用语言数量，例如最多 2、3 或 4 种
- 商户可以切换启用语言。两次变更至少间隔 24 小时，因为会批量翻译产品库并消耗商户 AI token
- 切换时先批量翻译产品多语言字段的新语言值，以可编辑列表列出全部产品待确认翻译项。用户可调整，最终确认后才批量更新产品
- 商业正式场合不能让 AI 自行保存并暴露给最终客户，须人工审核确认。见 `agent-global-dev-rules-checklist.md` 第 10 节
- 去掉的语言若已有语音词表则删除。新增语言在有用户选择该语言偏好后再建词表

## 期望目标结果

### 计划要做的

- [ ] 套餐语言数量上限与商户启用语言选择
- [ ] 启用语言变更的 24 小时限制
- [ ] 批量翻译、可编辑审核列表、确认后批量更新产品
- [ ] 切换启用语言时删除被去掉语言的词表；新增语言在用户选择该偏好后再建词表

### 触发后才做的

- [ ] 与商家助手词表读取对接 — 触发：启动 merchant-ai-assistant 的语音词表实施

## 触发条件 / 目标窗口

planned。独立于商家只读助手实施，完成后供助手消费已确认的语言数据。
