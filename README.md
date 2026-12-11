# 圣迪乐 SUNDaily · 会员运营双端展示网站

在线预览：**[https://roderickren1.github.io/sundaily-membership-platform/](https://roderickren1.github.io/sundaily-membership-platform/)**

基于 **React + TypeScript + Vite + Framer Motion** 打造的圣迪乐（SUNDaily）会员运营双端可交互展示平台（V2），采用 iOS 暖磨砂玻璃设计体系，同源状态实时驱动 **C 端消费者体验（5 页）** 与 **B 端轻量会员运营台（4 页）**，内置双端 4+4 步聚光灯首次使用引导、4 套人群营养蛋套餐推荐体系及 8 条跨端实时联动闭环。

## 核心页面结构

- **消费者端（默认入口 · 5 页）**
  - `/#/c/home` — 首页 · 家庭晨光（Split Sunrise 英雄卡、双环消耗预测仪、4 选轻反馈、黑曜石会员卡）
  - `/#/c/rhythm` — 家庭补给 · Rhythm（Multi-Home 多家庭独立管理、爸妈家推荐减胆固醇蛋、四层服务阶梯、习惯校准）
  - `/#/c/card` — 日晷蛋卡（12 点香槟金陶瓷日晷预约、哑光易撕遮蔽贴激活、「日出破壳」抽拉礼盒转赠）
  - `/#/c/trace` — 品质溯源 & 晨光厨房（一蛋一码批次查询、5 步溯源档案与实验室/基地实拍、6/8/10 分钟煮蛋计时器）
  - `/#/c/account` — 我的（成长礼遇兑换、全域订单确认收货与破损极速理赔、透明隐私授权、家庭心声共创）
- **内部员工运营台（轻量暖白玻璃 · 4 页）**
  - `/#/b/overview` — 经营概览与今日待办（动态 KPI、P0 售后置顶待办队列、OneID 90 天家庭价值对比）
  - `/#/b/households` — 家庭 360° 档案（跨渠道 OneID 合人、多家庭对比、14 天库存衰减预测曲线）
  - `/#/b/decisions` — 智能触达决策台（6 步信任护栏实时判定、一键温和触达与拦截锁定、1–7 天频控调节）
  - `/#/b/fulfillment` — 蛋卡、订单与售后工单台（发货签收自动回补 C 端库存、11–12 期续卡礼、破损结案、心声采纳）

## 本地运行与构建

```bash
# 安装依赖
npm install

# 启动本地开发服务
npm run dev

# 类型检查与生产构建
npm run build

# 本地预览生产构建
npm run preview
```

## 领域引擎测试

领域层位于 `src/domain/`（含库存衰减预测、6 步信任护栏与响应式 Store），自动化测试位于 `tests/domain.test.ts`（涵盖全部 7 条 C ↔ B 闭环与边界条件）。
