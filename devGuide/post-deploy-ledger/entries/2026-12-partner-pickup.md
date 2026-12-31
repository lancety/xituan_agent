# 分销商自提 Phase 1 兼容层

Last updated: 2026-12-31

| 字段 | 值 |
|------|-----|
| **ID** | `partner-pickup` |
| **状态** | `planned` |
| **Phase1 首次进版** | 未定版 |
| **当前已部署** | 未部署 |
| **待完成** | Phase 1 落地后，等微信 / 顾客 App / 商户 App 改读新字段 |
| **Gate** | 全部客户端已发布并改读团购离散履约日期、结构化营业时间 |
| **创建日** | 2026-12-30 |

**部署尾项:** 本 entry  
**Plan:** `.cursor/plans_completed/分销商自提方案_81a05565.plan.md`  
**Planned work:** [partner-pickup](../../planned-work/entries/2026-12-partner-pickup.md)

## 背景

第一期做后端、CMS 和 Site。微信小程序、顾客 App、商户 App 稍后统一发布。

旧客户端仍依赖：

| 旧字段 / 路径 | 用途 |
|---------------|------|
| `offers.fulfillment_start_at` + `delivery_days` | 微信 / 顾客 App 团购履约窗 |
| `store_addresses.business_hours` 文字 | 旧端门店营业时间展示 |
| `GET /api/stores` + `deliveryAddressId` | 现有商户店自提 |

Phase 1 只加新列和新接口，不删旧字段、不改旧建单请求。

## Phase 对照

| Phase | 内容 | 部署状态 | 验证 |
|-------|------|----------|------|
| **1** | 新增离散履约日期、结构化营业时间、分销自提表和接口；旧字段继续读写；Site 改用新日期和分销自提点接口 | pending | 旧 `GET /api/stores` 与旧建单仍可用；Site 可选分销自提 |
| **N** | 清理团购旧履约字段、商户店旧营业时间文字；客户端全部改读新字段 | pending | 仅 Gate 通过后 |

## 消费者

| Consumer | Phase 1 行为 |
|----------|----------------|
| **Site** | 团购自提 / 配送改用离散日期；结算可选分销自提点 |
| **CMS** | 两边日期字段各自保存；配置结构化营业时间 |
| **WeChat / Customer / Merchant App** | 继续用旧履约字段和旧营业时间文字 |
| **Backend** | 保留旧字段和 `GET /api/stores` |

## 上线待办

### Pre-deploy

- [ ] 生产库按顺序执行迁移 `1710000000427`、`1710000000428`，再部署 Backend

### 部署 Backend 后

- [ ] **配置生产定时任务 `partner-pickup-tick`（每 10 分钟）**
  - 在 `xituan_agent/aws-setup/scripts/setup-internal-cron-eventbridge.sh` 的 `JOBS` 加 `"partner-pickup-tick|rate(10 minutes)"`，然后执行脚本。目前脚本里没有这一条。
  - 要等带自提功能的 Backend 部署后再执行，旧版 Backend 不认识这个任务名。
  - 漏配的后果：供货自提单截止后不会进入处理中，自提日过后不会完成和扣库存；按批自提的已付款订单不会自动标为已领取。
  - 验证：EventBridge 里有规则 `xituan-cron-partner-pickup-tick`，且 Backend 日志能看到该任务被调用。

## 部署后债务（Post-deploy debt）

### Phase 1 生产确认

- [ ] Backend 已部署且未删除旧履约字段、旧营业时间文字、`GET /api/stores`
- [ ] Site 结算可选分销自提，团购展示离散日期
- [ ] 旧微信 / App 团购和门店自提仍可用
- [ ] Entry 状态 → `blocked`（等全量）或 `active`

### Phase N 清理（Gate 通过后）

- [ ] 微信 / 顾客 App / 商户 App 已改读离散日期和结构化营业时间
- [ ] Site 和 CMS 也改读结构化营业时间。目前 Site 结算页、CMS 门店列表和编辑、手动开单、订单履约修改仍在读写旧文字
- [ ] 清理团购旧履约字段 `offers.fulfillment_start_at`、`delivery_days`：先全仓搜索，去掉各端和 Backend（含运费计算、商户面板）的读写，再加迁移删列
- [ ] 清理门店旧营业时间文字 `store_addresses.business_hours`：先确认各店已填结构化营业时间，再去掉读写，加迁移删列
- [ ] 删列迁移要等去掉读写的 Backend 部署后再执行
- [ ] 本 entry → `done`；registry 移至已归档

## 相关链接

- Plan: `.cursor/plans_completed/分销商自提方案_81a05565.plan.md`
- Offer: `offer.entity.ts` `fulfillmentStartAt` / `deliveryDays`
- Store: `store-address.entity.ts` `businessHours`
