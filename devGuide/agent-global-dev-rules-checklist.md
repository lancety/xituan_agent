# Agent / 开发全局规则清单（AI 与人工共用）

> **用途**：跨子项目（backend / CMS / platform / site / wechat）的 **统一约定**；领域专项（如商品 metadata）在其 **Skill + devGuide 计划** 中补充，本清单不重复长篇设计。  
> **维护**：新增全仓级规则时更新本文件；各 **`.cursor/skills/*/SKILL.md`** 在 Authority 节 **引用本文件** 即可。

---

## 1. 文档与产出物

| 规则 | 说明 |
|------|------|
| 未定稿调研 / 讨论记录 | 放在 **`xituan_agent/docs/`**（或团队约定的 `docs/`） |
| 已定稿方案、实施计划、接口契约 | 放在 **`xituan_agent/devGuide/`** |
| **分阶段部署 / 部署后待清理尾项** | **`xituan_agent/devGuide/post-deploy-ledger/`**（[`registry.md`](post-deploy-ledger/registry.md) 巡检）；见 **§11** |
| **编写 devGuide 的流程与去重** | 遵循 **`.cursor/skills/devguide-documentation/SKILL.md`**（中文、选目录、扫重复、更新引用） |
| **跨项目规范/契约**（如 metadata JSON 形状表） | 放在 **`xituan_agent/devStandard/`**；运行时共用 **代码** 放 **`xituan_codebase`** |
| **跨端 UI / UX / 视觉合同** | 放在 **`xituan_agent/devDesign/`**（扁平：L0 全端 → L1 客户/商户 → L2 各项目）；索引见 [`../devDesign/README.md`](../devDesign/README.md) |
| 不要随意新建 `.md`** | 除非用户或任务明确要求 |
| 与用户对话语言 | 工作区规则：**中文**（chat） |

---

## 2. 数据库迁移

| 规则 | 说明 |
|------|------|
| 新迁移脚本目录 | 仅 **`xituan_backend/migrations/`**，文件名取 **下一数字序号** |
| **`migrations_stable/`** | **禁止**由 AI 创建或编辑；由人工晋升 |
| 执行 SQL | **未经用户明确许可不连接数据库执行迁移** |

---

## 3. TypeScript / 代码风格（仓库常见约定）

| 规则 | 说明 |
|------|------|
| 禁止 `any` | 使用明确类型或 `unknown` + 收窄 |
| 枚举 | **禁止**魔法字符串；使用 **枚举成员引用** |
| 注释语言 | **英文** |
| 纯工具文件 | 以 **`xxxxUtil`** 聚合导出，扩展名 **`.util.ts`** |
| `interface` 命名 | 前缀 **`i`**，如 `iProduct` |
| 枚举文件 | 前缀 **`e` / `ep` / `en` / `eb`**（按团队约定），文件名 **`.enum.ts`** |
| 类型接口文件 | 文件名 **`.type.ts`** |

---

## 4. 日期与时间（前后端传输）

| 规则 | 说明 |
|------|------|
| **仅日期**（DB `date`） | 前后端传 **`YYYY-MM-DD` 字符串**；禁止用带时区偏移随意 `new Date(string)` 解析业务日期 |
| **含时刻**（`timestamptz`） | 按项目既有 **`timeZoneToUtc` / `utcToTimeZone`** 等工具 |

---

## 5. API 与权限分层

| 规则 | 说明 |
|------|------|
| 路由分组 | 遵循 **`.cursor/skills/api-route-groups/SKILL.md`**：public / CMS merchant / platform / partner 等 **勿混用** |
| 商户能力 | **CMS** 侧仅用 **merchant RBAC**；**禁止** CMS 前端直接调用 **platform admin** 专用 API |

---

## 6. UI / Ant Design 自定义样式

| 规则 | 说明 |
|------|------|
| 颜色 | **`.cursor/rules/ant-design-component-custom-css-rules.mdc`**：主题变量、`body[data-theme]`，避免硬编码 `#fff` 等 |
| 站点基线 | 涉及 `globals.css` / 排版时参考 **`.cursor/skills/css-style-baseline/SKILL.md`** |

---

## 7. 依赖与运行环境

| 规则 | 说明 |
|------|------|
| Node | **v20**（及项目锁定的 React/TS/Webpack 版本族） |
| **`node_modules`** | **未经许可不删除、不全量重装** |

---

## 8. 子模块与多仓

| 规则 | 说明 |
|------|------|
| 共享类型 | **`xituan_codebase`** 为单一真源；改类型后按团队流程同步各 consumer（含 `xituan_app_customer` / `xituan_app_merchant`） |
| 复杂同步流程 | 参考 **`.cursor/skills/xituan-multirepo-codebase-sync/SKILL.md`**（7 主仓） |

---

## 9. 领域专项（引用即可）

| 主题 | 权威文档 |
|------|----------|
| 商品 metadata / 平台模板 / 绑定 / 合并 / 打印 | **`.cursor/skills/product-metadata-schema/SKILL.md`** + **`xituan_agent/devGuide/product_metadata_开发计划_b162e071.plan.md`** + **`xituan_agent/devGuide/商品_metadata_通用化_70835335.plan.md`** |
| Expo 商户/客户 App 分页列表（虚拟化、触底加载、详情返回保滚动位置） | **`.cursor/skills/expo-paginated-list-scroll/SKILL.md`** |
| S3 桶策略 / 私有前缀 / CDN 匿名 GET | **`.cursor/skills/s3-bucket-access/SKILL.md`** + **`xituan_agent/devGuide/s3/README.md`** |
| 商户记账货币 / 流水计入 / 入账汇率 | **`.cursor/skills/merchant-currency/SKILL.md`** + **`xituan_agent/devGuide/merchant-currency/README.md`** |
| 流水入账 / 数据块保存与删除 | **`.cursor/skills/ledger-intake/SKILL.md`** + **`xituan_agent/devGuide/ledger-intake/README.md`** |


---

## 10. AI 生成的客户可见内容

商业正式场合中，AI 生成或改写、且会展示给最终客户的内容，不能由 AI 自行发挥后自动保存并对外暴露。必须先经人工审核并确认，确认后才能写入业务数据。

| 规则 | 说明 |
|------|------|
| 不自动发布 | AI 翻译、改写、补全的客户可见内容，先作为待确认内容，不直接写入正式产品数据，也不对顾客端展示 |
| 可编辑审核 | 待确认内容以可编辑列表列出，覆盖本次需要确认的全部条目。用户可以修改 |
| 确认后才写入 | 用户最终确认后，才批量更新正式数据。未确认的内容保持未发布 |
| 切换启用语言 | 先批量翻译产品多语言字段的新语言值，列出全部产品待确认翻译项；用户调整并最终确认后，才批量更新产品 |
| 未确认名称 | 新语言的产品名在确认并写入之前，不作为已发布名称使用 |
| 适用范围 | 会进入顾客可见商品、活动、店铺展示的正式文案，包括切换启用语言时的批量翻译。仅商户可见、尚未确认的预览可以先生成，对外展示前仍须人工确认 |

---

## 10a. Phase 3 相关全局补充（metadata）

- **`metadata_audit_log` 全量写入** 与 **CMS「最近变更」**：**后置**到 Phase 3 核心闭环之后（见分阶段计划）。
- **乐观锁**：绑定/任务等并发敏感表使用 **行级 `version`**（或等价）；`UPDATE … WHERE id=? AND version=?`，成功则递增；失败则提示刷新（见分阶段计划「Phase 3 已确认决策」）。

---

## 11. 分阶段部署与 Post-Deploy 尾项（方案设计 / 实施计划 **必做**）

凡改动 **可能破坏当前生产环境**（已发布客户端、集成方、批 job、报表），且 **无法与所有 consumer 同批全量** 上线时：

| 阶段 | 要求 |
|------|------|
| **方案设计 & 实施计划** | 拆 **Phase 1（增量、兼容）** 与 **Phase N（清理、破坏性）**；写清 Gate（可验证放行条件） |
| **Phase 1 编码前** | 在 **`xituan_agent/devGuide/post-deploy-ledger/`** 建 entry + 更新 **`registry.md`**；plan / devGuide 链到 entry |
| **Phase 1 部署后** | **生产确认** 正常；更新 entry 为 `active` / `blocked`；**禁止** 在未过 Gate 时执行清理 migration / 删 API |
| **持续追踪** | 口令 **「检查 post-deploy」** → 打开 **`post-deploy-ledger/registry.md`**（活跃表应为 0 才表示无债务） |
| **空闲或专项清理** | Gate 满足 → 实施 Phase N → 部署 → entry `done`、registry 归档 |

**权威流程：** [`devGuide/post-deploy-ledger/README.md`](post-deploy-ledger/README.md)  
**AI / 设计细则：** [`.cursor/skills/post-deploy-ledger/SKILL.md`](../.cursor/skills/post-deploy-ledger/SKILL.md)  
**Coding 原则：** [`.cursor/rules/ai-coding-principles.mdc`](../.cursor/rules/ai-coding-principles.mdc) — Post-deploy phased deployment

典型：删 API/列、改已发布客户端依赖的响应字段、backend 先于 WeChat 审核、临时双写/兼容层。

---

*文件版本：与仓库 `.cursor/rules` 及用户约定对齐；冲突时以工作区 `.cursor/rules` 原文为准。*
