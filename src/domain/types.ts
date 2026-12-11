// 1. 会员主档案（OneID 全域身份）
export interface Member {
  id: string;                        // 如 "MEM-20260722-01"
  name: string;                      // 如 "林婉清"
  avatarInitials: string;            // 如 "林"
  phoneMasked: string;               // 如 "138****6219"
  tier: 'silver' | 'gold' | 'black'; // 成长等级
  joinedDays: number;                // 入会天数，如 142
  sunlightPoints: number;            // 阳光值积分，如 1280
  welcomeEggGift?: WelcomeEggGiftGrant;
  lifecycleStage: 'visitor' | 'member' | 'first_buy' | 'repeat' | 'loyal';
  channelsMerged: Array<'douyin' | 'tmall' | 'jd' | 'miniprogram' | 'offline_qr'>;
  ltv90Days: number;                 // 90 天全域家庭累计消费（元）
  firstOrderValue: number;           // 单平台首购金额（元，用于 B 端对比）
  verifiedPurchases: number;         // 已核验购买次数
  marketingOptIn: boolean;           // 账号级营销许可
  frequencyCapDays: number;          // 触达频控天数（默认 3 天）
  lastContactDay: number | null;     // 最近一次主动触达发生的系统日序号
  unlockedBenefits: Array<{
    id: string;
    title: string;
    desc: string;
    status: 'locked' | 'available' | 'redeemed';
  }>;
}

export interface WelcomeEggGiftGrant {
  pointsGranted: number;
  consumed: boolean;
}

export interface WelcomeEggGiftStatus extends WelcomeEggGiftGrant {
  claimed: boolean;
}

// 2. 家庭子档案（支持 Multi-Home：我的家 / 爸妈的家 / 亲友家）
export interface Household {
  id: string;                        // 如 "HH-MINE", "HH-PARENTS"
  memberId: string;
  label: string;                     // 如 "我的家"、"爸妈的家"
  roleTag: 'self' | 'parents' | 'relative';
  recipientName: string;             // 收货人，如 "林婉清" / "林建国"
  address: string;                   // 如 "成都市高新区天府二街 · 麓湖生态城"
  peopleCount: number;               // 食用人数（1–12）
  dailyConsumption: number;          // 家庭日均消耗枚数（如 2.4）
  estimatedStock: number | null;     // 当前基线库存（枚）
  stockUpdatedDay: number;           // 基线更新时的系统日序号
  stockSource: 'delivery_verified' | 'user_reported' | 'estimated';
  preferredSkuId: string;            // 常购商品 SKU ID
  selectedBundleId?: BundleAudienceId;
  bundleAppliedDay?: number;
  deliveryPreference: 'weekday_evening' | 'weekend_morning' | 'confirm_each_time';
  replenishmentAuth: boolean;        // 本家庭独立补货提醒授权
  lastFeedback: {
    type: 'needed' | 'has_stock' | 'bought_elsewhere' | 'snooze' | 'ignored';
    label: string;
    day: number;
    note?: string;
  } | null;
  snoozeUntilDay: number | null;     // 反馈延后至哪一天
  activeReminderPrompt: {            // B 端主动推送后显示在 C 端首页的提醒
    id: string;
    message: string;
    sentAtText: string;
    dismissed: boolean;
  } | null;
}

// 3. Rhythm 家庭补给计划
export interface RhythmPlan {
  id: string;
  householdId: string;
  tier: 'none' | 'reminder' | 'reorder' | 'flex_plan' | 'family_care';
  status: 'active' | 'paused' | 'cancelled';
  priorTier?: 'reminder' | 'reorder' | 'flex_plan' | 'family_care';
  skuId: string;
  quantityPerPeriod: number;         // 10 | 20 | 30
  cadenceDays: number;               // 7 | 10 | 14 | 21 | 自定义
  scheduleMode: 'regular_confirm' | 'on_demand'; // 均需每期确认，无自动扣款
  nextConfirmDay: number | null;
}

export type BundleAudienceId = 'family_all' | 'kids_growth' | 'adult_light' | 'senior_care';

export interface NutritionBundleItem {
  skuId: string;
  quantityEggs: 10 | 20 | 30;
  roleLabel: string;
}

export interface NutritionBundle {
  id: BundleAudienceId;
  name: string;
  shortLabel: string;
  audienceTag: string;
  tagline: string;
  officialFacts: string[];
  scenarioCopy: string;
  items: NutritionBundleItem[];
  totalEggs: number;
  referencePrice: number;
  primarySkuId: string;
  primaryQuantityEggs: 10 | 20 | 30;
  recommendedCadenceDays: 7 | 10 | 14 | 21;
  recommendedTier: Exclude<RhythmPlan['tier'], 'none'>;
  supportsParentsQuickSetup?: boolean;
}

export interface BundleRecommendation {
  bundle: NutritionBundle;
  score: number;
  isPrimaryMatch: boolean;
  matchReason: string;
}

export interface ApplyBundleOptions {
  createOrder?: boolean;
  enablePlan?: boolean;
}

export interface ApplyBundleResult {
  household: Household;
  plan: RhythmPlan;
  bundle: NutritionBundle;
  orders: Order[];
}

export type TourStepStatus = 'pending' | 'completed' | 'skipped';
export interface TourSideState {
  consumer: TourStepStatus;
  admin: TourStepStatus;
}

// 4. 日晷蛋卡（支持 12 期进度、易撕贴激活、To/From 转赠）
export interface EggCard {
  id: string;
  cardNumber: string;                // 如 "8809 3210"
  memberId: string;
  title: string;                     // "OMEGA-3 营养礼遇年卡 · 日晷旗舰版"
  skuId: string;
  eggsPerPeriod: number;             // 30
  totalPeriods: number;              // 12 或 6
  redeemedPeriods: number;           // 如 4（日晷小蛋黄当前停留格）
  status: 'unactivated' | 'active' | 'gifted' | 'completed';
  expiresAt: string;                 // "2027-11-30"
  renewalOfferSent: boolean;         // B 端是否已对 11-12 期发送续卡礼
  giftInfo?: {
    toName: string;
    fromName: string;
    blessing: string;
    giftedAtText: string;
  };
  receivedGiftMeta?: { origin: 'gift' | 'self'; fromName?: string; toName?: string; blessing?: string };
  redemptionHistory: Array<{
    period: number;
    dateText: string;
    householdLabel: string;
    orderId: string;
    status: 'delivered' | 'shipping' | 'pending_ship';
  }>;
}

export interface ScanRedeemInput {
  cardNumber: string;
  pin: string;
  origin: 'gift' | 'self';
  fromName?: string;
  blessing?: string;
  recipientName: string;
  householdLabel: string;
  roleTag: 'self' | 'parents';
  address: string;
  peopleCount: number;
  deliveryPreference: Household['deliveryPreference'];
  deliverySlot: string;
  enableGentleReminder?: boolean;
}

export interface ScanRedeemResult {
  member: Member;
  household: Household;
  plan: RhythmPlan;
  card: EggCard;
  order: Order;
}

export type OrderChannelType = 'online' | 'offline_store';

// 5. 订单实体（贯穿 C 端下单/约蛋与 B 端履约回补）
export interface Order {
  id: string;                        // 如 "SDL2612110418"
  memberId: string;
  householdId: string;
  householdLabel: string;
  source: 'rhythm_reorder' | 'rhythm_plan' | 'egg_card' | 'welcome_egg_points' | 'tmall_sync' | 'jd_sync' | 'douyin_sync' | 'offline_store_sync';
  channelType?: OrderChannelType;
  storeName?: string;
  afterSalesWindowDays?: number;
  skuId: string;
  skuName: string;
  quantityEggs: number;              // 10 | 20 | 30
  amount: number;                    // 实付金额（蛋卡兑蛋为 0，展示"蛋卡抵扣"）
  originalAmount?: number;           // 抵扣前金额（元）
  discountAmount?: number;           // 阳光值抵扣金额（元）
  pointsSpent?: number;
  status: 'pending_ship' | 'shipping' | 'delivered' | 'cancelled' | 'refunded';
  createdAtText: string;
  createdDay: number;
  deliveredDay?: number;
  deliverySlot: string;
  traceBatchCode: string;            // 关联一蛋一码批次，如 "SDL-ZT261209-083"
  eggCardId?: string;
  bundleId?: BundleAudienceId;
}

export interface OrderAfterSalesEligibility {
  orderId: string;
  channelType: OrderChannelType;
  eligibleForSelfService: boolean;
  expired: boolean;
  deadlineDay: number | null;
  deadlineText: string | null;
  statusBadgeText: string;
}

export type ServiceTicketSourceChannel = 'self_service' | 'online_cs' | 'overdue_escalation';
export type ServiceRatingScore = 1 | 2 | 3 | 4 | 5;

// 6. 售后工单实体（触发最高优先级信任护栏）
export interface ServiceTicket {
  id: string;                        // 如 "SRV-261211-092"
  memberId: string;
  householdId: string;
  householdLabel: string;
  orderId: string;
  issueType: 'broken_1_2' | 'broken_3_plus' | 'delivery_delay' | 'freshness' | 'other';
  issueLabel: string;
  description: string;
  status: 'open' | 'resolved';
  priority: 'urgent' | 'normal';
  createdAtText: string;
  sourceChannel?: ServiceTicketSourceChannel;
  escalatedFromCs?: boolean;
  rating?: ServiceRatingScore;
  ratingTags?: string[];
  ratingComment?: string;
  ratedAtText?: string;
  resolution?: {
    action: 'instant_refund' | 'resend_box' | 'coupon_care';
    summary: string;                 // 如 "已极速赔付 ¥12.00 至原账户"
    resolvedBy: string;              // 如 "圣迪乐客服专员 · 周悦"
    resolvedAtText: string;
  };
}

export interface CustomerChatMessage {
  id: string;
  memberId: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  createdAtText: string;
  attachedOrderId?: string;
  quickAction?: 'escalate_overdue' | 'view_aftersales' | 'view_trace' | 'view_card' | 'rate_service';
}

// 7. 智能触达决策结果（实时计算，不落冗余静态态）
export interface TouchDecision {
  householdId: string;
  outcome: 'execute' | 'delay' | 'silent';
  kind: 'service' | 'outbound' | 'none';
  headline: string;                  // 如 "适合发送温和补货询问" / "售后优先，暂缓所有触达"
  reason: string;
  stopCondition: string;
  windowStartDay: number | null;
  windowEndDay: number | null;
  estimatedRemaining: number | null;
  canDispatchOutbound: boolean;      // 控制 B 端「发送提醒」按钮是否可点
  reminderPreview: string | null;
  ruleTrace: Array<{
    step: number;
    ruleName: string;
    status: 'pass' | 'trigger' | 'skipped';
    detail: string;
  }>;
}

// 8. 家庭心声共创记录
export interface CoCreationNote {
  id: string;
  memberId: string;
  memberName: string;
  householdLabel: string;
  topic: 'delivery' | 'packaging' | 'new_product' | 'breakfast_recipe';
  content: string;
  interestNewProduct: boolean;
  status: 'submitted' | 'adopted';
  createdAtText: string;
  adoptedReply?: string;
  pointsAwarded?: number;
}

export type Side = 'consumer' | 'admin';
export type Benefit = Member['unlockedBenefits'][number];
export type Channel = Member['channelsMerged'][number];
export type FeedbackType = NonNullable<Household['lastFeedback']>['type'];
export type ReplenishmentFeedback = FeedbackType | {
  type: FeedbackType;
  remainingEggs?: number;
  note?: string;
};
export type HouseholdHabits = Pick<Household, 'peopleCount' | 'dailyConsumption' | 'deliveryPreference'>;
export type AddHouseholdInput = Pick<Household, 'label' | 'roleTag' | 'recipientName' | 'address'> &
  Partial<HouseholdHabits & Pick<Household, 'preferredSkuId' | 'replenishmentAuth' | 'estimatedStock'>>;
export type RhythmPlanPatch = Partial<Pick<RhythmPlan, 'tier' | 'status' | 'skuId' | 'quantityPerPeriod' |
  'cadenceDays' | 'scheduleMode' | 'nextConfirmDay'>>;
export type RhythmPlanStep = 'defer_3d' | 'skip' | 'pause' | 'resume' | 'cancel';
export type EggCardGiftInput = Pick<NonNullable<EggCard['giftInfo']>, 'toName' | 'fromName' | 'blessing'>;
export type CoCreationInput = Pick<CoCreationNote, 'topic' | 'content' | 'interestNewProduct'> & { householdId?: string };
export type QuickOrderSource = Extract<Order['source'], 'rhythm_reorder' | 'rhythm_plan'>;
export interface RedeemPointsForEggBoxInput {
  householdId?: string;
  skuId?: string;
  quantityEggs?: ProductSku['specs'][number]['quantityEggs'];
}
export type OrderSource = Order['source'];
export type IssueType = ServiceTicket['issueType'];
export type ResolutionAction = NonNullable<ServiceTicket['resolution']>['action'];

export interface ProductSku {
  id: string;
  name: string;
  shortName: string;
  scenario: string;
  description: string;
  specs: Array<{ quantityEggs: 10 | 20 | 30; label: string; price: number }>;
  highlights: string[];
  certifications: string[];
}
export type Sku = ProductSku;
export interface EggCardProduct {
  name: string;
  description: string;
  highlights: string[];
  specs: Array<{ totalPeriods: 6 | 12; eggsPerPeriod: 30; label: string; price: number }>;
}
export interface TraceNode {
  step: 1 | 2 | 3 | 4 | 5;
  title: string;
  detail: string;
}
export interface TraceCertificate {
  name: string;
  issuedAt: string;
  expiresAt: string;
}
export interface TraceBatch {
  code: string;
  baseName: string;
  packedAt: string;
  shippedAt: string;
  deliveredAt: string;
  coldChainTemperature: number;
  nodes: TraceNode[];
  certificates: TraceCertificate[];
}
export type TimelineEventKind = 'household_added' | 'habits_updated' | 'plan_updated' |
  'permission_updated' | 'feedback_received' | 'window_entered' | 'reminder_dispatched' |
  'frequency_updated' | 'order_created' | 'order_shipped' | 'order_delivered' |
  'card_redeemed' | 'card_activated' | 'card_gifted' | 'renewal_offered' |
  'benefit_redeemed' | 'ticket_created' | 'ticket_resolved' | 'note_submitted' | 'note_adopted' | 'bundle_applied' |
  'ticket_rated' | 'stock_calibrated' | 'egg_card_scan_activated';
export interface TimelineEvent {
  id: string;
  kind: TimelineEventKind;
  side: Side | 'system';
  title: string;
  detail: string;
  day: number;
  createdAtText: string;
  memberId: string;
  householdId?: string;
  householdLabel?: string;
  entityId?: string;
}

export interface InventoryForecast {
  householdId: string;
  estimatedRemaining: number | null;
  daysUntilEmpty: number | null;
  emptyDay: number | null;
  windowStartDay: number | null;
  windowEndDay: number | null;
  inWindow: boolean;
  curve: { day: number; remaining: number | null }[];
}
export interface HouseholdProfile {
  household: Household;
  bundleLabel: string | null;
  member: Member;
  plan: RhythmPlan | null;
  forecast: InventoryForecast;
  decision: TouchDecision;
  hasPendingOrder: boolean;
  hasOpenTicket: boolean;
  lastDeliveryDay: number | null;
  orders: Order[];
  tickets: ServiceTicket[];
  timeline: TimelineEvent[];
}
export type HouseholdFilter = 'all' | 'window' | 'multi_home' | 'open_service' | 'egg_card';
export interface OverviewMetrics {
  activeHouseholds: number;
  multiHomeHouseholds: number;
  upcomingReplenishments: number;
  readyToRemindHouseholds: number;
  activeCards: number;
  renewalWindowCards: number;
  openTickets: number;
  overdueEscalatedTickets: number;
  pendingRatingTickets: number;
  ratedTicketsCount: number;
  avgServiceRating: number | null;
  pendingOrders: number;
  bundleAdoptedHouseholds: number;
  bundleDistribution: Record<BundleAudienceId, number>;
}
export type ActionQueueItem =
  | { priority: 'P0'; kind: 'service'; id: string; title: string; ticket: ServiceTicket }
  | { priority: 'P1'; kind: 'fulfillment'; id: string; title: string; order: Order }
  | { priority: 'P2'; kind: 'replenishment'; id: string; title: string; household: Household; decision: TouchDecision }
  | { priority: 'P3'; kind: 'renewal'; id: string; title: string; card: EggCard };
export interface DomainState {
  currentDay: number;
  side: Side;
  activeMemberId: string;
  activeHouseholdId: string;
  members: Member[];
  households: Household[];
  plans: RhythmPlan[];
  cards: EggCard[];
  orders: Order[];
  serviceTickets: ServiceTicket[];
  coCreationNotes: CoCreationNote[];
  chatMessages?: CustomerChatMessage[];
  timeline: TimelineEvent[];
  unread: Record<Side, number>;
  nextSequence: number;
}
export type ActionResult<T = void> =
  { ok: true; data: T; message: string } | { ok: false; error: string; message: string };
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
