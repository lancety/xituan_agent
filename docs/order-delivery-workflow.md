# 订单配送流程文档（Regular / Offer / Preorder）

## 📋 概述

本文档详细描述三种订单模式的完整配送流程，从前端下单到配送完成的各个环节。

---

## 🔄 整体流程图

```
下单 → 支付 → 确认发货 → 创建配送 → 配送中 → 配送完成
  ↓      ↓        ↓         ↓        ↓         ↓
前端   前端     CMS/Backend  Backend  第三方    Backend
```

---

## 1️⃣ Regular 订单流程（实时订单）

### 1.1 前端下单流程

```
用户操作：
1. 选择商品加入购物车
2. 选择配送方式（配送/自提）
3. 选择配送地址（如果选择配送）
   ├─ 检查产品"自送"标记
   │  └─ 如果有，只能选择店铺自送或自提
   ├─ 计算运费和距离
   │  ├─ 16公里内：Uber Direct（如果开通）或店铺自送
   │  └─ 超过16公里：Sendle（如果开通）或不允许下单
   └─ 显示配送服务商选项和价格
4. 确认订单信息
5. 选择支付方式
6. 提交订单
```

**前端代码位置**：
- `xituan_wechat_app/pages/order/regular/order-regular.ts`
- `xituan_wechat_app/components/delivery-selector/deliverySelector.ts`
- `xituan_wechat_app/lib/order-shipping.util.ts`

### 1.2 Backend 处理流程

```
订单创建：
1. 接收订单创建请求
2. 验证订单信息
   ├─ 检查库存
   ├─ 检查产品"自送"标记
   │  └─ 如果有，验证配送方式必须是店铺自送或自提
   └─ 验证配送距离（如果选择配送）
3. 创建订单（status: PENDING）
4. 计算运费
   ├─ 根据距离和服务商选择逻辑
   └─ 返回推荐服务商和价格
5. 创建支付记录
6. 返回订单信息

订单支付后：
1. 更新订单状态（status: PAID）
2. 更新支付记录
3. 立即创建配送订单 ⚡
   ├─ 调用 createDeliveryForOrder(orderId, true)
   │  └─ isImmediate = true（ASAP）
   ├─ 根据距离和服务商选择逻辑选择配送服务商
   ├─ 调用对应服务商 API 创建配送
   │  ├─ Uber Direct: 立即创建，立即取货
   │  ├─ Sendle: 创建订单，安排取件
   │  └─ 店铺自送: 创建配送任务
   └─ 更新订单配送信息
      ├─ delivery_provider
      ├─ delivery_provider_order_id
      ├─ delivery_tracking_number
      ├─ delivery_tracking_url
      └─ delivery_scheduled_pickup_time（立即）
4. 更新订单状态（status: READY_FOR_DELIVERY 或 IN_DELIVERY）
```

**Backend 代码位置**：
- `src/domains/order/services/order.service.ts`
- `src/domains/delivery/services/delivery-management.service.ts`
- `src/domains/delivery/services/delivery-provider.service.ts`

### 1.3 确认发货流程

```
CMS 操作（可选，系统可能自动处理）：
1. 查看待发货订单列表
2. 确认订单已准备好
3. 点击"确认发货"按钮
4. Backend 更新订单状态
   └─ status: READY_FOR_DELIVERY → IN_DELIVERY
```

**CMS 代码位置**：
- `xituan_cms/src/pages/orders.tsx`

### 1.4 客户查看订单跟踪

```
前端显示：
1. 订单详情页面
   ├─ 显示订单状态
   ├─ 显示配送服务商信息
   │  ├─ 服务商名称（Uber Direct / Sendle / 店铺自送）
   │  ├─ 追踪号码
   │  └─ 追踪链接（如果有）
   ├─ 显示配送进度
   │  ├─ 已取件
   │  ├─ 运输中
   │  └─ 已送达
   └─ 实时更新配送状态
      └─ 通过 Webhook 或轮询更新

Backend 同步配送状态：
1. 定时任务或 Webhook 接收配送状态更新
2. 调用对应服务商 API 获取最新状态
   ├─ Uber Direct: GET /v1/direct/deliveries/{orderId}
   ├─ Sendle: GET /api/tracking/{trackingNumber}
   └─ 店铺自送: 手动更新或内部系统更新
3. 更新订单状态
   ├─ delivery_status
   └─ 订单状态（IN_DELIVERY → DELIVERED）
```

**前端代码位置**：
- `xituan_wechat_app/pages/order-detail/order-detail.ts`

**Backend 代码位置**：
- `src/domains/delivery/services/delivery-management.service.ts` (syncDeliveryStatus)

### 1.5 配送完成确认

```
配送完成：
1. 服务商标记配送完成
   ├─ Uber Direct: 配送员确认送达
   ├─ Sendle: 系统更新状态
   └─ 店铺自送: 配送员确认送达
2. Backend 接收完成通知（Webhook 或轮询）
3. 更新订单状态
   ├─ status: IN_DELIVERY → DELIVERED
   ├─ delivered_at: 当前时间
   └─ delivery_status: DELIVERED
4. 通知客户
   └─ 微信消息推送（可选）

客户确认：
1. 客户查看订单详情
2. 确认已收到商品
3. 点击"确认收货"按钮（可选）
4. Backend 更新订单
   └─ 订单流程完成
```

---

## 2️⃣ Offer 订单流程（团购订单）

### 2.1 前端下单流程

```
用户操作：
1. 选择 Offer 商品加入购物车
2. 查看 Offer 发货日期
3. 选择配送方式（配送/自提）
4. 选择配送地址（如果选择配送）
   ├─ 检查产品"自送"标记
   ├─ 计算运费和距离
   └─ 显示配送服务商选项
5. 确认订单信息
6. 选择支付方式
7. 提交订单
```

**前端代码位置**：
- `xituan_wechat_app/pages/order/offer/order-offer.ts`

### 2.2 Backend 处理流程

```
订单创建：
1. 接收订单创建请求
2. 验证订单信息
   ├─ 检查 Offer 是否有效
   ├─ 检查库存
   └─ 验证配送信息
3. 创建订单（status: PENDING, mode: OFFER）
4. 关联 Offer 实例（mode_instance_id）
5. 计算运费
6. 创建支付记录
7. 返回订单信息

订单支付后：
1. 更新订单状态（status: PAID）
2. 更新支付记录
3. ❌ 不立即创建配送订单
   └─ 等待发货日期前批量创建
```

### 2.3 确认发货流程（批量处理）

```
CMS 操作（发货日期前）：
1. 查看待发货 Offer 订单列表
2. 按发货日期筛选订单
3. 选择同一天的订单
4. 点击"批量创建配送"按钮
5. Backend 批量创建配送
   ├─ 调用 batchCreateDeliveriesForOffer(orderIds, deliveryDate)
   ├─ 按配送服务商分组订单
   │  ├─ Uber Direct 组
   │  ├─ Sendle 组
   │  └─ 店铺自送组
   ├─ 对每个服务商组创建批量配送
   │  ├─ Uber Direct: 基于地理位置智能分组
   │  │  ├─ 获取所有订单的经纬度
   │  │  ├─ 计算订单间的距离矩阵
   │  │  ├─ 基于距离进行智能分组（每组最多 14 个订单）
   │  │  │  └─ 确保每组内订单地理位置相近，减少配送成本
   │  │  └─ 按组创建多点配送（一次性取走）
   │  ├─ Sendle: 批量创建订单（同一天取单）
   │  └─ 店铺自送: 合并配送路线
   └─ 更新所有订单的配送信息
      ├─ delivery_provider
      ├─ delivery_batch_id（同一批次）
      └─ delivery_scheduled_pickup_time（发货日期）
6. 更新订单状态
   └─ status: PAID → READY_FOR_DELIVERY
```

**CMS 代码位置**：
- `xituan_cms/src/pages/delivery-management.tsx`（新建）

**Backend 代码位置**：
- `src/domains/delivery/services/delivery-management.service.ts` (batchCreateDeliveriesForOffer)

### 2.4 客户查看订单跟踪

```
前端显示：
1. 订单详情页面
   ├─ 显示订单状态
   ├─ 显示发货日期
   ├─ 显示配送服务商信息
   ├─ 显示配送进度
   └─ 批量配送时显示批次信息

Backend 同步配送状态：
1. 定时任务同步配送状态
2. 批量更新同一批次的订单状态
3. 更新订单状态
```

### 2.5 配送完成确认

```
配送完成：
1. 服务商标记配送完成
2. Backend 接收完成通知
3. 批量更新订单状态
   └─ 同一批次的订单同时更新
4. 通知客户
```

---

## 3️⃣ Preorder 订单流程（预定订单）

### 3.1 前端下单流程

```
用户操作：
1. 选择 Preorder 商品加入购物车
2. 选择配送时段（如 "14:00-16:00"）
3. 选择配送方式（配送/自提）
   └─ 注意：Preorder 只能选择店铺自送或 Uber Direct（禁用 Sendle）
4. 选择配送地址（如果选择配送）
   ├─ 检查产品"自送"标记
   ├─ 计算运费和距离
   └─ 显示配送服务商选项（只有自送和 Uber Direct）
5. 确认订单信息
6. 选择支付方式
7. 提交订单
```

**前端代码位置**：
- `xituan_wechat_app/pages/order/preorder/order-preorder.ts`

### 3.2 Backend 处理流程

```
订单创建：
1. 接收订单创建请求
2. 验证订单信息
   ├─ 检查 Preorder 是否有效
   ├─ 检查时间段是否可用
   ├─ 检查库存
   └─ 验证配送信息
3. 创建订单（status: PENDING, mode: PREORDER）
4. 关联 Preorder 实例（mode_instance_id）
5. 保存配送时段信息
6. 计算运费
   └─ 只计算店铺自送或 Uber Direct
7. 创建支付记录
8. 返回订单信息

订单支付后：
1. 更新订单状态（status: PAID）
2. 更新支付记录
3. ❌ 不立即创建配送订单
   └─ 等待配送时段前创建
```

### 3.3 确认发货流程（单笔预定取单）

```
CMS 操作（配送时段前）：
1. 查看待发货 Preorder 订单列表
2. 按配送时段筛选订单
3. 选择订单
4. 点击"创建配送"按钮
5. Backend 创建配送
   ├─ 调用 createDeliveryForPreorder(orderId, deliveryTimeSlot)
   ├─ 计算取件时间
   │  └─ 取件时间 = 配送时段开始时间 - 1小时
   │     └─ 例如：配送时段 "14:00-16:00" → 取件时间 "13:00"
   ├─ 检查产品"自送"标记
   ├─ 验证距离和服务商
   │  └─ Preorder 只能使用店铺自送或 Uber Direct
   ├─ 调用对应服务商 API 创建配送
   │  ├─ Uber Direct: 创建预约配送（指定取件时间）
   │  └─ 店铺自送: 创建配送任务（指定取件时间）
   └─ 更新订单配送信息
      ├─ delivery_provider
      ├─ delivery_provider_order_id
      ├─ delivery_tracking_number
      ├─ delivery_tracking_url
      └─ delivery_scheduled_pickup_time（配送时段 - 1小时）
6. 更新订单状态
   └─ status: PAID → READY_FOR_DELIVERY
```

**CMS 代码位置**：
- `xituan_cms/src/pages/delivery-management.tsx`（新建）

**Backend 代码位置**：
- `src/domains/delivery/services/delivery-management.service.ts` (createDeliveryForPreorder)

### 3.4 客户查看订单跟踪

```
前端显示：
1. 订单详情页面
   ├─ 显示订单状态
   ├─ 显示配送时段（如 "14:00-16:00"）
   ├─ 显示取件时间（配送时段 - 1小时）
   ├─ 显示配送服务商信息
   ├─ 显示配送进度
   └─ 实时更新配送状态

Backend 同步配送状态：
1. 定时任务同步配送状态
2. 更新订单状态
```

### 3.5 配送完成确认

```
配送完成：
1. 服务商标记配送完成
2. Backend 接收完成通知
3. 更新订单状态
   └─ status: IN_DELIVERY → DELIVERED
4. 通知客户
```

---

## 📊 三种模式对比表

| 流程环节 | Regular | Offer | Preorder |
|---------|---------|-------|----------|
| **下单后** | 立即创建配送 | 等待发货日期 | 等待配送时段 |
| **配送创建时机** | 支付后立即 | 发货日期前批量 | 配送时段前单笔 |
| **配送服务商** | Uber Direct / Sendle / 店铺自送 | Uber Direct / Sendle / 店铺自送 | 店铺自送 / Uber Direct（禁用 Sendle） |
| **批量配送** | ❌ 不支持 | ✅ 支持（同一天） | ❌ 不支持（单笔） |
| **取件时间** | 立即（ASAP） | 发货日期 | 配送时段 - 1小时 |
| **配送时效** | 当日达 / 1-2天 | 1-2天 | 精确到小时 |

---

## 🔧 技术实现要点

### 1. 订单创建时的配送服务商选择

```typescript
// 前端：计算运费时检查产品"自送"标记
const hasRequiresStoreDelivery = cartItems.some(item => 
  item.product.requiresStoreDelivery
);

// 如果是 Preorder，禁用 Sendle
if (orderMode === 'PREORDER') {
  // 只显示店铺自送和 Uber Direct
}

// Backend：验证配送服务商
deliveryProviderService.validateDeliveryDistance(
  distanceKm, 
  requiresStoreDelivery,
  deliveryOption
);
```

### 2. 配送创建时机

```typescript
// Regular 订单：支付后立即创建
if (order.mode === epOrderMode.REGULAR && order.status === epOrderStatus.PAID) {
  await deliveryManagementService.createDeliveryForOrder(orderId, true);
}

// Offer 订单：发货日期前批量创建
if (order.mode === epOrderMode.OFFER) {
  // 在 CMS 手动触发或定时任务触发
  await deliveryManagementService.batchCreateDeliveriesForOffer(
    orderIds, 
    deliveryDate
  );
}

// Preorder 订单：配送时段前创建
if (order.mode === epOrderMode.PREORDER) {
  await deliveryManagementService.createDeliveryForPreorder(
    orderId, 
    deliveryTimeSlot
  );
}
```

### 3. 配送状态同步

```typescript
// 定时任务同步配送状态
async function syncDeliveryStatus() {
  // 获取所有配送中的订单
  const orders = await orderRepository.findByStatus(epOrderStatus.IN_DELIVERY);
  
  for (const order of orders) {
    await deliveryManagementService.syncDeliveryStatus(order.id);
  }
}
```

### 4. Webhook 处理

```typescript
// 接收服务商 Webhook
app.post('/api/delivery/webhook/:provider', async (req, res) => {
  const { provider } = req.params;
  const { orderId, status, trackingNumber } = req.body;
  
  // 更新订单配送状态
  await deliveryManagementService.updateDeliveryStatus(
    orderId,
    provider,
    status,
    trackingNumber
  );
});
```

---

## 📝 数据库字段说明

### orders 表相关字段

```sql
delivery_provider VARCHAR(50)           -- 配送服务商
delivery_provider_order_id VARCHAR(255) -- 服务商订单ID
delivery_tracking_number VARCHAR(255)    -- 追踪号码
delivery_tracking_url TEXT              -- 追踪链接
delivery_estimated_time TIMESTAMP       -- 预计送达时间
delivery_scheduled_pickup_time TIMESTAMP -- 预约取件时间
delivery_batch_id VARCHAR(255)           -- 批量配送批次ID（Offer 订单）
```

---

## ✅ 实施检查清单

### Regular 订单
- [ ] 前端：检查产品"自送"标记
- [ ] 前端：显示配送服务商选项
- [ ] Backend：支付后立即创建配送
- [ ] Backend：调用服务商 API 创建配送
- [ ] Backend：同步配送状态
- [ ] 前端：显示配送追踪信息

### Offer 订单
- [ ] 前端：显示发货日期
- [ ] Backend：不立即创建配送
- [ ] CMS：批量创建配送界面
- [ ] Backend：批量创建配送逻辑
- [ ] Backend：按服务商分组
- [ ] Backend：批量更新配送状态

### Preorder 订单
- [ ] 前端：禁用 Sendle 选项
- [ ] 前端：显示配送时段选择
- [ ] Backend：计算取件时间（配送时段 - 1小时）
- [ ] Backend：单笔创建配送
- [ ] Backend：预约配送时间
- [ ] 前端：显示配送时段和取件时间

---

## 🔄 状态流转图

```
Regular:
PENDING → PAID → READY_FOR_DELIVERY → IN_DELIVERY → DELIVERED
                ↑ (立即创建配送)

Offer:
PENDING → PAID → READY_FOR_DELIVERY → IN_DELIVERY → DELIVERED
                ↑ (批量创建配送)    ↑ (批量取单)

Preorder:
PENDING → PAID → READY_FOR_DELIVERY → IN_DELIVERY → DELIVERED
                ↑ (单笔创建配送)     ↑ (预约取单)
```

