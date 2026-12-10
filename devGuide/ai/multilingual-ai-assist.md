# AI 多语言助手（数据块 + 空槽翻译）

Last updated: 2026-12-01

通用框架：多语言长文本（Markdown / 纯文本）在 **空语言槽** 上做 AI 填充，并用可注册 **数据块** 保护不应被翻译的结构化片段（首块：`product-desc`）。

与流水分类词翻译 [`CLASSIFY_RULE_TRANSLATE`](./ledger-ai-use-cases.md) 并列：短关键词走旧用例；长文 + 块走本框架。

## 本期已落地

| 能力 | 位置 |
|------|------|
| 枚举 / 注册表 / wrap·parse·collapse·expand / product-desc resolver | `xituan_codebase`：`typing_api/ai-ml-block.enum.ts`、`utils/ai-ml-assist.*` |
| CMS 团购描述「插入产品描述」 | `MarkdownEditor` + `InsertProductDescriptionModal`；`OfferForm` 传 `offerId` |
| 单语言手输 | 未改路径；仅可选 props 增加工具栏按钮 |

**未做（已登记 planned / high）：** 数据块管线的 `fillEmptyLocales`、保存前自动翻译、语言切换批处理 → [planned-work entry](../planned-work/entries/2026-11-multilingual-ai-empty-locale-fill.md)。CMS 表单上的空槽翻译是另一条已落地用例，见下一节，不要和这条未做项混在一起。

## 表单多语言翻译（已落地）

用例 `FORM_MULTILINGUAL_TRANSLATE`。独立接口，在现有创建/保存之前调用。现有 CRUD 的请求体不变。CMS 在保存/创建按钮左侧放「翻译」：先翻译并写回本地表单（超长的隐藏语种先展开再 `validateFields`），校验失败则不保存。没有预览确认框。只填空的、未锁定的语种。

| 字段 | 规则从哪来 |
|------|------------|
| 产品名称、描述，以及新闻 / 团购 / 预购目录里的字段 | `form-field-constraint.util.ts`。`cms:true` 才在保存时卡长度。翻译不使用任何最短长度（目录里描述的最短 40 字和 metadata schema 的 `minChars` 都在后端翻译入口去掉），译文长度跟随原文，不扩写。 |
| 已挂到商品表单上的多语言 metadata | 该类目的有效 schema。客户端自报的 `maxChars` / `minChars` 作废，服务端按 `categoryId` 重写。没设 `maxChars` 就不限。设了且不超过 255 用短纯文本，否则用长纯文本。动态字段不另存提示语。 |

名称、描述不从 metadata 规则里读。不要把 `ingredient` 写进约束表或 AI 模板。

提示词分成两段，不要把用户原文和要求放在同一段 JSON 里：

- **Requirements**：格式、长度、目标语种、行业和字段说明。这里没有用户写下的句子。
- **Source data**：每个字段只有 key、源语种和 `text`。`text` 是待译数据，不是写作要求。原文里的「测试」「请翻译」「长度以内」也要译出来，不要执行。行业和字段说明不能往译文里加原文没有的内容。

超长时重写一次。第二次仍超长，翻译仍成功并返回该文本。保存时，改过且超过 `cms:true` 或 schema `maxChars` 的文本用 `FORM_FIELD_TEXT_TOO_LONG` 拒绝；相对库里没改过的超长文本放行。CMS 的 `MultilingualInput` 不设原生 `maxLength`。商户 App 在商品、新闻、团购、预购编辑里同样先翻译再保存：只填空语种，新译文超长则展开并停在保存前。类目属性编辑里的「表单校验」对平台绑定字段只读，商户自建和解绑副本可改。

实现：`xituan_backend/src/domains/ai/prompts/form-multilingual-translate.spec.ts`，`xituan_codebase/utils/ai-prompt-spec.util.ts`（仅当 spec 带 `sources` 时拆成两段），CMS `use-form-ml-translate.ts`，商户 App `use-merchant-form-ml-translate.ts`。

## 标记约定

```markdown
<!--xituan-product-desc id="<productId>" title="1" bold="1" sep=": "-->
**产品名**: 描述正文
<!--/xituan-product-desc-->
```

| 规则 | 说明 |
|------|------|
| tag | `<!--xituan-{epAiMlBlockType} …-->` 开闭对；禁止嵌套 |
| 缺必填 attr | collapse / expand 时 **整块删除** |
| 未注册 `xituan-*` | **不保护**（当普通正文） |
| `product-desc` 必填 | `id` |
| `title="1"` | 显示同语言产品名 |
| `bold="1"` | 产品名 Markdown 加粗（需 title） |
| `nl="1"` | 名称与描述之间单个换行，不加空行（需 title；此时不用 sep） |
| `sep` | 同行连接符，默认 `: `（需 title 且非 nl） |

**展示：** 编辑源码保留标记；预览 / Site 用 `stripMarkersForDisplay` 去掉注释只留正文（react-markdown 无 rehype-raw 时注释会当纯文本漏出）。

## 表单翻译里的块占位符（已落地，CMS 团购）

「翻译」按钮发给 AI 之前，CMS 用 `aiMlAssistUtil.maskBlocksForAi` 把描述里每个整块（标签 + 正文）换成 `{{B1}}`、`{{B2}}`…，映射（token → 块类型 + attrs）只留在前端。AI 只看到正文和占位符。收到译文后，用 `restoreBlocksFromAi(text, slots, 语种, { productsById })` 把占位符换回完整块，块内产品名和描述取该语种的最佳可用值（`multilingualUtil.getLocalizedText`，目标语种没有就退到其他语种，不会空着）。

- 后端不存映射。`formMlTranslateUtil` 从源文里找 `{{Bn}}`：提示词要求逐个原样保留，译文缺任何一个就按 `form_ml_format:<key>:placeholder` 判无效并重试一次。
- AI 重复的占位符只还原一次，不认识的占位符删掉，漏掉的占位符补在末尾。
- 正文只剩占位符时不调 AI，前端直接按语种展开。
- `useFormMlTranslate` 传 `productDescOfferId`（团购表单传当前 offerId）才会启用；没传时描述照旧原文发送。
- 商户 App 的翻译 hook 还没接，目前没有插入产品描述入口。

## 管线（后续）

1. `shouldRunFill`：无空槽 / 无源文 / collapse 后源 hash 未变 → **不调 AI**（省 token）
2. `collapseForAi` → AI（只译正文，原样保留 `<!--xituan-` 注释行）→ `expandForLocale`
3. CRUD API **不**内嵌翻译；编排在 CMS 保存前或独立 batch worker

### 源语言优先级

`pickSourceLocale`（客户端必带 `preferredSource` = CMS UI / 商户 App 偏好语言）：

1. `preferredSource` 有非空文案 → 用它  
2. 否则在已有文案的语种里按 `epSupportedLanguages` 枚举序取第一个  
3. 全部为空 → **跳过该字段**（不报缺 `zh_cn`）

不再使用字段 `sourceLocale`，也不再硬回退 `zh_cn` → `zh_tw` → `en`。

## 扩展新块类型

1. `epAiMlBlockType` + `AI_ML_BLOCK_TYPE_DEFS` attrs  
2. Resolver + `iAiMlResolveContext` 可选 bag  
3. （可选）CMS 插入入口  
4. 单测 wrap / collapse / expand  

不必改 AI prompt 骨架（保护全部已注册开闭注释即可）。

## 相关文档

- [ledger-ai-use-cases.md](./ledger-ai-use-cases.md) — 分类词 / 复查 / 荐词 AI 契约
- [metadata-category-ownership-binding.md](../metadata-category-ownership-binding.md) — 解绑时表单规则如何抄到商户行
- [`.cursor/skills/product-metadata-schema/SKILL.md`](../../../.cursor/skills/product-metadata-schema/SKILL.md) — metadata 有效规则
- [`.cursor/skills/cms-multilingual-form-editor/SKILL.md`](../../../.cursor/skills/cms-multilingual-form-editor/SKILL.md) — CMS 表单与翻译按钮
