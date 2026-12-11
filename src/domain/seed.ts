import type {
  Benefit, BundleAudienceId, DomainState, EggCard, EggCardProduct, Household, Member, NutritionBundle, Order,
  ProductSku, RhythmPlan, ServiceTicketSourceChannel, TraceBatch,
} from './types';

export const DEMO_START_DATE = '2026-12-11';
export const DEFAULT_MEMBER_ID = 'MEM-20260722-01';
export const NEW_MEMBER_ID = 'MEM-20261211-02';
export const GIFT_MEMBER_ID = 'MEM-20260309-03';
export const DEFAULT_HOUSEHOLD_ID = 'HH-MINE';
export const PARENTS_HOUSEHOLD_ID = 'HH-PARENTS';
export const ACTIVATION_CARD_NUMBER = '8809 3210';
export const ACTIVATION_CARD_PIN = '2026';
export const TOUR_STORAGE_KEY = 'sundaily-membership-platform:tour:v2';
export const ENTRY_STORAGE_KEY = 'sundaily-membership-platform:entry:v3';
export const SCAN_DEMO_CARD_NUMBER = '8809 6820';
export const SCAN_DEMO_CARD_PIN = '2026';
export const OVERDUE_ONLINE_ORDER_ID = 'SDL2609080801';
export const OVERDUE_OFFLINE_ORDER_ID = 'SDL2609040902';
export const PENDING_RATING_TICKET_ID = 'SRV-261126-081';
export const AFTER_SALES_SELF_SERVICE_DAYS = 7;
export const SERVICE_RATING_TAGS = ['响应迅速', '态度暖心', '理赔爽快', '方案满意', '包装已改进'] as const;

const dayMs = 86_400_000;
export function dateForDay(day: number): string {
  return new Date(Date.parse(DEMO_START_DATE) + day * dayMs).toISOString().slice(0, 10);
}
export function formatDay(day: number): string {
  const [year, month, date] = dateForDay(day).split('-');
  return `${year}年${Number(month)}月${Number(date)}日`;
}
export function formatShortDay(day: number): string {
  const [, month, date] = dateForDay(day).split('-');
  return `${Number(month)}月${Number(date)}日`;
}

export const OMEGA_SKU_ID = 'omega3';
export const CHILDREN_SKU_ID = 'children';
export const LOWER_CHOLESTEROL_SKU_ID = 'low_cholesterol';
const certifications = ['NSF 可生食认证', 'NSF 无抗生素认证'] as const;
export const PRODUCT_SKUS: [ProductSku, ProductSku, ProductSku] = [
  {
    id: OMEGA_SKU_ID, name: '圣迪乐 OMEGA-3 营养蛋 · 家庭常备装', shortName: 'OMEGA-3 营养蛋',
    scenario: '三口或四口之家的日常早餐', description: '谷物与进口亚麻籽科学喂养，细腻鲜香。',
    specs: [{ quantityEggs: 10, label: '10 枚尝鲜装', price: 39 }, { quantityEggs: 20, label: '20 枚日常装', price: 69 },
      { quantityEggs: 30, label: '30 枚家庭装', price: 99 }],
    highlights: [
      '每 100g 含 326mg Omega-3（226mg α-亚麻酸、100mg DHA），相当于普通鸡蛋的 2 倍，含维生素 A、E。',
      '甄选德国罗曼粉种鸡，蛋壳硬度 >40N。',
      '22 个超五星养殖基地，1185 个安全控制点，25℃ / 45% 进口新风。',
      '起草农业农村部 NY/T 4069 行业标准，获布鲁塞尔美味三星奖章，为中国航天事业合作伙伴。',
      '蛋黄 Omega-3 损失率从低到高依次为水煮蛋、煎鸡蛋、荷包蛋。',
      '单枚约 50g，保质期 30 天，生食尝味期 15 天，0–8℃ 冷藏更佳。',
    ],
    certifications: [...certifications],
  },
  {
    id: CHILDREN_SKU_ID, name: '圣迪乐 OMEGA-3 儿童营养蛋', shortName: '儿童营养蛋',
    scenario: '有学龄前或学龄孩子的家庭', description: '谷物喂养，口感细腻香滑。',
    specs: [{ quantityEggs: 30, label: '30 枚礼盒装', price: 118 }],
    highlights: ['2 倍 Omega-3，含 DHA、维生素 A、E。', '专利配方 CN201310620108.6。'],
    certifications: [...certifications],
  },
  {
    id: LOWER_CHOLESTEROL_SKU_ID, name: '圣迪乐 减胆固醇营养蛋', shortName: '减胆固醇营养蛋',
    scenario: '爸妈的家与控脂健身家庭', description: '玉米、大豆、杂粮按 6:2:2 搭配喂养。',
    specs: [{ quantityEggs: 20, label: '20 枚关怀装', price: 66 }, { quantityEggs: 30, label: '30 枚关怀装', price: 92 }],
    highlights: [
      '胆固醇含量 339mg/100g。对比《中国食物成分表标准版》第 6 版（2019）土鸡蛋参照值 1338mg/100g，降低 60%。',
      '蛋白质 12.8g/100g，含硒与维生素 E。',
    ],
    certifications: [...certifications],
  },
];

export const BUNDLE_LABELS: Record<BundleAudienceId, string> = {
  family_all: '营养蛋全家福',
  kids_growth: '营养蛋儿童版',
  adult_light: '营养蛋成人版',
  senior_care: '营养蛋青老年版',
};

const omegaFacts = 'OMEGA-3 营养蛋每 100g 含 326mg Omega-3（226mg α-亚麻酸、100mg DHA），相当于普通鸡蛋的 2 倍，含维生素 A、E。';
const cholesterolFact = '减胆固醇营养蛋胆固醇含量为 339mg/100g。';

export const NUTRITION_BUNDLES: [NutritionBundle, NutritionBundle, NutritionBundle, NutritionBundle] = [
  {
    id: 'family_all', name: BUNDLE_LABELS.family_all, shortLabel: '全家福', audienceTag: '多代 / 三口及以上家庭',
    tagline: '一家人的早餐，两盒配齐。',
    officialFacts: [omegaFacts, cholesterolFact, ...certifications],
    scenarioCopy: '一家人口味与需求各不相同，把日常吃的 OMEGA-3 营养蛋和长辈早餐用的减胆固醇营养蛋一次配齐。',
    items: [
      { skuId: OMEGA_SKU_ID, quantityEggs: 20, roleLabel: '全家日常主力' },
      { skuId: LOWER_CHOLESTEROL_SKU_ID, quantityEggs: 20, roleLabel: '长辈早餐搭配' },
    ],
    totalEggs: 40, referencePrice: 135, primarySkuId: OMEGA_SKU_ID, primaryQuantityEggs: 30,
    recommendedCadenceDays: 14, recommendedTier: 'flex_plan',
  },
  {
    id: 'kids_growth', name: BUNDLE_LABELS.kids_growth, shortLabel: '儿童版', audienceTag: '有学龄前或学龄儿童的家庭',
    tagline: '提前备好孩子的工作日早餐。',
    officialFacts: ['2 倍 Omega-3，含 DHA、维生素 A、E。', '谷物喂养，口感细腻香滑，专利配方 CN201310620108.6。',
      ...certifications],
    scenarioCopy: '给忙碌工作日备一盒儿童营养蛋，早晨可搭配晨光厨房的 6–8 分钟快手蛋卷。',
    items: [{ skuId: CHILDREN_SKU_ID, quantityEggs: 30, roleLabel: '孩子日常早餐' }],
    totalEggs: 30, referencePrice: 118, primarySkuId: CHILDREN_SKU_ID, primaryQuantityEggs: 30,
    recommendedCadenceDays: 14, recommendedTier: 'flex_plan',
  },
  {
    id: 'adult_light', name: BUNDLE_LABELS.adult_light, shortLabel: '成人版', audienceTag: '职场 / 健身 / 1–2 人轻养家庭',
    tagline: '小家庭按需补给，忙早晨也方便。',
    officialFacts: [omegaFacts, '甄选德国罗曼粉种鸡，蛋壳硬度 >40N。', ...certifications, '生食尝味期 15 天。',
      '蛋黄 Omega-3 损失率从低到高依次为水煮蛋、煎鸡蛋、荷包蛋。'],
    scenarioCopy: '1–2 人可先备 20 枚，按自家吃蛋速度决定何时补给。早起可以试试 6 分钟水煮琥珀溏心蛋。',
    items: [{ skuId: OMEGA_SKU_ID, quantityEggs: 20, roleLabel: '一两人的日常早餐' }],
    totalEggs: 20, referencePrice: 69, primarySkuId: OMEGA_SKU_ID, primaryQuantityEggs: 20,
    recommendedCadenceDays: 14, recommendedTier: 'reorder',
  },
  {
    id: 'senior_care', name: BUNDLE_LABELS.senior_care, shortLabel: '青老年版', audienceTag: '中老年长辈 / 爸妈的家',
    tagline: '给爸妈的日常早餐备一盒。',
    officialFacts: ['玉米、大豆、杂粮按 6:2:2 搭配喂养。', cholesterolFact, '蛋白质 12.8g/100g，含硒与维生素 E。',
      ...certifications],
    scenarioCopy: '长辈的清淡早餐可以搭配蒸蛋羹，或把全熟蛋配粥。可为爸妈的家单独安排补给，查看发货与签收进度。',
    items: [{ skuId: LOWER_CHOLESTEROL_SKU_ID, quantityEggs: 20, roleLabel: '长辈日常早餐' }],
    totalEggs: 20, referencePrice: 66, primarySkuId: LOWER_CHOLESTEROL_SKU_ID, primaryQuantityEggs: 20,
    recommendedCadenceDays: 14, recommendedTier: 'family_care', supportsParentsQuickSetup: true,
  },
];

export const EGG_CARD_PRODUCT: EggCardProduct = {
  name: '圣迪乐 OMEGA-3 营养礼遇年卡（日晷磁吸旗舰版）',
  description: '每期 30 枚 OMEGA-3 营养蛋。全国冷链，按需预约直发。',
  highlights: ['日晷陶瓷感磁吸卡', '12 点日晷与琥珀蛋黄磁贴', '哑光易撕遮蔽贴', '完美煮蛋时间尺'],
  specs: [{ totalPeriods: 12, eggsPerPeriod: 30, label: '12 期年卡', price: 1188 },
    { totalPeriods: 6, eggsPerPeriod: 30, label: '6 期半年卡', price: 628 }],
};

export const DELIVERY_PREFERENCE_LABELS: Record<Household['deliveryPreference'], string> = {
  weekday_evening: '工作日晚间', weekend_morning: '周末上午', confirm_each_time: '每次预约时确认',
};
export const PLAN_TIER_LABELS: Record<RhythmPlan['tier'], string> = {
  none: '暂不使用补给服务', reminder: '智能补货提醒', reorder: '一键便捷复购',
  flex_plan: '弹性周期购', family_care: '长期家庭关爱',
};
export const FEEDBACK_LABELS = {
  needed: '正好需要', has_stock: '还有库存', bought_elsewhere: '已在别处买过', snooze: '暂不提醒', ignored: '暂未确认',
} as const;
export const ISSUE_LABELS = {
  broken_1_2: '破损 1–2 枚', broken_3_plus: '破损 3 枚以上', delivery_delay: '配送延迟', freshness: '鲜度问题', other: '其他问题',
} as const;
export const TICKET_SOURCE_LABELS: Record<ServiceTicketSourceChannel, string> = {
  self_service: '自助售后', online_cs: '在线客服', overdue_escalation: '超期客服转入',
};
export const ORDER_SOURCE_LABELS: Record<Order['source'], string> = {
  rhythm_reorder: '家庭补给', rhythm_plan: '周期补给', egg_card: '蛋卡预约', welcome_egg_points: '入会礼抵扣',
  tmall_sync: '天猫已同步', jd_sync: '京东已同步', douyin_sync: '抖音已同步',
  offline_store_sync: '线下商超扫码',
};
export const ORDER_STATUS_LABELS: Record<Order['status'], string> = {
  pending_ship: '待发货', shipping: '配送中', delivered: '已签收', cancelled: '已取消', refunded: '已退款',
};
export const TIER_LABELS: Record<Member['tier'], string> = { silver: '白银会员', gold: '黄金会员', black: '黑曜会员' };
export const CHANNEL_LABELS: Record<Member['channelsMerged'][number], string> = {
  douyin: '抖音', tmall: '天猫', jd: '京东', miniprogram: '小程序', offline_qr: '盒内码扫码',
};
export const TOPIC_LABELS = { delivery: '配送体验', packaging: '包装设计', new_product: '新品规格', breakfast_recipe: '早餐灵感' } as const;
export const GIFT_BLESSINGS = [
  { label: '长辈健康', text: '愿你们每天都有热乎的早餐，日子鲜鲜亮亮。' },
  { label: '新生迎喜', text: '愿你们的家多一份新生的喜悦，也多一桌从容的早餐。' },
  { label: '商务礼谢', text: '感谢一路相伴，送上一年晨光里的心意。' },
];
export const COOKING_PRESETS = [
  { minutes: 6, title: '琥珀溏心', detail: '微流心，适合搭配吐司或拉面。请选用符合可生食要求的鲜蛋。' },
  { minutes: 8, title: '丝滑凝心', detail: '蛋黄软糯，适合搭配一份清爽的早餐。' },
  { minutes: 10, title: '醇香全熟', detail: '蛋黄熟透，带出门或给长辈佐粥都合适。' },
] as const;

function trace(code: string, baseName: string, packedAt: string, shippedAt: string, deliveredAt: string): TraceBatch {
  return {
    code, baseName, packedAt, shippedAt, deliveredAt, coldChainTemperature: 4.2,
    nodes: [
      { step: 1, title: '德国罗曼粉种鸡', detail: '甄选德国罗曼粉种鸡，蛋壳硬度 >40N。' },
      { step: 2, title: '25℃ / 45% 恒温生态基地', detail: `${baseName}采用进口大荷兰人新风系统，鲜蛋来自自有养殖基地。` },
      { step: 3, title: '进口亚麻籽与谷物专研配方', detail: '每 100g 含 326mg Omega-3，相当于普通鸡蛋的 2 倍。' },
      { step: 4, title: '1185 个安全控制点与双 NSF 认证', detail: 'NSF 可生食认证、NSF 无抗生素认证，关联 NY/T 4069 行业标准。' },
      { step: 5, title: '恒温冷链 48 小时鲜达', detail: `${packedAt} 喷码，${shippedAt} 冷链发运，车厢温控 4.2℃，${deliveredAt} 送达。` },
    ],
    certificates: [
      { name: certifications[0], issuedAt: '2026-06-01', expiresAt: '2027-05-31' },
      { name: certifications[1], issuedAt: '2026-06-01', expiresAt: '2027-05-31' },
    ],
  };
}

export const TRACE_BATCHES: [TraceBatch, TraceBatch, TraceBatch] = [
  trace('SDL-ZT261209-083', '绵阳梓潼基地', '2026-12-09', '2026-12-09', '2026-12-11'),
  trace('SDL-AQ261210-114', '安徽安庆基地', '2026-12-10', '2026-12-10', '2026-12-12'),
  trace('SDL-BJ261208-209', '贵州毕节基地', '2026-12-08', '2026-12-08', '2026-12-10'),
];

export const FAMILY_CARE_BENEFIT: Benefit = {
  id: 'family_care_gift', title: '家庭关爱专属礼', desc: '为爸妈建一份家庭档案，领取一份鲜蛋心意。', status: 'locked',
};
export const RENEWAL_BENEFIT_TITLE = '年卡老客续费专享 88 折礼券';
export const WELCOME_EGG_GIFT_BENEFIT = {
  id: 'welcome_eggs', title: '入会鲜蛋礼', desc: '加入圣迪乐家庭会员，收下第一份晨光心意。',
} satisfies Omit<Benefit, 'status'>;
export const WELCOME_EGG_GIFT_POINTS = 300;
export const EGG_BOX_POINTS_PER_YUAN = 10;

function benefits(established: boolean, familyCare: boolean): Benefit[] {
  return [
    { ...WELCOME_EGG_GIFT_BENEFIT, status: established ? 'redeemed' : 'available' },
    { id: 'first_order', title: '首购回馈券', desc: '为第一桌鲜蛋早餐送一份心意。', status: established ? 'redeemed' : 'locked' },
    { id: 'repeat_purchase', title: '复购满赠礼', desc: '犒赏认真过日子的每一个清晨。', status: established ? 'available' : 'locked' },
    { ...FAMILY_CARE_BENEFIT, status: familyCare ? 'available' : 'locked' },
  ];
}

export const PERSONAS = [
  { memberId: DEFAULT_MEMBER_ID, label: '林婉清 · 稳定复购家庭', greeting: '林女士' },
  { memberId: NEW_MEMBER_ID, label: '陈明远 · 首次扫码新客', greeting: '陈先生' },
  { memberId: GIFT_MEMBER_ID, label: '周阿姨 · 蛋卡收礼长辈', greeting: '周阿姨' },
];

export const ACTIVATABLE_CARD_ID = 'CARD-SDL-8809-3210';
export const MAIN_CARD_ID = 'CARD-SDL-8809-4176';
export const RENEWAL_CARD_ID = 'CARD-SDL-8809-7632';
export const OPEN_TICKET_ID = 'SRV-261211-092';
export const HOME_ORDER_ID = 'SDL2612110418';
export const NEW_HOUSEHOLD_ID = 'HH-CHEN';
export const GIFT_HOUSEHOLD_ID = 'HH-ZHOU';

export function createSeedState(): DomainState {
  const members: Member[] = [
    { id: DEFAULT_MEMBER_ID, name: '林婉清', avatarInitials: '林', phoneMasked: '138****6219', tier: 'gold',
      joinedDays: 142, sunlightPoints: 1280, lifecycleStage: 'repeat',
      channelsMerged: ['douyin', 'tmall', 'jd', 'miniprogram', 'offline_qr'], ltv90Days: 471,
      firstOrderValue: 69, verifiedPurchases: 6, marketingOptIn: true, frequencyCapDays: 3, lastContactDay: null,
      unlockedBenefits: benefits(true, true) },
    { id: NEW_MEMBER_ID, name: '陈明远', avatarInitials: '陈', phoneMasked: '186****4308', tier: 'silver',
      joinedDays: 0, sunlightPoints: 100, lifecycleStage: 'member', channelsMerged: ['offline_qr'], ltv90Days: 0,
      firstOrderValue: 0, verifiedPurchases: 0, marketingOptIn: false, frequencyCapDays: 3, lastContactDay: null,
      unlockedBenefits: benefits(false, false) },
    { id: GIFT_MEMBER_ID, name: '周阿姨', avatarInitials: '周', phoneMasked: '139****8067', tier: 'gold',
      joinedDays: 277, sunlightPoints: 560, lifecycleStage: 'loyal', channelsMerged: ['miniprogram'], ltv90Days: 69,
      firstOrderValue: 69, verifiedPurchases: 1, marketingOptIn: true, frequencyCapDays: 3, lastContactDay: -6,
      unlockedBenefits: benefits(true, false) },
  ];
  const householdDefaults = { stockUpdatedDay: 0, lastFeedback: null, snoozeUntilDay: null, activeReminderPrompt: null };
  const households: [Household, Household, Household, Household, Household] = [
    { ...householdDefaults, id: DEFAULT_HOUSEHOLD_ID, memberId: DEFAULT_MEMBER_ID, label: '我的家', roleTag: 'self',
      recipientName: '林婉清', address: '成都市高新区天府二街 · 麓湖生态城', peopleCount: 3, dailyConsumption: 2,
      estimatedStock: 6, stockSource: 'user_reported', preferredSkuId: OMEGA_SKU_ID, deliveryPreference: 'weekday_evening', replenishmentAuth: true,
      selectedBundleId: 'family_all', bundleAppliedDay: -14 },
    { ...householdDefaults, id: PARENTS_HOUSEHOLD_ID, memberId: DEFAULT_MEMBER_ID, label: '爸妈的家', roleTag: 'parents',
      recipientName: '林建国', address: '绵阳市涪城区 · 临园路', peopleCount: 2, dailyConsumption: 1.5,
      estimatedStock: 10, stockSource: 'delivery_verified', preferredSkuId: LOWER_CHOLESTEROL_SKU_ID, deliveryPreference: 'weekend_morning', replenishmentAuth: true,
      selectedBundleId: 'senior_care', bundleAppliedDay: -10 },
    { ...householdDefaults, id: NEW_HOUSEHOLD_ID, memberId: NEW_MEMBER_ID, label: '我的家', roleTag: 'self',
      recipientName: '陈明远', address: '成都市武侯区 · 桐梓林', peopleCount: 2, dailyConsumption: 1,
      estimatedStock: null, stockSource: 'estimated', preferredSkuId: OMEGA_SKU_ID, deliveryPreference: 'confirm_each_time', replenishmentAuth: false },
    { ...householdDefaults, id: GIFT_HOUSEHOLD_ID, memberId: GIFT_MEMBER_ID, label: '周阿姨的家', roleTag: 'self',
      recipientName: '周玉兰', address: '合肥市包河区 · 滨湖新区', peopleCount: 2, dailyConsumption: 2,
      estimatedStock: 4, stockSource: 'user_reported', preferredSkuId: OMEGA_SKU_ID, deliveryPreference: 'weekend_morning', replenishmentAuth: true,
      selectedBundleId: 'senior_care', bundleAppliedDay: -20 },
    { ...householdDefaults, id: 'HH-ZHOU-RELATIVE', memberId: GIFT_MEMBER_ID, label: '女儿的家', roleTag: 'relative',
      recipientName: '周岚', address: '合肥市蜀山区 · 政务区', peopleCount: 3, dailyConsumption: 3,
      estimatedStock: 14, stockSource: 'delivery_verified', preferredSkuId: CHILDREN_SKU_ID, deliveryPreference: 'weekday_evening', replenishmentAuth: true,
      selectedBundleId: 'kids_growth', bundleAppliedDay: -12 },
  ];
  const tiers: RhythmPlan['tier'][] = ['reorder', 'family_care', 'none', 'reminder', 'family_care'];
  const plans: RhythmPlan[] = households.map((household, index) => ({
    id: `PLAN-${household.id}`, householdId: household.id, tier: tiers[index] ?? 'none', status: 'active',
    skuId: household.preferredSkuId, quantityPerPeriod: household.roleTag === 'parents' ? 20 : 30,
    cadenceDays: 14, scheduleMode: 'on_demand', nextConfirmDay: null,
  }));
  const cardTitle = 'OMEGA-3 营养礼遇年卡 · 日晷旗舰版';
  const cardOrders: Order[] = [];
  function createCard(id: string, cardNumber: string, household: Household, totalPeriods: number, periodDays: number[]): EggCard {
    const redemptionHistory: EggCard['redemptionHistory'] = periodDays.map((day, index) => {
      const period = index + 1;
      const orderId = `SDL${dateForDay(day).slice(2).replace(/-/g, '')}${id === MAIN_CARD_ID ? '04' : '07'}${String(period).padStart(2, '0')}`;
      cardOrders.push({ id: orderId, memberId: household.memberId, householdId: household.id, householdLabel: household.label,
        source: 'egg_card', skuId: OMEGA_SKU_ID, skuName: '圣迪乐 OMEGA-3 营养蛋 · 家庭常备装', quantityEggs: 30, amount: 0,
        status: 'delivered', createdAtText: `${formatDay(day)} 09:00`, createdDay: day, deliveredDay: day + 2,
        deliverySlot: '冷链顺丰直发', traceBatchCode: day >= -4 ? 'SDL-BJ261208-209' : '', eggCardId: id });
      return { period, dateText: formatDay(day), householdLabel: household.label, orderId, status: 'delivered' };
    });
    return { id, cardNumber, memberId: household.memberId, title: totalPeriods === 6 ? 'OMEGA-3 营养礼遇半年卡 · 日晷版' : cardTitle,
      skuId: OMEGA_SKU_ID, eggsPerPeriod: 30, totalPeriods, redeemedPeriods: periodDays.length,
      status: periodDays.length ? 'active' : 'unactivated', expiresAt: id === RENEWAL_CARD_ID ? '2027-01-31' : '2027-11-30',
      renewalOfferSent: false, redemptionHistory };
  }
  const cards = [
    createCard(MAIN_CARD_ID, '8809 4176', households[0], 12, [-91, -61, -32, -11]),
    createCard(RENEWAL_CARD_ID, '8809 7632', households[3], 12, [-269, -244, -217, -191, -164, -136, -107, -81, -53, -29, -4]),
    createCard(ACTIVATABLE_CARD_ID, ACTIVATION_CARD_NUMBER, households[0], 6, []),
  ];
  const orders: Order[] = [
    { id: HOME_ORDER_ID, memberId: DEFAULT_MEMBER_ID, householdId: DEFAULT_HOUSEHOLD_ID, householdLabel: '我的家',
      source: 'rhythm_reorder', skuId: OMEGA_SKU_ID, skuName: PRODUCT_SKUS[0].name, quantityEggs: 30, amount: 99,
      status: 'delivered', createdAtText: `${formatDay(0)} 08:18`, createdDay: 0, deliveredDay: 0,
      deliverySlot: '冷链顺丰直发', traceBatchCode: TRACE_BATCHES[0].code },
    { id: 'SDL2612100720', memberId: GIFT_MEMBER_ID, householdId: GIFT_HOUSEHOLD_ID, householdLabel: '周阿姨的家',
      source: 'rhythm_plan', skuId: OMEGA_SKU_ID, skuName: PRODUCT_SKUS[0].name, quantityEggs: 20, amount: 69,
      status: 'delivered', createdAtText: `${formatDay(-1)} 10:20`, createdDay: -1, deliveredDay: 0,
      deliverySlot: '周末上午配送', traceBatchCode: TRACE_BATCHES[0].code },
    ...([-17, -32, -47, -60, -75] as const).map((day, index): Order => ({
      id: `SDL${dateForDay(day).slice(2).replace(/-/g, '')}011${index}`, memberId: DEFAULT_MEMBER_ID,
      householdId: index === 3 ? PARENTS_HOUSEHOLD_ID : DEFAULT_HOUSEHOLD_ID, householdLabel: index === 3 ? '爸妈的家' : '我的家',
      source: index === 4 ? 'douyin_sync' : index === 1 ? 'tmall_sync' : 'jd_sync',
      skuId: index === 3 ? LOWER_CHOLESTEROL_SKU_ID : OMEGA_SKU_ID,
      skuName: PRODUCT_SKUS[index === 3 ? 2 : 0].name, quantityEggs: index === 2 ? 30 : 20, amount: index === 3 ? 66 : index === 2 ? 99 : 69,
      status: 'delivered', createdAtText: `${formatDay(day)} 10:10`, createdDay: day, deliveredDay: day + 2,
      deliverySlot: '冷链顺丰直发', traceBatchCode: '',
    })),
    { id: OVERDUE_ONLINE_ORDER_ID, memberId: DEFAULT_MEMBER_ID, householdId: DEFAULT_HOUSEHOLD_ID, householdLabel: '我的家',
      source: 'tmall_sync', channelType: 'online', skuId: OMEGA_SKU_ID, skuName: PRODUCT_SKUS[0].name, quantityEggs: 30, amount: 99,
      status: 'delivered', createdAtText: `${formatDay(-94)} 08:01`, createdDay: -94, deliveredDay: -92,
      deliverySlot: '冷链顺丰直发', traceBatchCode: '' },
    { id: OVERDUE_OFFLINE_ORDER_ID, memberId: DEFAULT_MEMBER_ID, householdId: DEFAULT_HOUSEHOLD_ID, householdLabel: '我的家',
      source: 'offline_store_sync', channelType: 'offline_store', storeName: '山姆会员商店 · 成都武侯店（盒内码同步）',
      skuId: OMEGA_SKU_ID, skuName: PRODUCT_SKUS[0].name, quantityEggs: 20, amount: 69,
      status: 'delivered', createdAtText: `${formatDay(-98)} 09:02`, createdDay: -98, deliveredDay: -98,
      deliverySlot: '线下门店自提 · 盒内码核验', traceBatchCode: '' },
    ...cardOrders,
  ];
  orders.sort((a, b) => b.createdDay - a.createdDay);
  return {
    currentDay: 0, side: 'consumer', activeMemberId: DEFAULT_MEMBER_ID, activeHouseholdId: DEFAULT_HOUSEHOLD_ID, members, households,
    plans, cards, orders, unread: { consumer: 0, admin: 0 }, nextSequence: 1000,
    serviceTickets: [{ id: OPEN_TICKET_ID, memberId: GIFT_MEMBER_ID, householdId: GIFT_HOUSEHOLD_ID, householdLabel: '周阿姨的家',
      orderId: 'SDL2612100720', issueType: 'broken_1_2', issueLabel: ISSUE_LABELS.broken_1_2,
      description: '打开时发现两枚有裂纹，其余鲜蛋完好。', status: 'open', priority: 'urgent', createdAtText: `${formatDay(0)} 08:45` },
    { id: PENDING_RATING_TICKET_ID, memberId: DEFAULT_MEMBER_ID, householdId: DEFAULT_HOUSEHOLD_ID, householdLabel: '我的家',
      orderId: 'SDL2611240110', issueType: 'broken_1_2', issueLabel: ISSUE_LABELS.broken_1_2,
      description: '运输途中 1 枚蛋壳有轻微裂纹，已拍照上传。', status: 'resolved', priority: 'urgent',
      sourceChannel: 'self_service', createdAtText: `${formatDay(-15)} 10:15`,
      resolution: { action: 'instant_refund', summary: '已按破损枚数极速赔付 ¥6.90 至原账户。',
        resolvedBy: '圣迪乐客服专员 · 周悦', resolvedAtText: `${formatDay(-15)} 10:32` } }],
    coCreationNotes: [{ id: 'NOTE-261209-101', memberId: DEFAULT_MEMBER_ID, memberName: '林婉清', householdLabel: '我的家',
      topic: 'breakfast_recipe', content: '想看看适合工作日上午的五分钟早餐做法。', interestNewProduct: false,
      status: 'submitted', createdAtText: `${formatDay(-2)} 19:10` }],
    timeline: [
      { id: 'EV-003', kind: 'ticket_created', side: 'consumer', title: '提交鲜蛋售后', detail: '收到鲜蛋时发现两枚破损。',
        day: 0, createdAtText: `${formatDay(0)} 08:45`, memberId: GIFT_MEMBER_ID, householdId: GIFT_HOUSEHOLD_ID,
        householdLabel: '周阿姨的家', entityId: OPEN_TICKET_ID },
      { id: 'EV-002', kind: 'order_delivered', side: 'admin', title: '冷链鲜蛋已送达', detail: '家庭库存已按最近收货与自述校准。',
        day: 0, createdAtText: `${formatDay(0)} 08:18`, memberId: DEFAULT_MEMBER_ID, householdId: DEFAULT_HOUSEHOLD_ID,
        householdLabel: '我的家', entityId: HOME_ORDER_ID },
      { id: 'EV-001', kind: 'note_submitted', side: 'consumer', title: '收到家庭心声', detail: '想看看适合工作日上午的五分钟早餐做法。',
        day: -2, createdAtText: `${formatDay(-2)} 19:10`, memberId: DEFAULT_MEMBER_ID, householdId: DEFAULT_HOUSEHOLD_ID,
        householdLabel: '我的家', entityId: 'NOTE-261209-101' },
    ],
  };
}
