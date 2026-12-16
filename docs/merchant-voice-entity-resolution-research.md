# 语音查商品：ASR 错字 / 音近字不同 — 业界调研

> 状态：调研。已落地的读法见 [merchant-assistant-read-tools.md](../devGuide/ai/merchant-assistant-read-tools.md)  
> 背景：商家 App 语音助手要把口语品名落到库内 `productId`；ASR 常写成同音错字，纯 keyword 会 miss。

## 结论摘要

1. **业界没有「只靠热词」或「只靠拼音模糊」的高可靠方案**；可靠系统都是 **多层**：ASR 偏置（热词）+ **实体解析 ER（mention → catalog id）** + 必要时一句确认。
2. **天猫精灵 / Alexa** 的核心思想一致：把「猜字」变成 **在有限商品库里做选择题**（闭集匹配），而不是开放填空。
3. 热词单独用会在词表过大时失效；2025 主流补丁是 **先按声学/拼音从大词表召回 top-N 热词，再喂给 ASR**（Hotword Pre-Retrieval）。
4. 喜团场景是 **单店商品闭集（通常远小于互联网货架）**，这是优势：闭集 ER 比 Amazon 全网商品简单一个数量级，但 **不能省掉 ER 层只留热词**。

## 问题定义

| 输入 | 失败模式 | 目标输出 |
|------|----------|----------|
| 语音「红烧牛肉面」 | ASR →「红稍牛肉面」 | `productId` + 库内正式名 |
| 简称 / 别称 | 与标题不完全一致 | 同一 `productId` |
| 口音 / 噪声 | 多种同音候选 | 高置信自动选；分差小则确认 |

## 业界怎么做

### A. Amazon Alexa / 语音购物（论文最多）

流水线：`ASR → NLU slot(mention) → Entity Resolution → 下游动作`。

| 能力 | 做法 | 来源 |
|------|------|------|
| 目录 | 规范名 + id + **同义词** | SmallER (Interspeech 2021) |
| 神经实体解析 | mention / entity 同编码器，向量近邻，不靠字符串相等 | SmallER |
| 抗 ASR | **拼音/音素级 embedding** 与语义向量一起检索；相对纯词面搜索错误率可降约 35%～50%（书/视频语音搜） | [Phonetic embedding for ASR robustness in ER](https://www.amazon.science/publications/phonetic-embedding-for-asr-robustness-in-entity-resolution) |
| 多假设 | 用 ASR **N-best** 做 deep entity retrieval，相对降错约 11% | [Leveraging ASR N-best in deep entity retrieval](https://www.amazon.science/publications/leveraging-asr-n-best-in-deep-entity-retrieval) |
| 个性化 | 购买史 / KG 重排（「加牛奶」因人而异） | arXiv:2104.02667 |

要点：**ER 是独立模块**；语音助手不假设 ASR 已经写对字。

### B. 天猫精灵内容点播（周晓欢 / Speech2Slot）

传统 `ASR → NLU → 搜索` 会 **错误级联**（歌名写错后面全挂）。

改进核心：

- 实体名在内容库里是 **有限集合** → 把抽取从「生成」变成「**匹配**」。
- Knowledge encoder 用内容库实体名预训练；推理时用 **Trie 约束** beam search，**输出必须落在库内某一正式名**。
- 输入可用 ASR 中间的音素后验，统一语音与文本编码。

要点：**闭集 + 强制输出库内写法**，比开放转写再 keyword 靠谱。

### C. 阿里云百炼 ASR 产品实践（工程热词）

| 方式 | 用法 |
|------|------|
| 即时热词 | 每次请求带「词:权重」 |
| 预编译热词 | 业务词库建表，请求带 `vocabulary_id` |
| 上下文增强 | 带对话/业务文本（含正式写法） |

调优：权重过高会把别的词误吸成热词；按场景拆词表；中文产品名场景成熟。

### D. 2025：大规模热词「先检索再偏置」

直接把数万～20 万热词塞进 ASR 会失效。新做法：

- **BR-ASR / H-PRM**：用语音或音素相似度，从大词表 **预取 top-N**，再做 contextual biasing。
- LLM-ASR：检索到的热词当 prompt，再转写。

要点：热词要 **短列表 + 与当前音频相关**，不是全店一次性灌入。

### E. 其他相关

- **ASR 纠错 + 音素 Transformer** 再检索实体（Interspeech 2020）。
- **美团搜索 NER**：词典匹配（头腰部可控）+ 模型（长尾/歧义）；语音场景可类比「店内词典优先」。
- 开放平台技能：**实体值 + 同义词** 表（淘宝语音技能配置），仍是闭集词典思想。

## 方案分层（可靠度）

```text
L0  开放 ASR + keyword          ← 不可靠（音近错字即 miss）
L1  ASR 热词（本店/本活动词表） ← 必要但不充分
L2  闭集实体解析 mention→id     ← 业界可靠系统的标配
L3  热词预检索 / N-best / 音素向量 / 别名学习 ← 规模与长尾增强
```

**Alexa / 天猫精灵 ≈ L1+L2+（部分 L3）**。只做 L1 = 仍不「非常靠谱」。

## 喜团可落地的「靠谱包」（单店闭集）

单店 SKU 通常远小于 Alexa 全目录 → **不必一上来自研 Amazon 级神经网络**，但要保留同一架构语义。

### 推荐架构

```text
录音
  → [可选] 热词预取：本店/本活动商品名里按拼音或声学取 top-N
  → 云端中文 ASR（支持热词/vocabulary，如阿里云类）+ 短热词表
  → 得到 transcript
  → 闭集 Entity Link：只在本 merchant 商品（+活动商品行）内
       规范名 / 别名 / 无调拼音 近邻 → productId
  → 分差大：直接查详情；分差小：一句「是不是『正式名』？」
  → 工具只认 productId，不认口述字符串当主键
```

### 为什么这比「自研一堆模糊规则」靠谱

| 做法 | 问题 |
|------|------|
| 只热词 | 词不在表、表太大、权重过猛都会挂 |
| 开放拼音模糊全库搜 | 误召多、逻辑散、难测 |
| LLM 猜品名 | 幻觉，不能当事实源 |
| **闭集 link + 热词** | 候选有上界、可测、与天猫/Alexa 同构 |

### 明确不做（第一期）

- 全网语义商品向量搜
- 端到端 Speech2Slot 自研大模型
- 复杂多卡消歧瀑布流 UI（最多一句确认）

### 词表、上限、价格、澳洲延迟（2026-12 公开资料，落地前复核）

对象类型要等转写完成后才能判断。L1 热词因此是「会话上下文下可能被说到的正式名」，不是先分类再取词。名称用 `resolveLocalizedText(name, locale)`。

- AWS Transcribe：有自定义词表；`zh-CN`/`zh-TW`/`en-AU`；悉尼可用。词表文件 ≤ 50 KB，每账号最多 100 个。按秒计费，词表含在标准价内。
- 阿里云 Qwen-Audio-ASR：热词最多 2000；短音频约 5 分钟。热词免费，识别按 token。北京对澳洲有跨境延迟；新加坡更近，但子空间不支持热词。
- DeepSeek ASR：有，自动检测语言；无热词。≤120 秒、≤8 MiB。$0.116/小时（限时半价）。

澳洲用户若后端在悉尼：走 AWS 悉尼延迟最低；走国内 ASR 的额外网络延迟通常可感知但不主导总耗时。

### 语言与供应商（与商户偏好对齐）

- 产品语言枚举现有：`epSupportedLanguages` = `en` / `zh_cn` / `zh_tw`。助手 ASR / LLM / 热词 / link 展示名 **全部跟 App 偏好 locale**，禁止「只做中文、英文另换一家」。
- **ASR 选型门槛：** 单一平台覆盖至少 en+zh（含简繁输入场景），支持 `language_hints`（或等价）+ 热词且热词可带 `lang`；后续扩展语言仍加 hint，不换栈。
- 例：阿里云 Qwen-Audio-ASR 支持多语 `language_hints`、即时/预编译热词、词条 `lang`；设 hint 后仅匹配语种热词生效。
- DeepSeek `/v1/tools/asr`：公开文档未见对等热词；更适合无词表听写，不作抗错字+多语主路径。
- Entity link：中文分支无调拼音；英文分支规范化+闭集编辑距离；同一接口按 locale 分支。

## 参考链接

- Amazon Science: Phonetic embedding for ASR robustness in entity resolution  
- Amazon Science: Leveraging ASR N-best in deep entity retrieval  
- SmallER (Interspeech 2021)  
- 天猫精灵 Speech2Slot / 实体抽取分享（周晓欢）  
- 阿里云：提升识别准确率（热词 / 上下文）  
- BR-ASR (2025)、H-PRM (2025) 热词预检索  
