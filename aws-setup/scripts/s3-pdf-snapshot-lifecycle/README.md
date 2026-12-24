# PDF snapshot lifecycle（14 天）

Snapshot 对象带标签 `xt-pdf-job=snapshot`。S3 lifecycle 不能写 `merchant/*/jobs/pdf/*` 通配，所以用标签过滤。

合并写入，不要覆盖桶上已有规则（例如 `upload-incoming` 1 天过期）：

1. `aws s3api get-bucket-lifecycle-configuration --bucket BUCKET`
2. 按 `ID` 替换或追加本目录 `lifecycle-rule.json`
3. `aws s3api put-bucket-lifecycle-configuration --bucket BUCKET --lifecycle-configuration file://merged.json`

对生产桶需人工确认后再跑。成功生成后 Backend 会立刻删 snapshot；本规则只做失败残留兜底。
