import {
  buildActionQueue, buildHouseholdProfile, buildOverviewMetrics, evaluateOrderAfterSales, evaluateTouchDecision, filterHouseholds,
  forecastInventory, isCardActive, isCardInRenewalWindow, isPendingOrder, recommendBundlesForHousehold, remainingStock,
} from './engine';
import {
  ACTIVATABLE_CARD_ID, ACTIVATION_CARD_NUMBER, ACTIVATION_CARD_PIN, BUNDLE_LABELS, CHANNEL_LABELS, createSeedState, dateForDay,
  DELIVERY_PREFERENCE_LABELS, EGG_BOX_POINTS_PER_YUAN, EGG_CARD_PRODUCT, FAMILY_CARE_BENEFIT, FEEDBACK_LABELS, formatDay, formatShortDay,
  ISSUE_LABELS, LOWER_CHOLESTEROL_SKU_ID, NUTRITION_BUNDLES, OMEGA_SKU_ID, ORDER_SOURCE_LABELS, PLAN_TIER_LABELS, PRODUCT_SKUS,
  RENEWAL_BENEFIT_TITLE, TICKET_SOURCE_LABELS, TOPIC_LABELS, TRACE_BATCHES, WELCOME_EGG_GIFT_BENEFIT, WELCOME_EGG_GIFT_POINTS,
} from './seed';
import type {
  ActionResult, AddHouseholdInput, ApplyBundleOptions, ApplyBundleResult, Benefit, BundleAudienceId, BundleRecommendation,
  CoCreationInput, CoCreationNote, CustomerChatMessage, DomainState, EggCard, EggCardGiftInput,
  Household, HouseholdFilter, HouseholdHabits, IssueType, Member, NutritionBundle, Order, QuickOrderSource, ReplenishmentFeedback,
  OrderAfterSalesEligibility, RedeemPointsForEggBoxInput, ResolutionAction, RhythmPlan, RhythmPlanPatch, RhythmPlanStep, ScanRedeemInput, ScanRedeemResult,
  ServiceRatingScore, ServiceTicket, ServiceTicketSourceChannel, Side, StorageLike,
  TimelineEvent, TimelineEventKind, WelcomeEggGiftStatus,
} from './types';

export const STORAGE_KEY = 'sundaily-membership-platform:v1';
const STORAGE_VERSION = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
type Check = (value: unknown) => boolean;
const string: Check = (value) => typeof value === 'string';
const bool: Check = (value) => typeof value === 'boolean';
const number: Check = (value) => typeof value === 'number' && Number.isFinite(value);
const integer: Check = (value) => typeof value === 'number' && Number.isSafeInteger(value);
const nonnegative: Check = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const dayIndex: Check = (value) => typeof value === 'number' && Number.isSafeInteger(value) && Math.abs(value) <= 1_000_000;
const isoDate: Check = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
const nullable = (check: Check): Check => (value) => value === null || check(value);
const optional = (check: Check): Check => (value) => value === undefined || check(value);
const list = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const oneOf = (...values: string[]): Check => (value) => typeof value === 'string' && values.includes(value);
const shape = (fields: Record<string, Check>): Check => (value) =>
  isRecord(value) && Object.entries(fields).every(([key, check]) => check(value[key]));
const checkBenefit = shape({ id: string, title: string, desc: string, status: oneOf('locked', 'available', 'redeemed') });
const checkMember = shape({
  id: string, name: string, avatarInitials: string, phoneMasked: string, tier: oneOf('silver', 'gold', 'black'),
  joinedDays: nonnegative, sunlightPoints: nonnegative, lifecycleStage: oneOf('visitor', 'member', 'first_buy', 'repeat', 'loyal'),
  welcomeEggGift: optional(shape({ pointsGranted: (value) => typeof value === 'number' && integer(value) && value > 0, consumed: bool })),
  channelsMerged: list(oneOf(...Object.keys(CHANNEL_LABELS))), ltv90Days: nonnegative, firstOrderValue: nonnegative,
  verifiedPurchases: nonnegative, marketingOptIn: bool, frequencyCapDays: (value) => typeof value === 'number' && validCap(value),
  lastContactDay: nullable(dayIndex), unlockedBenefits: list(checkBenefit),
});
const checkHabits = {
  peopleCount: (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 12,
  dailyConsumption: (value: unknown) => typeof value === 'number' && value > 0 && Number.isFinite(value),
  deliveryPreference: oneOf(...Object.keys(DELIVERY_PREFERENCE_LABELS)),
};
const checkRole = oneOf('self', 'parents', 'relative');
const checkBundleId = oneOf(...Object.keys(BUNDLE_LABELS));
const checkHousehold = shape({
  ...checkHabits, id: string, memberId: string, label: string, roleTag: checkRole, recipientName: string, address: string,
  estimatedStock: nullable(nonnegative), stockUpdatedDay: dayIndex, stockSource: oneOf('delivery_verified', 'user_reported', 'estimated'),
  preferredSkuId: string, replenishmentAuth: bool, snoozeUntilDay: nullable(dayIndex),
  selectedBundleId: optional(checkBundleId), bundleAppliedDay: optional(dayIndex),
  lastFeedback: nullable(shape({ type: oneOf(...Object.keys(FEEDBACK_LABELS)), label: string, day: dayIndex, note: optional(string) })),
  activeReminderPrompt: nullable(shape({ id: string, message: string, sentAtText: string, dismissed: bool })),
});
const checkPlanTier = oneOf(...Object.keys(PLAN_TIER_LABELS));
const checkPlanStatus = oneOf('active', 'paused', 'cancelled');
const checkScheduleMode = oneOf('regular_confirm', 'on_demand');
const checkPlan = shape({
  id: string, householdId: string, tier: checkPlanTier, status: checkPlanStatus,
  priorTier: optional(oneOf('reminder', 'reorder', 'flex_plan', 'family_care')), skuId: string, quantityPerPeriod: integer,
  cadenceDays: (value) => typeof value === 'number' && validCadence(value), scheduleMode: checkScheduleMode, nextConfirmDay: nullable(dayIndex),
});
const checkCardOrderStatus = oneOf('delivered', 'shipping', 'pending_ship');
const checkCardOrigin = oneOf('gift', 'self');
const checkCard = shape({
  id: string, cardNumber: string, memberId: string, title: string, skuId: string, eggsPerPeriod: nonnegative,
  totalPeriods: nonnegative, redeemedPeriods: nonnegative, status: oneOf('unactivated', 'active', 'gifted', 'completed'),
  expiresAt: isoDate, renewalOfferSent: bool,
  giftInfo: optional(shape({ toName: string, fromName: string, blessing: string, giftedAtText: string })),
  receivedGiftMeta: optional(shape({ origin: checkCardOrigin, fromName: optional(string), toName: optional(string), blessing: optional(string) })),
  redemptionHistory: list(shape({ period: nonnegative, dateText: string, householdLabel: string, orderId: string, status: checkCardOrderStatus })),
});
const checkOrder = shape({
  id: string, memberId: string, householdId: string, householdLabel: string,
  source: oneOf(...Object.keys(ORDER_SOURCE_LABELS)),
  channelType: optional(oneOf('online', 'offline_store')), storeName: optional(string), afterSalesWindowDays: optional(nonnegative),
  skuId: string, skuName: string, quantityEggs: nonnegative, amount: nonnegative,
  originalAmount: optional(nonnegative), discountAmount: optional(nonnegative), pointsSpent: optional(nonnegative),
  status: oneOf('pending_ship', 'shipping', 'delivered', 'cancelled', 'refunded'),
  createdAtText: string, createdDay: dayIndex, deliveredDay: optional(dayIndex), deliverySlot: string, traceBatchCode: string, eggCardId: optional(string),
  bundleId: optional(checkBundleId),
});
const checkIssue = oneOf(...Object.keys(ISSUE_LABELS));
const checkResolution = oneOf('instant_refund', 'resend_box', 'coupon_care');
const checkRating = (value: unknown): value is ServiceRatingScore =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
const checkTicket = shape({
  id: string, memberId: string, householdId: string, householdLabel: string, orderId: string, issueType: checkIssue,
  issueLabel: string, description: string, status: oneOf('open', 'resolved'), priority: oneOf('urgent', 'normal'), createdAtText: string,
  resolution: optional(shape({ action: checkResolution, summary: string, resolvedBy: string, resolvedAtText: string })),
  sourceChannel: optional(oneOf(...Object.keys(TICKET_SOURCE_LABELS))), escalatedFromCs: optional(bool),
  rating: optional(checkRating), ratingTags: optional(list(string)), ratingComment: optional(string), ratedAtText: optional(string),
});
const checkChatSender = oneOf('user', 'assistant', 'system');
const checkChatQuickAction = oneOf('escalate_overdue', 'view_aftersales', 'view_trace', 'view_card', 'rate_service');
const checkChatMessage = shape({
  id: string, memberId: string, sender: checkChatSender, text: string, createdAtText: string,
  attachedOrderId: optional(string), quickAction: optional(checkChatQuickAction),
});
const checkTopic = oneOf(...Object.keys(TOPIC_LABELS));
const checkNote = shape({
  id: string, memberId: string, memberName: string, householdLabel: string, topic: checkTopic, content: string, interestNewProduct: bool,
  status: oneOf('submitted', 'adopted'), createdAtText: string, adoptedReply: optional(string), pointsAwarded: optional(nonnegative),
});
const checkEvent = shape({
  id: string, kind: oneOf(
    'household_added', 'habits_updated', 'plan_updated', 'permission_updated', 'feedback_received', 'window_entered',
    'reminder_dispatched', 'frequency_updated', 'order_created', 'order_shipped', 'order_delivered',
    'card_redeemed', 'card_activated', 'card_gifted', 'renewal_offered', 'benefit_redeemed',
    'ticket_created', 'ticket_resolved', 'note_submitted', 'note_adopted', 'bundle_applied',
    'ticket_rated', 'stock_calibrated', 'egg_card_scan_activated',
  ), side: oneOf('consumer', 'admin', 'system'), title: string, detail: string, day: dayIndex, createdAtText: string,
  memberId: string, householdId: optional(string), householdLabel: optional(string), entityId: optional(string),
});
const checkSide = oneOf('consumer', 'admin');
const checkStateShape = shape({
  currentDay: dayIndex, side: checkSide, activeMemberId: string, activeHouseholdId: string,
  members: list(checkMember), households: list(checkHousehold), plans: list(checkPlan), cards: list(checkCard),
  orders: list(checkOrder), serviceTickets: list(checkTicket), coCreationNotes: list(checkNote), timeline: list(checkEvent),
  chatMessages: optional(list(checkChatMessage)),
  unread: shape({ consumer: nonnegative, admin: nonnegative }), nextSequence: integer,
});

function validCadence(days: number): boolean { return Number.isSafeInteger(days) && days >= 1 && days <= 365; }
function validCap(days: number): boolean { return Number.isInteger(days) && days >= 1 && days <= 7; }
function validState(value: unknown): value is DomainState {
  if (!checkStateShape(value)) return false;
  const state = value as DomainState; // All payload fields are validated above before cross-reference checks.
  if (state.currentDay < 0 || state.nextSequence < 1000) return false;
  const members = new Set(state.members.map((member) => member.id));
  const households = new Map(state.households.map((household) => [household.id, household.memberId]));
  const orders = new Map(state.orders.map((order) => [order.id, order]));
  const cards = new Set(state.cards.map((card) => card.id));
  return members.has(state.activeMemberId) && households.get(state.activeHouseholdId) === state.activeMemberId &&
    members.size === state.members.length && households.size === state.households.length &&
    orders.size === state.orders.length && cards.size === state.cards.length &&
    state.households.every((household) => members.has(household.memberId) && Boolean(findSku(household.preferredSkuId))) &&
    state.plans.every((plan) => households.has(plan.householdId) && Boolean(findSpec(plan.skuId, plan.quantityPerPeriod))) &&
    state.cards.every((card) => members.has(card.memberId) && card.redeemedPeriods <= card.totalPeriods &&
      Boolean(findSpec(card.skuId, card.eggsPerPeriod)) && card.redemptionHistory.every((record) => orders.get(record.orderId)?.eggCardId === card.id)) &&
    state.orders.every((order) => households.get(order.householdId) === order.memberId && Boolean(findSpec(order.skuId, order.quantityEggs)) &&
      (!order.eggCardId || cards.has(order.eggCardId))) &&
    state.serviceTickets.every((ticket) => orders.get(ticket.orderId)?.householdId === ticket.householdId &&
      households.get(ticket.householdId) === ticket.memberId) &&
    state.coCreationNotes.every((note) => members.has(note.memberId)) &&
    (state.chatMessages?.every((message) => members.has(message.memberId) &&
      (message.attachedOrderId === undefined || orders.get(message.attachedOrderId)?.memberId === message.memberId)) ?? true);
}

function resolveStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function restoreState(storage: StorageLike | null): DomainState {
  try {
    const serialized = storage?.getItem(STORAGE_KEY);
    if (serialized) {
      const payload: unknown = JSON.parse(serialized);
      if (isRecord(payload) && payload.version === STORAGE_VERSION && validState(payload.state)) {
        restoreWelcomeEggGifts(payload.state);
        return payload.state;
      }
    }
  } catch {
    // Storage access and corrupt data are both recoverable.
  }
  return createSeedState();
}

function freezeSnapshot<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value as Record<string, unknown>)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
}

const success = <T>(data: T, message: string): ActionResult<T> => ({ ok: true, data, message });
const failure = <T = never>(message: string): ActionResult<T> => ({ ok: false, error: message, message });
const findSku = (id: string) => PRODUCT_SKUS.find((item) => item.id === id);
const findSpec = (id: string, quantity: number) => findSku(id)?.specs.find((spec) => spec.quantityEggs === quantity);
const memberFor = (state: DomainState, id: string) => state.members.find((member) => member.id === id);
const householdFor = (state: DomainState, id: string) => state.households.find((household) => household.id === id);
const ownedHousehold = (state: DomainState, id: string) => state.households.find((household) => household.id === id && household.memberId === state.activeMemberId);
const planFor = (state: DomainState, id: string) => state.plans.find((plan) => plan.householdId === id);
const orderFor = (state: DomainState, id: string) => state.orders.find((order) => order.id === id);
const normalizeCardNumber = (numberText: string) => numberText.trim().toUpperCase().replace(/^SDL[\s-]*/, '').replace(/[\s-]/g, '');
const isRegisteredCardNumber = (state: DomainState, normalizedNumber: string) => state.cards.some((card) =>
  (card.status !== 'unactivated' || card.redeemedPeriods > 0) && normalizeCardNumber(card.cardNumber) === normalizedNumber);
const refDate = (day: number) => dateForDay(day).slice(2).replace(/-/g, '');

function getWelcomeEggBenefit(member: Member): Benefit | undefined {
  return member.unlockedBenefits.find((item) => item.id === WELCOME_EGG_GIFT_BENEFIT.id);
}

function grantWelcomeEggGift(member: Member, benefit: Benefit): void {
  benefit.status = 'redeemed';
  member.welcomeEggGift = { pointsGranted: WELCOME_EGG_GIFT_POINTS, consumed: false };
  member.sunlightPoints += WELCOME_EGG_GIFT_POINTS;
}

function restoreWelcomeEggGifts(state: DomainState): void {
  for (const member of state.members) {
    if (member.welcomeEggGift) continue;
    const benefit = getWelcomeEggBenefit(member);
    if (!benefit) continue;
    if (state.timeline.some((event) => event.memberId === member.id && event.kind === 'egg_card_scan_activated')) {
      // The old scan path credited the balance before it recorded the gift grant.
      benefit.status = 'redeemed';
      member.welcomeEggGift = { pointsGranted: WELCOME_EGG_GIFT_POINTS, consumed: false };
    } else if (benefit.status === 'redeemed' && state.timeline.some((event) => event.memberId === member.id &&
      event.kind === 'benefit_redeemed' && event.entityId === benefit.id)) {
      // The old manual claim recorded a receipt without crediting the balance.
      grantWelcomeEggGift(member, benefit);
    }
  }
}

function timestamp(state: DomainState): string {
  const minutes = state.nextSequence - 1000;
  const hour = 9 + Math.floor(minutes / 60) % 12;
  return `${formatDay(state.currentDay)} ${String(hour).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function recordEvent(
  state: DomainState, side: TimelineEvent['side'], kind: TimelineEventKind, title: string, detail: string,
  memberId: string, household?: Household, entityId?: string,
): void {
  const createdAtText = timestamp(state);
  const id = `EV-${state.nextSequence++}`;
  state.timeline.unshift({
    id, kind, side, title, detail, memberId, day: state.currentDay, createdAtText,
    ...(household ? { householdId: household.id, householdLabel: household.label } : {}),
    ...(entityId ? { entityId } : {}),
  });
  if (side === 'system') state.unread.admin += 1;
  else state.unread[side === 'admin' ? 'consumer' : 'admin'] += 1;
}

function dismissPrompt(household: Household): void {
  if (household.activeReminderPrompt) household.activeReminderPrompt.dismissed = true;
}

function unlockBenefit(member: Member, value: Benefit): void {
  const benefit = member.unlockedBenefits.find((item) => item.id === value.id);
  if (!benefit) member.unlockedBenefits.push({ ...value, status: 'available' });
  else if (benefit.status === 'locked') benefit.status = 'available';
}

function makePlan(household: Household): RhythmPlan {
  const sku = findSku(household.preferredSkuId);
  const preferredQuantity = household.roleTag === 'parents' ? 20 : 30;
  const quantityPerPeriod = sku?.specs.find((item) => item.quantityEggs === preferredQuantity)?.quantityEggs ?? sku?.specs[0]?.quantityEggs ?? 30;
  return {
    id: `PLAN-${household.id}`, householdId: household.id, tier: household.roleTag === 'parents' ? 'family_care' : 'none',
    status: 'active', skuId: household.preferredSkuId, quantityPerPeriod, cadenceDays: 14, scheduleMode: 'on_demand', nextConfirmDay: null,
  };
}

function refreshLtv(state: DomainState, member: Member): void {
  member.ltv90Days = state.orders.filter((order) => order.memberId === member.id && order.createdDay > state.currentDay - 90 &&
    order.status !== 'cancelled' && order.status !== 'refunded').reduce((sum, order) => sum + order.amount, 0);
}

function addOrder(
  state: DomainState, household: Household, skuId: string, quantityEggs: number, source: QuickOrderSource | 'egg_card' | 'welcome_egg_points',
  deliverySlot: string, options: {
    eggCardId?: string;
    bundleId?: BundleAudienceId;
    pointsDiscount?: { discountAmount: number; pointsSpent: number };
  } = {},
): Order {
  const sku = findSku(skuId)!;
  const spec = findSpec(skuId, quantityEggs)!;
  const { eggCardId, bundleId, pointsDiscount } = options;
  const order: Order = {
    id: `SDL${refDate(state.currentDay)}${String(state.nextSequence).padStart(4, '0')}`, memberId: household.memberId, householdId: household.id,
    householdLabel: household.label, source, skuId, skuName: sku.name, quantityEggs,
    amount: eggCardId ? 0 : spec.price - (pointsDiscount?.discountAmount ?? 0),
    status: 'pending_ship', createdAtText: timestamp(state), createdDay: state.currentDay, deliverySlot,
    traceBatchCode: source === 'egg_card' || skuId === OMEGA_SKU_ID ? TRACE_BATCHES[0].code : '',
    ...(eggCardId ? { eggCardId } : {}),
    ...(bundleId ? { bundleId } : {}),
    ...(pointsDiscount ? { originalAmount: spec.price, ...pointsDiscount } : {}),
  };
  // Split orders share one event, so each suborder reserves an ID of its own.
  if (bundleId) state.nextSequence += 1;
  state.orders.unshift(order);
  dismissPrompt(household);
  if (order.amount > 0) {
    const member = memberFor(state, household.memberId)!;
    if (!member.firstOrderValue) member.firstOrderValue = order.amount;
    if (!member.channelsMerged.includes('miniprogram')) member.channelsMerged.push('miniprogram');
    refreshLtv(state, member);
  }
  return order;
}

function updateCardOrderStatus(state: DomainState, order: Order, status: EggCard['redemptionHistory'][number]['status']): void {
  const card = state.cards.find((item) => item.id === order.eggCardId);
  const record = card?.redemptionHistory.find((entry) => entry.orderId === order.id);
  if (record) record.status = status;
}

function receiveOrder(state: DomainState, id: string, side: Side): ActionResult<Order> {
  const order = orderFor(state, id);
  if (!order || (side === 'consumer' && order.memberId !== state.activeMemberId)) return failure('未找到这笔订单。');
  if (order.status !== 'shipping') return failure('配送中的订单才可以确认签收。');
  const household = householdFor(state, order.householdId);
  const member = memberFor(state, order.memberId);
  if (!household || !member) return failure('订单关联的家庭档案不存在。');
  order.status = 'delivered';
  order.deliveredDay = state.currentDay;
  household.estimatedStock = (remainingStock(household, state.currentDay) ?? 0) + order.quantityEggs;
  household.stockUpdatedDay = state.currentDay;
  household.stockSource = 'delivery_verified';
  if (household.lastFeedback?.type === 'needed') household.lastFeedback = null;
  dismissPrompt(household);
  if (order.amount > 0) {
    member.verifiedPurchases += 1;
    if (member.verifiedPurchases === 1 && (member.lifecycleStage === 'visitor' || member.lifecycleStage === 'member')) {
      member.lifecycleStage = 'first_buy';
      const benefit = member.unlockedBenefits.find((item) => item.id === 'first_order');
      if (benefit) unlockBenefit(member, benefit);
    } else if (member.verifiedPurchases >= 2 && member.lifecycleStage === 'first_buy') {
      member.lifecycleStage = 'repeat';
      const benefit = member.unlockedBenefits.find((item) => item.id === 'repeat_purchase');
      if (benefit) unlockBenefit(member, benefit);
    }
  }
  updateCardOrderStatus(state, order, 'delivered');
  recordEvent(state, side, 'order_delivered', '冷链鲜蛋已签收', `${household.label}的鲜蛋库存已增加 ${order.quantityEggs} 枚。`,
    order.memberId, household, order.id);
  return success(order, '已确认签收，家庭库存已更新。');
}

function openServiceTicket(
  draft: DomainState, orderId: string, issueType: IssueType, description: string, viaCustomerService: boolean,
): ActionResult<ServiceTicket> {
  const order = orderFor(draft, orderId);
  if (!order || order.memberId !== draft.activeMemberId) return failure('未找到当前会员的该笔订单。');
  if (!checkIssue(issueType)) return failure('请选择需要处理的售后问题。');
  if (typeof description !== 'string') return failure('请提供有效的售后说明。');
  const { expired } = evaluateOrderAfterSales(order, draft.currentDay);
  if (!viaCustomerService) {
    if (expired) return failure('该订单自助售后申请时效已过，请联系在线客服处理。');
    if (order.status !== 'delivered' && !(issueType === 'delivery_delay' && isPendingOrder(order))) {
      return failure('当前订单状态无法提交这类售后申请。');
    }
  }
  if (draft.serviceTickets.some((item) => item.orderId === orderId && item.status === 'open')) {
    return failure('已有在办工单，处理进度可在订单中查看。');
  }
  const household = householdFor(draft, order.householdId)!;
  const sourceChannel: ServiceTicketSourceChannel = viaCustomerService ? (expired ? 'overdue_escalation' : 'online_cs') : 'self_service';
  const ticket: ServiceTicket = {
    id: `SRV-${refDate(draft.currentDay)}-${draft.nextSequence}`,
    memberId: order.memberId, householdId: household.id, householdLabel: household.label, orderId,
    issueType, issueLabel: ISSUE_LABELS[issueType], description: description.trim() || ISSUE_LABELS[issueType],
    status: 'open', priority: viaCustomerService || issueType !== 'other' ? 'urgent' : 'normal', createdAtText: timestamp(draft),
    sourceChannel, ...(viaCustomerService ? { escalatedFromCs: true } : {}),
  };
  draft.serviceTickets.unshift(ticket);
  dismissPrompt(household);
  const title = viaCustomerService ? (expired ? '超期订单转人工售后' : '在线客服提交售后') : '提交鲜蛋售后';
  recordEvent(draft, 'consumer', 'ticket_created', title, ticket.issueLabel, order.memberId, household, ticket.id);
  return success(ticket, '已收到您的售后申请，我们会优先处理。');
}

/** An independent store for tests or an embedded view. Pass null to disable persistence. */
export function createDomainStore(storage: StorageLike | null = resolveStorage()) {
  let state = freezeSnapshot(restoreState(storage));
  const serverSnapshot = freezeSnapshot(createSeedState());
  const listeners = new Set<() => void>();

  function publish(next: DomainState): void {
    state = freezeSnapshot(next);
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, state }));
    } catch {
      // The current session continues in memory if storage is unavailable or full.
    }
    for (const listener of [...listeners]) listener();
  }

  function transact<T>(work: (draft: DomainState) => ActionResult<T>): ActionResult<T> {
    const draft = structuredClone(state);
    const result = work(draft);
    if (result.ok) publish(draft);
    return result;
  }

  function getNutritionBundles(): NutritionBundle[] {
    return structuredClone(NUTRITION_BUNDLES);
  }

  function getBundleRecommendations(householdId = state.activeHouseholdId, preferAudience?: BundleAudienceId): BundleRecommendation[] {
    const household = householdFor(state, householdId);
    return household ? recommendBundlesForHousehold(household, preferAudience) : [];
  }

  return {
    getState: () => state,
    getServerSnapshot: () => serverSnapshot,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    switchSide(side: Side): ActionResult<Side> {
      if (!checkSide(side)) return failure('请选择消费者端或运营台。');
      if (state.side === side && state.unread[side] === 0) return success(side, '当前视图已就绪。');
      return transact((draft) => {
        draft.side = side;
        draft.unread[side] = 0;
        return success(side, '当前视图已就绪。');
      });
    },
    switchPersona(memberId: string): ActionResult<Member> {
      return transact((draft) => {
        const member = memberFor(draft, memberId);
        const household = draft.households.find((item) => item.memberId === memberId && item.roleTag === 'self')
          ?? draft.households.find((item) => item.memberId === memberId);
        if (!member || !household) return failure('未找到该会员的家庭档案。');
        draft.activeMemberId = member.id;
        draft.activeHouseholdId = household.id;
        return success(member, `已切换到${member.name}的会员档案。`);
      });
    },
    advanceDays(days: number): ActionResult<number> {
      if (!Number.isSafeInteger(days) || days <= 0 || state.currentDay + days > 999_000) return failure('请输入有效的推进天数。');
      return transact((draft) => {
        const previousDay = draft.currentDay;
        draft.currentDay += days;
        for (const member of draft.members) {
          member.joinedDays += days;
          refreshLtv(draft, member);
        }
        for (const household of draft.households) {
          const previous = forecastInventory(household, previousDay);
          const current = forecastInventory(household, draft.currentDay);
          if (!previous.inWindow && current.inWindow) {
            recordEvent(draft, 'system', 'window_entered', '进入家庭补货窗口',
              `${household.label}已进入建议补货窗口。`, household.memberId, household);
          }
        }
        return success(draft.currentDay, `已来到 ${formatDay(draft.currentDay)}。`);
      });
    },
    resetDemoState(): ActionResult<void> {
      publish(createSeedState());
      return success(undefined, '已恢复初始体验。');
    },

    selectHousehold(householdId: string): ActionResult<Household> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        if (!household) return failure('未找到当前会员的该家庭档案。');
        draft.activeHouseholdId = household.id;
        return success(household, `已选择${household.label}。`);
      });
    },
    addHousehold(input: AddHouseholdInput): ActionResult<Household> {
      return transact((draft) => {
        const member = memberFor(draft, draft.activeMemberId)!;
        const preferredSkuId = input.preferredSkuId ?? (input.roleTag === 'parents' ? LOWER_CHOLESTEROL_SKU_ID : OMEGA_SKU_ID);
        const habits = {
          peopleCount: input.peopleCount ?? 2, dailyConsumption: input.dailyConsumption ?? 1.5,
          deliveryPreference: input.deliveryPreference ?? 'confirm_each_time',
        } satisfies HouseholdHabits;
        const estimatedStock = input.estimatedStock ?? null;
        if (!input.label.trim() || !input.recipientName.trim() || !input.address.trim()) return failure('请填写家庭名称、收货人和收货地址。');
        if (!checkRole(input.roleTag) || !shape(checkHabits)(habits) || !findSku(preferredSkuId) ||
          !nullable(nonnegative)(estimatedStock) || !optional(bool)(input.replenishmentAuth)) return failure('请检查家庭习惯、商品规格和提醒设置。');
        const household: Household = {
          ...habits, id: `HH-${draft.nextSequence}`, memberId: member.id, roleTag: input.roleTag, label: input.label.trim(),
          recipientName: input.recipientName.trim(), address: input.address.trim(), preferredSkuId, estimatedStock,
          stockUpdatedDay: draft.currentDay, stockSource: estimatedStock === null ? 'estimated' : 'user_reported',
          replenishmentAuth: input.replenishmentAuth ?? false, lastFeedback: null, snoozeUntilDay: null, activeReminderPrompt: null,
        };
        draft.households.push(household);
        draft.plans.push(makePlan(household));
        draft.activeHouseholdId = household.id;
        if (household.roleTag === 'parents') unlockBenefit(member, FAMILY_CARE_BENEFIT);
        recordEvent(draft, 'consumer', 'household_added', '新增家人的家', `${household.label}已有独立的配送地址与补给习惯。`,
          member.id, household, household.id);
        return success(household, household.roleTag === 'parents' ? '已添加爸妈的家，家庭关爱专属礼已解锁。' : '已添加家人的家。');
      });
    },
    updateHouseholdHabits(householdId: string, input: Partial<HouseholdHabits>): ActionResult<Household> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        if (!household) return failure('未找到当前会员的该家庭档案。');
        const habits: HouseholdHabits = {
          peopleCount: input.peopleCount ?? household.peopleCount,
          dailyConsumption: input.dailyConsumption ?? household.dailyConsumption,
          deliveryPreference: input.deliveryPreference ?? household.deliveryPreference,
        };
        if (!shape(checkHabits)(habits)) return failure('请填写 1–12 位食用者、有效日耗量与配送偏好。');
        if (household.dailyConsumption !== habits.dailyConsumption) {
          household.estimatedStock = remainingStock(household, draft.currentDay);
          household.stockUpdatedDay = draft.currentDay;
        }
        Object.assign(household, habits);
        recordEvent(draft, 'consumer', 'habits_updated', '更新家庭补给习惯',
          `${habits.peopleCount} 人 · 日均 ${habits.dailyConsumption} 枚 · ${DELIVERY_PREFERENCE_LABELS[habits.deliveryPreference]}`,
          household.memberId, household);
        return success(household, '家庭习惯已更新，补货日期已重新估算。');
      });
    },
    updateRhythmPlan(householdId: string, patch: RhythmPlanPatch): ActionResult<RhythmPlan> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        if (!household) return failure('未找到当前会员的该家庭档案。');
        const existing = planFor(draft, householdId);
        const plan = { ...(existing ?? makePlan(household)) };
        if (patch.tier !== undefined) plan.tier = patch.tier;
        if (patch.status !== undefined) plan.status = patch.status;
        if (patch.skuId !== undefined) plan.skuId = patch.skuId;
        if (patch.quantityPerPeriod !== undefined) plan.quantityPerPeriod = patch.quantityPerPeriod;
        if (patch.cadenceDays !== undefined) plan.cadenceDays = patch.cadenceDays;
        if (patch.scheduleMode !== undefined) plan.scheduleMode = patch.scheduleMode;
        if (patch.nextConfirmDay !== undefined) plan.nextConfirmDay = patch.nextConfirmDay;
        if (!checkPlan(plan) || !findSpec(plan.skuId, plan.quantityPerPeriod)) return failure('请选择有效的服务档位、商品规格与补给间隔。');
        if (patch.tier !== undefined && patch.tier !== 'none' && patch.status === undefined) plan.status = 'active';
        if (plan.status === 'cancelled' || plan.tier === 'none') {
          if (plan.tier !== 'none') plan.priorTier = plan.tier;
          plan.tier = 'none';
          plan.status = 'cancelled';
          plan.nextConfirmDay = null;
        } else if (patch.nextConfirmDay === undefined &&
          (patch.scheduleMode !== undefined || patch.tier !== undefined || patch.cadenceDays !== undefined)) {
          plan.nextConfirmDay = plan.scheduleMode === 'regular_confirm' ? draft.currentDay + plan.cadenceDays : null;
        }
        if (existing) draft.plans[draft.plans.indexOf(existing)] = plan;
        else draft.plans.push(plan);
        household.preferredSkuId = plan.skuId;
        if (plan.status !== 'active') dismissPrompt(household);
        recordEvent(draft, 'consumer', 'plan_updated', '调整家庭补给计划',
          `${PLAN_TIER_LABELS[plan.tier]} · 每期由您确认`, household.memberId, household, plan.id);
        return success(plan, '补给计划已更新。');
      });
    },
    applyBundleToHousehold(householdId: string, bundleId: BundleAudienceId, options?: ApplyBundleOptions): ActionResult<ApplyBundleResult> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        if (!household) return failure('未找到当前会员的该家庭档案。');
        const bundle = NUTRITION_BUNDLES.find((item) => item.id === bundleId);
        if (!bundle) return failure('未找到该营养蛋套餐。');
        if (!findSpec(bundle.primarySkuId, bundle.primaryQuantityEggs) ||
          (options?.createOrder === true && bundle.items.some((item) => !findSpec(item.skuId, item.quantityEggs)))) {
          return failure('该套餐包含无效的鲜蛋规格。');
        }

        household.selectedBundleId = bundle.id;
        household.bundleAppliedDay = draft.currentDay;
        household.preferredSkuId = bundle.primarySkuId;
        const existing = planFor(draft, householdId);
        // A legacy household can lack a plan. Use its defaults for the result until the caller enables one.
        const plan = existing ?? makePlan(household);
        if (options?.enablePlan !== false) {
          const needsActivation = !existing || plan.tier === 'none' || plan.status !== 'active';
          const cadenceChanged = plan.cadenceDays !== bundle.recommendedCadenceDays;
          plan.skuId = bundle.primarySkuId;
          plan.quantityPerPeriod = bundle.primaryQuantityEggs;
          plan.cadenceDays = bundle.recommendedCadenceDays;
          if (needsActivation) {
            plan.tier = bundle.recommendedTier;
            plan.status = 'active';
            delete plan.priorTier;
          }
          if (needsActivation || cadenceChanged) {
            plan.nextConfirmDay = plan.scheduleMode === 'regular_confirm' ? draft.currentDay + plan.cadenceDays : null;
          }
          if (!existing) draft.plans.push(plan);
        }

        const orders = options?.createOrder === true ? bundle.items.map((item) =>
          addOrder(draft, household, item.skuId, item.quantityEggs, 'rhythm_reorder',
            DELIVERY_PREFERENCE_LABELS[household.deliveryPreference], { bundleId: bundle.id }),
        ) : [];
        const orderDetail = orders.length ? `已生成 ${orders.length} 笔冷链订单。` : '本次仅应用套餐，未下单。';
        recordEvent(draft, 'consumer', 'bundle_applied', '采用人群营养蛋套餐',
          `「${household.label}」已选择${bundle.name}。${orderDetail}`, household.memberId, household, bundle.id);
        return success({ household, plan, bundle: structuredClone(bundle), orders }, `已应用${bundle.name}。${orderDetail}`);
      });
    },
    stepRhythmPlan(householdId: string, step: RhythmPlanStep): ActionResult<RhythmPlan> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        const plan = planFor(draft, householdId);
        if (!household || !plan) return failure('未找到可调整的家庭补给计划。');
        const effectiveDay = Math.max(draft.currentDay, plan.nextConfirmDay ?? draft.currentDay);
        let detail: string;
        switch (step) {
          case 'defer_3d':
          case 'skip':
            if (plan.status !== 'active' || plan.tier === 'none') return failure('请先启用补给计划。');
            plan.nextConfirmDay = effectiveDay + (step === 'defer_3d' ? 3 : plan.cadenceDays);
            dismissPrompt(household);
            detail = step === 'defer_3d' ? '已延后 3 天。' : '已跳过本期。';
            break;
          case 'pause':
            if (plan.status !== 'active' || plan.tier === 'none') return failure('没有可暂停的补给计划。');
            plan.priorTier = plan.tier;
            plan.status = 'paused';
            dismissPrompt(household);
            detail = '已暂停家庭补给提醒。待发货订单与售后仍会继续处理。';
            break;
          case 'resume':
            if (plan.status !== 'paused') return failure('没有可恢复的暂停计划。');
            plan.tier = plan.priorTier ?? plan.tier;
            plan.status = 'active';
            detail = '已恢复家庭补给计划。';
            break;
          case 'cancel':
            if (plan.status === 'cancelled') return failure('该计划已取消。');
            if (plan.tier !== 'none') plan.priorTier = plan.tier;
            plan.status = 'cancelled';
            plan.tier = 'none';
            plan.nextConfirmDay = null;
            dismissPrompt(household);
            detail = '已取消家庭补给计划。';
            break;
          default: return failure('请选择有效的计划操作。');
        }
        recordEvent(draft, 'consumer', 'plan_updated', '调整家庭补给计划', detail, household.memberId, household, plan.id);
        return success(plan, detail);
      });
    },
    togglePermission(scope: 'marketing' | 'household', enabled: boolean, householdId?: string): ActionResult<void> {
      return transact((draft) => {
        if (!bool(enabled)) return failure('请选择开启或关闭许可。');
        const member = memberFor(draft, draft.activeMemberId)!;
        const detail = enabled ? '已开启许可。' : '已关闭提醒，订单与售后服务照常。';
        if (scope === 'marketing') {
          member.marketingOptIn = enabled;
          if (!enabled) draft.households.filter((item) => item.memberId === member.id).forEach(dismissPrompt);
          recordEvent(draft, 'consumer', 'permission_updated', '更新账号营销许可', detail, member.id);
        } else if (scope === 'household') {
          const household = ownedHousehold(draft, householdId ?? draft.activeHouseholdId);
          if (!household) return failure('未找到当前会员的该家庭档案。');
          household.replenishmentAuth = enabled;
          if (enabled && household.lastFeedback?.type === 'snooze') {
            household.snoozeUntilDay = null;
            household.lastFeedback = null;
          }
          if (!enabled) dismissPrompt(household);
          recordEvent(draft, 'consumer', 'permission_updated', '更新家庭补货提醒授权', detail, member.id, household);
        } else return failure('未找到对应的许可设置。');
        return success(undefined, detail);
      });
    },
    submitReplenishmentFeedback(householdId: string, feedback: ReplenishmentFeedback): ActionResult<Household> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        if (!household) return failure('未找到当前会员的该家庭档案。');
        const input = typeof feedback === 'string' ? { type: feedback } : feedback;
        const { type, remainingEggs, note } = input;
        if (!oneOf(...Object.keys(FEEDBACK_LABELS))(type) || !optional(nonnegative)(remainingEggs)) return failure('请提供有效的补货反馈。');
        let detail: string = FEEDBACK_LABELS[type];
        household.lastFeedback = { type, label: FEEDBACK_LABELS[type], day: draft.currentDay, ...(note?.trim() ? { note: note.trim() } : {}) };
        if (type === 'has_stock' || type === 'bought_elsewhere' || remainingEggs !== undefined) {
          const currentStock = remainingStock(household, draft.currentDay) ?? 0;
          household.estimatedStock = remainingEggs ?? (type === 'has_stock' ? 12 : Math.max(10, currentStock));
          household.stockSource = 'user_reported';
          household.stockUpdatedDay = draft.currentDay;
          detail += ` · 约剩 ${household.estimatedStock} 枚`;
        }
        if (type === 'has_stock' || type === 'bought_elsewhere' || type === 'ignored') {
          household.snoozeUntilDay = draft.currentDay + (type === 'has_stock' ? 4 : type === 'bought_elsewhere' ? 5 : 1);
        } else {
          household.snoozeUntilDay = null;
          if (type === 'snooze') household.replenishmentAuth = false;
        }
        dismissPrompt(household);
        recordEvent(draft, 'consumer', 'feedback_received', '收到家庭补货反馈', detail, household.memberId, household);
        return success(household, type === 'snooze' ? '已停止该家庭的补货提醒。' : '已记下您的反馈，补货时间已更新。');
      });
    },
    adjustHouseholdRemainingEggs(householdId: string, remainingEggs: number, note?: string): ActionResult<Household> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        if (!household) return failure('未找到当前会员的该家庭档案。');
        if (!nonnegative(remainingEggs) || remainingEggs > 60) return failure('请填写 0–60 枚的有效鲜蛋余量。');
        if (!optional(string)(note)) return failure('请提供有效的余量备注。');
        household.estimatedStock = Math.round(remainingEggs * 2) / 2;
        household.stockUpdatedDay = draft.currentDay;
        household.stockSource = 'user_reported';
        const detail = `约剩 ${household.estimatedStock} 枚${note?.trim() ? ` · ${note.trim()}` : ''}`;
        recordEvent(draft, 'consumer', 'stock_calibrated', '手动校准鲜蛋余量', detail, household.memberId, household);
        return success(household, '鲜蛋余量已更新。');
      });
    },
    completeScanEggCardRedemption(input: ScanRedeemInput): ActionResult<ScanRedeemResult> {
      return transact((draft) => {
        if (!isRecord(input) || typeof input.cardNumber !== 'string' || typeof input.pin !== 'string') {
          return failure('请输入有效的实体蛋卡卡号与 4–6 位数字密码。');
        }
        const cardNumber = normalizeCardNumber(input.cardNumber);
        if (!/^\d{8}$/.test(cardNumber) || !/^\d{4,6}$/.test(input.pin.trim())) {
          return failure('请输入有效的实体蛋卡卡号与 4–6 位数字密码。');
        }
        if (isRegisteredCardNumber(draft, cardNumber)) {
          return failure('该实体蛋卡已完成首盒兑换，请直接进入会员主页查看进度。');
        }
        const { recipientName, householdLabel, address, deliverySlot, roleTag, peopleCount, deliveryPreference,
          origin, fromName, blessing, enableGentleReminder } = input;
        if (typeof recipientName !== 'string' || !recipientName.trim() || typeof householdLabel !== 'string' ||
          !householdLabel.trim() || typeof address !== 'string' || !address.trim()) {
          return failure('请填写收货人、家庭称呼和收货地址。');
        }
        if ((roleTag !== 'self' && roleTag !== 'parents') || !checkHabits.peopleCount(peopleCount) ||
          !checkHabits.deliveryPreference(deliveryPreference) || typeof deliverySlot !== 'string' || !deliverySlot.trim()) {
          return failure('请检查收货家庭、食用人数和配送时段。');
        }
        if (!checkCardOrigin(origin) || !optional(string)(fromName) || !optional(string)(blessing) || !optional(bool)(enableGentleReminder)) {
          return failure('请检查蛋卡来源、礼赠信息和提醒设置。');
        }

        const seq = draft.nextSequence++;
        const name = recipientName.trim();
        const wantsReminder = enableGentleReminder ?? true;
        const member: Member = {
          id: `MEM-SCAN-${seq}`, name, avatarInitials: name.slice(0, 1), phoneMasked: `139****${String(seq).slice(-4)}`,
          tier: 'gold', joinedDays: 0, sunlightPoints: 0, lifecycleStage: 'first_buy', channelsMerged: ['offline_qr', 'miniprogram'],
          ltv90Days: 0, firstOrderValue: 0, verifiedPurchases: 0, marketingOptIn: wantsReminder, frequencyCapDays: 3, lastContactDay: null,
          unlockedBenefits: [],
        };
        const welcomeBenefit: Benefit = { ...WELCOME_EGG_GIFT_BENEFIT, status: 'redeemed' };
        grantWelcomeEggGift(member, welcomeBenefit);
        member.unlockedBenefits.push(welcomeBenefit);
        if (roleTag === 'parents') unlockBenefit(member, FAMILY_CARE_BENEFIT);
        const household: Household = {
          id: `HH-SCAN-${seq}`, memberId: member.id, label: householdLabel.trim(), roleTag, recipientName: name, address: address.trim(),
          peopleCount, dailyConsumption: Math.max(1, Math.min(6, Math.round(peopleCount * 0.8 * 2) / 2)),
          estimatedStock: 0, stockUpdatedDay: draft.currentDay, stockSource: 'estimated', preferredSkuId: OMEGA_SKU_ID,
          selectedBundleId: roleTag === 'parents' ? 'senior_care' : peopleCount >= 3 ? 'family_all' : 'adult_light',
          bundleAppliedDay: draft.currentDay, deliveryPreference, replenishmentAuth: wantsReminder,
          lastFeedback: null, snoozeUntilDay: null, activeReminderPrompt: null,
        };
        const plan: RhythmPlan = {
          ...makePlan(household), tier: roleTag === 'parents' ? 'family_care' : 'reminder', quantityPerPeriod: 30,
        };
        const card: EggCard = {
          id: `CARD-SCAN-${seq}`, memberId: member.id, cardNumber: `${cardNumber.slice(0, 4)} ${cardNumber.slice(4)}`,
          title: 'OMEGA-3 营养礼遇年卡 · 日晷旗舰版', skuId: OMEGA_SKU_ID, eggsPerPeriod: 30, totalPeriods: 12, redeemedPeriods: 1,
          status: 'active', expiresAt: dateForDay(draft.currentDay + 365), renewalOfferSent: false,
          receivedGiftMeta: { origin, toName: name, ...(fromName === undefined ? {} : { fromName: fromName.trim() }),
            ...(blessing === undefined ? {} : { blessing: blessing.trim() }) },
          redemptionHistory: [],
        };
        draft.members.push(member);
        draft.households.push(household);
        draft.plans.push(plan);
        draft.cards.push(card);
        const order = addOrder(draft, household, OMEGA_SKU_ID, 30, 'egg_card', deliverySlot.trim(), { eggCardId: card.id });
        card.redemptionHistory = [{ period: 1, dateText: formatDay(draft.currentDay), householdLabel: household.label,
          orderId: order.id, status: 'pending_ship' }];
        draft.activeMemberId = member.id;
        draft.activeHouseholdId = household.id;
        recordEvent(draft, 'consumer', 'egg_card_scan_activated', '实体蛋卡扫码入会 · 已预约第 1 期',
          `${name}完成蛋卡激活并预约首盒 30 枚鲜蛋（送往${household.label}）`, member.id, household, card.id);
        return success({ member, household, plan, card, order }, '蛋卡已激活，第 1 盒鲜蛋预约成功！');
      });
    },
    redeemEggCardPeriod(cardId: string, householdId: string, deliverySlot: string): ActionResult<Order> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        const card = draft.cards.find((item) => item.id === cardId && item.memberId === draft.activeMemberId);
        if (!household || !card || !isCardActive(card, draft.currentDay) || card.redeemedPeriods >= card.totalPeriods) {
          return failure('请选择有效且仍有可兑期数的蛋卡与收货家庭。');
        }
        if (!deliverySlot.trim()) return failure('请选择本期鲜蛋的配送时间。');
        const order = addOrder(draft, household, card.skuId, card.eggsPerPeriod, 'egg_card', deliverySlot.trim(), { eggCardId: card.id });
        card.redeemedPeriods += 1;
        card.redemptionHistory.push({
          period: card.redeemedPeriods, dateText: formatDay(draft.currentDay), householdLabel: household.label,
          orderId: order.id, status: 'pending_ship',
        });
        if (card.redeemedPeriods === card.totalPeriods) card.status = 'completed';
        const title = `已预约第 ${card.redeemedPeriods} 期鲜蛋`;
        recordEvent(draft, 'consumer', 'card_redeemed', title, `${card.eggsPerPeriod} 枚鲜蛋将送往${household.label}。`,
          household.memberId, household, order.id);
        return success(order, `${title}，请留意冷链发货通知。`);
      });
    },
    activateEggCardByPeel(cardNumber: string, pin: string): ActionResult<EggCard> {
      return transact((draft) => {
        const normalizedNumber = normalizeCardNumber(cardNumber);
        const normalizedPin = pin.replace(/\s/g, '');
        const primary = normalizedNumber === normalizeCardNumber(ACTIVATION_CARD_NUMBER) && normalizedPin === ACTIVATION_CARD_PIN;
        const specPeel = normalizedNumber === '88095518' && normalizedPin === '649218';
        if (!primary && !specPeel) return failure('卡号或密码不正确，请核对卡背后重试。');
        const card = draft.cards.find((item) => item.id === ACTIVATABLE_CARD_ID);
        if (!card || card.status !== 'unactivated' || isRegisteredCardNumber(draft, normalizedNumber)) {
          return failure('这张蛋卡已绑定，无法再次激活。');
        }
        if (card.expiresAt < dateForDay(draft.currentDay)) return failure('这张蛋卡已过有效期。');
        card.status = 'active';
        card.memberId = draft.activeMemberId;
        if (specPeel) card.cardNumber = '8809 5518';
        recordEvent(draft, 'consumer', 'card_activated', '日晷蛋卡已激活', `${card.cardNumber} · ${card.totalPeriods} 期鲜蛋权益已到账。`,
          card.memberId, undefined, card.id);
        return success(card, '蛋卡已绑定，可以预约鲜蛋了。');
      });
    },
    transferEggCardGift(cardId: string, input: EggCardGiftInput): ActionResult<EggCard> {
      return transact((draft) => {
        const card = draft.cards.find((item) => item.id === cardId && item.memberId === draft.activeMemberId);
        if (!card || !isCardActive(card, draft.currentDay)) return failure('请选择当前可转赠的有效蛋卡。');
        const toName = input.toName.trim();
        const fromName = input.fromName.trim();
        const blessing = input.blessing.trim();
        if (!toName || !fromName || !blessing) return failure('请填写收礼人、赠礼人和一份祝福。');
        card.status = 'gifted';
        card.giftInfo = { toName, fromName, blessing, giftedAtText: timestamp(draft) };
        recordEvent(draft, 'consumer', 'card_gifted', '心意礼卡已转赠', `${fromName}送给${toName} · 待亲友领取`, card.memberId, undefined, card.id);
        return success(card, '心意礼卡已生成，等待亲友领取。');
      });
    },
    createQuickOrder(
      householdId: string, skuId: string, quantityEggs: number, source: QuickOrderSource = 'rhythm_reorder',
    ): ActionResult<Order> {
      return transact((draft) => {
        const household = ownedHousehold(draft, householdId);
        if (!household) return failure('请选择当前会员的收货家庭。');
        if (source !== 'rhythm_reorder' && source !== 'rhythm_plan') return failure('请选择单次补给或周期补给。');
        if (!findSpec(skuId, quantityEggs)) return failure('该商品没有这个规格，请重新选择。');
        const activePlan = planFor(draft, householdId);
        if (source === 'rhythm_plan' && activePlan?.status !== 'active') return failure('请先启用该家庭的周期补给计划。');
        const order = addOrder(draft, household, skuId, quantityEggs, source, DELIVERY_PREFERENCE_LABELS[household.deliveryPreference]);
        if (source === 'rhythm_plan' && activePlan?.scheduleMode === 'regular_confirm') {
          activePlan.nextConfirmDay = draft.currentDay + activePlan.cadenceDays;
        }
        recordEvent(draft, 'consumer', 'order_created', '已确认本次鲜蛋补给', `${order.quantityEggs} 枚鲜蛋 · ${order.deliverySlot}`,
          order.memberId, household, order.id);
        return success(order, '已确认本次补给，请留意冷链发货通知。');
      });
    },
    confirmOrderDelivered(orderId: string): ActionResult<Order> {
      return transact((draft) => receiveOrder(draft, orderId, 'consumer'));
    },
    redeemPointsForEggBox(input: RedeemPointsForEggBoxInput = {}): ActionResult<Order> {
      return transact((draft) => {
        if (!isRecord(input)) return failure('请选择有效的收货家庭、鲜蛋商品和规格。');
        const { householdId = draft.activeHouseholdId, skuId = OMEGA_SKU_ID, quantityEggs } = input;
        const household = typeof householdId === 'string' ? ownedHousehold(draft, householdId) : undefined;
        if (!household) return failure('请选择当前会员的收货家庭。');
        const sku = typeof skuId === 'string' ? findSku(skuId) : undefined;
        if (!sku) return failure('未找到该鲜蛋商品，请重新选择。');
        const spec = quantityEggs === undefined ? sku.specs[0] : sku.specs.find((item) => item.quantityEggs === quantityEggs);
        if (!spec) return failure('该商品没有这个规格，请重新选择。');
        const member = memberFor(draft, household.memberId)!;
        const gift = member.welcomeEggGift;
        if (getWelcomeEggBenefit(member)?.status !== 'redeemed' || !gift) return failure('当前会员没有可抵扣的入会鲜蛋礼。');
        if (gift.consumed) return failure('入会鲜蛋礼已用于抵扣。');
        const pointsSpent = Math.min(gift.pointsGranted, spec.price * EGG_BOX_POINTS_PER_YUAN);
        if (member.sunlightPoints < pointsSpent) return failure(`阳光值余额不足，抵扣需要 ${pointsSpent} 阳光值。`);
        const discountAmount = Math.min(spec.price, pointsSpent / EGG_BOX_POINTS_PER_YUAN);
        member.sunlightPoints -= pointsSpent;
        gift.consumed = true;
        const order = addOrder(draft, household, sku.id, spec.quantityEggs, 'welcome_egg_points',
          DELIVERY_PREFERENCE_LABELS[household.deliveryPreference], { pointsDiscount: { discountAmount, pointsSpent } });
        recordEvent(draft, 'consumer', 'order_created', '入会鲜蛋礼抵扣下单',
          `${order.quantityEggs} 枚鲜蛋 · 原价 ¥${spec.price} · ${pointsSpent} 阳光值抵 ¥${discountAmount} · 实付 ¥${order.amount}`,
          member.id, household, order.id);
        return success(order, `已抵扣 ¥${discountAmount}，请留意冷链发货通知。`);
      });
    },
    redeemBenefit(benefitId: string): ActionResult<Benefit> {
      return transact((draft) => {
        const member = memberFor(draft, draft.activeMemberId)!;
        const benefit = member.unlockedBenefits.find((item) => item.id === benefitId);
        if (!benefit || benefit.status !== 'available') return failure('这份礼遇当前不可领取。');
        const isWelcomeGift = benefitId === WELCOME_EGG_GIFT_BENEFIT.id;
        if (isWelcomeGift) {
          if (member.welcomeEggGift) return failure('入会鲜蛋礼已领取。');
          grantWelcomeEggGift(member, benefit);
        } else {
          benefit.status = 'redeemed';
        }
        recordEvent(draft, 'consumer', 'benefit_redeemed', '已领取会员礼遇', benefit.title, member.id, undefined, benefit.id);
        return success(benefit, isWelcomeGift ? `已领取${benefit.title}，${WELCOME_EGG_GIFT_POINTS} 阳光值已到账。` : `已领取${benefit.title}。`);
      });
    },
    createServiceTicket(orderId: string, issueType: IssueType, description: string): ActionResult<ServiceTicket> {
      return transact((draft) => openServiceTicket(draft, orderId, issueType, description, false));
    },
    createOverdueServiceEscalation(orderId: string, issueType: IssueType, description: string): ActionResult<ServiceTicket> {
      return transact((draft) => openServiceTicket(draft, orderId, issueType, description, true));
    },
    submitServiceRating(ticketId: string, rating: ServiceRatingScore, tags?: string[], comment?: string): ActionResult<ServiceTicket> {
      return transact((draft) => {
        const ticket = draft.serviceTickets.find((item) => item.id === ticketId && item.memberId === draft.activeMemberId);
        if (!ticket || ticket.status !== 'resolved') return failure('仅可评价当前会员已结案的售后工单。');
        if (ticket.rating !== undefined) return failure('这笔售后已经评价过了。');
        if (!checkRating(rating)) return failure('请选择 1–5 星的售后评分。');
        if (!optional(list(string))(tags) || !optional(string)(comment)) return failure('请提供有效的评价标签和留言。');
        ticket.rating = rating;
        if (tags !== undefined) ticket.ratingTags = [...tags];
        if (comment !== undefined) ticket.ratingComment = comment.trim();
        ticket.ratedAtText = timestamp(draft);
        recordEvent(draft, 'consumer', 'ticket_rated', '收到鲜蛋售后评价', `会员为本次售后评了 ${rating} 星。`,
          ticket.memberId, householdFor(draft, ticket.householdId), ticket.id);
        return success(ticket, '感谢您对这次售后服务的评价。');
      });
    },
    appendCustomerChatMessage(input: {
      sender: CustomerChatMessage['sender']; text: string; attachedOrderId?: string; quickAction?: CustomerChatMessage['quickAction'];
    }): ActionResult<CustomerChatMessage> {
      return transact((draft) => {
        if (!isRecord(input) || !checkChatSender(input.sender) || typeof input.text !== 'string' || !input.text.trim() ||
          !optional(string)(input.attachedOrderId) || !optional(checkChatQuickAction)(input.quickAction)) {
          return failure('请提供有效的客服消息。');
        }
        const { attachedOrderId, quickAction } = input;
        const memberId = draft.activeMemberId;
        if (attachedOrderId !== undefined && orderFor(draft, attachedOrderId)?.memberId !== memberId) {
          return failure('仅可发送当前会员的订单。');
        }
        const createdAtText = timestamp(draft);
        const message: CustomerChatMessage = {
          id: `CHAT-${draft.nextSequence++}`, memberId, sender: input.sender, text: input.text.trim(), createdAtText,
          ...(attachedOrderId === undefined ? {} : { attachedOrderId }), ...(quickAction === undefined ? {} : { quickAction }),
        };
        (draft.chatMessages ??= []).push(message);
        return success(message, '客服消息已保存。');
      });
    },
    clearCustomerChat(memberId: string = state.activeMemberId): ActionResult<void> {
      return transact((draft) => {
        if (!memberFor(draft, memberId)) return failure('未找到该会员的客服会话。');
        if (draft.chatMessages) draft.chatMessages = draft.chatMessages.filter((message) => message.memberId !== memberId);
        return success(undefined, '客服会话已清空。');
      });
    },
    submitCoCreationNote(input: CoCreationInput): ActionResult<CoCreationNote> {
      return transact((draft) => {
        const member = memberFor(draft, draft.activeMemberId)!;
        const household = ownedHousehold(draft, input.householdId ?? draft.activeHouseholdId);
        const content = input.content.trim();
        if (!household || !content || !checkTopic(input.topic) || !bool(input.interestNewProduct)) return failure('请选择主题并填写想告诉我们的事。');
        const note: CoCreationNote = {
          id: `NOTE-${refDate(draft.currentDay)}-${draft.nextSequence}`, memberId: member.id, memberName: member.name,
          householdLabel: household.label, topic: input.topic, content, interestNewProduct: input.interestNewProduct,
          status: 'submitted', createdAtText: timestamp(draft),
        };
        draft.coCreationNotes.unshift(note);
        recordEvent(draft, 'consumer', 'note_submitted', '收到家庭心声', content, member.id, household, note.id);
        return success(note, '已收到这份家庭心声，谢谢您告诉我们。');
      });
    },
    queryTraceBatch(batchCode: string) {
      const normalized = batchCode.trim().toUpperCase().replace(/\s/g, '');
      const batch = TRACE_BATCHES.find((item) => item.code === normalized);
      return batch ? structuredClone(batch) : null;
    },

    adminDispatchReminder(householdId: string): ActionResult<NonNullable<Household['activeReminderPrompt']>> {
      return transact((draft) => {
        const household = householdFor(draft, householdId);
        const decision = evaluateTouchDecision(draft, householdId);
        if (!household || !decision) return failure('未找到该家庭的触达决策。');
        const message = decision.reminderPreview;
        if (message === null) return failure(decision.reason);
        const member = memberFor(draft, household.memberId)!;
        const prompt = { id: `REM-${draft.nextSequence}`, message, sentAtText: timestamp(draft), dismissed: false };
        household.activeReminderPrompt = prompt;
        member.lastContactDay = draft.currentDay;
        recordEvent(draft, 'admin', 'reminder_dispatched', '来自圣迪乐的贴心提醒', message, member.id, household, prompt.id);
        return success(prompt, '已发送温和补货询问。');
      });
    },
    adminUpdateFrequencyCap(memberId: string, days: number): ActionResult<Member> {
      return transact((draft) => {
        const member = memberFor(draft, memberId);
        if (!member || !validCap(days)) return failure('请选择会员并填写 1–7 天的间隔。');
        member.frequencyCapDays = days;
        recordEvent(draft, 'admin', 'frequency_updated', '更新沟通间隔', `主动补货提醒至少间隔 ${days} 天。`, member.id);
        return success(member, '沟通间隔已更新。');
      });
    },
    adminShipOrder(orderId: string): ActionResult<Order> {
      return transact((draft) => {
        const order = orderFor(draft, orderId);
        if (!order || order.status !== 'pending_ship') return failure('只有待发货订单可以安排冷链发出。');
        order.status = 'shipping';
        updateCardOrderStatus(draft, order, 'shipping');
        recordEvent(draft, 'admin', 'order_shipped', '鲜蛋已冷链发出', `送往${order.householdLabel}的鲜蛋正在路上。`,
          order.memberId, householdFor(draft, order.householdId), order.id);
        return success(order, '已更新为冷链配送中。');
      });
    },
    adminMarkOrderDelivered(orderId: string): ActionResult<Order> {
      return transact((draft) => receiveOrder(draft, orderId, 'admin'));
    },
    adminResolveTicket(ticketId: string, action: ResolutionAction, summary: string): ActionResult<ServiceTicket> {
      return transact((draft) => {
        const ticket = draft.serviceTickets.find((item) => item.id === ticketId);
        if (!ticket || ticket.status !== 'open') return failure('未找到仍在处理的售后工单。');
        if (!checkResolution(action)) return failure('请选择售后处理方案。');
        const defaultSummaries: Record<ResolutionAction, string> = {
          instant_refund: '已极速赔付至原账户。', resend_box: '已安排冷链补发一盒鲜蛋。', coupon_care: '关怀礼券已发至会员账户。',
        };
        ticket.status = 'resolved';
        ticket.resolution = { action, summary: summary.trim() || defaultSummaries[action], resolvedBy: '圣迪乐客服专员 · 周悦',
          resolvedAtText: timestamp(draft) };
        if (action === 'coupon_care') {
          const member = memberFor(draft, ticket.memberId)!;
          unlockBenefit(member, { id: `service_care_${ticket.id}`, title: '鲜蛋关怀礼券', desc: ticket.resolution.summary, status: 'available' });
        }
        recordEvent(draft, 'admin', 'ticket_resolved', '鲜蛋售后已处理', ticket.resolution.summary, ticket.memberId,
          householdFor(draft, ticket.householdId), ticket.id);
        return success(ticket, ticket.resolution.summary);
      });
    },
    adminSendCardRenewalOffer(cardId: string): ActionResult<Benefit> {
      return transact((draft) => {
        const card = draft.cards.find((item) => item.id === cardId);
        if (!card || !isCardInRenewalWindow(card, draft.currentDay)) return failure('该蛋卡不在续卡窗口，或礼遇已发出。');
        const member = memberFor(draft, card.memberId)!;
        if (draft.serviceTickets.some((ticket) => ticket.memberId === member.id && ticket.status === 'open')) return failure('请先处理该会员的在办售后。');
        if (!member.marketingOptIn) return failure('会员尚未开启账号营销许可。');
        const benefit: Benefit = { id: `card_renewal_${card.id}`, title: RENEWAL_BENEFIT_TITLE,
          desc: '续约 OMEGA-3 日晷礼遇年卡时享专属 88 折。', status: 'available' };
        unlockBenefit(member, benefit);
        card.renewalOfferSent = true;
        recordEvent(draft, 'admin', 'renewal_offered', '年卡续约礼遇已到账', benefit.title, member.id, undefined, card.id);
        return success(benefit, '续卡礼遇已发送至会员账户。');
      });
    },
    adminAdoptCoCreationNote(noteId: string, reply: string): ActionResult<CoCreationNote> {
      return transact((draft) => {
        const note = draft.coCreationNotes.find((item) => item.id === noteId);
        if (!note || note.status !== 'submitted') return failure('未找到待处理的家庭心声。');
        const member = memberFor(draft, note.memberId)!;
        const source = draft.timeline.find((event) => event.kind === 'note_submitted' && event.entityId === note.id);
        const household = source?.householdId ? householdFor(draft, source.householdId) : undefined;
        note.status = 'adopted';
        note.adoptedReply = reply.trim() || '圣迪乐产品团队已采纳，感谢您为下一次早餐出了一份力。';
        note.pointsAwarded = 200;
        member.sunlightPoints += note.pointsAwarded;
        recordEvent(draft, 'admin', 'note_adopted', '家庭心声已采纳 · 赠 200 阳光值', note.adoptedReply, member.id, household, note.id);
        return success(note, '已采纳这条家庭心声并赠送 200 阳光值。');
      });
    },

    getCurrentMember: () => memberFor(state, state.activeMemberId)!,
    getWelcomeEggGiftStatus(): WelcomeEggGiftStatus {
      const member = memberFor(state, state.activeMemberId)!;
      return {
        claimed: getWelcomeEggBenefit(member)?.status === 'redeemed',
        pointsGranted: member.welcomeEggGift?.pointsGranted ?? 0,
        consumed: member.welcomeEggGift?.consumed ?? false,
      };
    },
    getCurrentHousehold: () => householdFor(state, state.activeHouseholdId)!,
    getMemberHouseholds: (memberId: string = state.activeMemberId) => state.households.filter((item) => item.memberId === memberId),
    getMemberOrders: (memberId: string = state.activeMemberId) => state.orders.filter((item) => item.memberId === memberId),
    getOrderAfterSalesEligibility(orderId: string): OrderAfterSalesEligibility | null {
      const order = orderFor(state, orderId);
      return order?.memberId === state.activeMemberId ? evaluateOrderAfterSales(order, state.currentDay) : null;
    },
    getMemberChatMessages: (memberId: string = state.activeMemberId): CustomerChatMessage[] =>
      state.chatMessages?.filter((message) => message.memberId === memberId) ?? [],
    getMemberCards: (memberId: string = state.activeMemberId) => state.cards.filter((item) => item.memberId === memberId && item.status !== 'unactivated'),
    getMemberTickets: (memberId: string = state.activeMemberId) => state.serviceTickets.filter((item) => item.memberId === memberId),
    getMemberNotes: (memberId: string = state.activeMemberId) => state.coCreationNotes.filter((item) => item.memberId === memberId),
    getMemberTimeline: (memberId: string = state.activeMemberId) => state.timeline.filter((item) => item.memberId === memberId),
    getRhythmPlan: (householdId: string = state.activeHouseholdId) => planFor(state, householdId) ?? null,
    getHouseholdProfile: (householdId: string = state.activeHouseholdId) => buildHouseholdProfile(state, householdId),
    getInventoryForecast: (householdId: string = state.activeHouseholdId) => {
      const household = householdFor(state, householdId);
      return household ? forecastInventory(household, state.currentDay) : null;
    },
    getTouchDecision: (householdId: string = state.activeHouseholdId) => evaluateTouchDecision(state, householdId),
    getReminderPreview: (householdId: string = state.activeHouseholdId) => evaluateTouchDecision(state, householdId)?.reminderPreview ?? null,
    listHouseholds: (filter: HouseholdFilter = 'all') => filterHouseholds(state, filter),
    getOverviewMetrics: () => buildOverviewMetrics(state),
    getActionQueue: () => buildActionQueue(state),
    getProductSkus: () => structuredClone(PRODUCT_SKUS),
    getNutritionBundles,
    getBundleCatalog: getNutritionBundles,
    getBundleRecommendations,
    recommendBundlesForHousehold(household?: Household | string, preferAudience?: BundleAudienceId): BundleRecommendation[] {
      return typeof household === 'object'
        ? recommendBundlesForHousehold(household, preferAudience)
        : getBundleRecommendations(household, preferAudience);
    },
    getEggCardProduct: () => structuredClone(EGG_CARD_PRODUCT),
    getTraceBatches: () => structuredClone(TRACE_BATCHES),
  };
}

export type DomainStore = ReturnType<typeof createDomainStore>;
export const domainStore = createDomainStore();
export const store = domainStore;

export const {
  getState, getServerSnapshot, subscribe, switchSide, switchPersona, advanceDays, resetDemoState,
  selectHousehold, addHousehold, updateHouseholdHabits, updateRhythmPlan, applyBundleToHousehold,
  stepRhythmPlan, togglePermission, submitReplenishmentFeedback, adjustHouseholdRemainingEggs, completeScanEggCardRedemption,
  redeemEggCardPeriod, activateEggCardByPeel, transferEggCardGift, createQuickOrder, confirmOrderDelivered, redeemPointsForEggBox, redeemBenefit,
  createServiceTicket, createOverdueServiceEscalation, submitServiceRating, appendCustomerChatMessage, clearCustomerChat,
  submitCoCreationNote, queryTraceBatch, adminDispatchReminder, adminUpdateFrequencyCap,
  adminShipOrder, adminMarkOrderDelivered, adminResolveTicket, adminSendCardRenewalOffer, adminAdoptCoCreationNote,
  getCurrentMember, getWelcomeEggGiftStatus, getCurrentHousehold, getMemberHouseholds, getMemberOrders, getMemberCards, getMemberTickets, getMemberNotes,
  getMemberTimeline, getRhythmPlan, getHouseholdProfile, getInventoryForecast, getTouchDecision, listHouseholds, getOverviewMetrics,
  getActionQueue, getProductSkus, getEggCardProduct, getTraceBatches, getReminderPreview,
  getNutritionBundles, getBundleCatalog, getBundleRecommendations, getOrderAfterSalesEligibility, getMemberChatMessages,
} = domainStore;

export { BUNDLE_LABELS, NUTRITION_BUNDLES, TOUR_STORAGE_KEY } from './seed';
export { recommendBundlesForHousehold } from './engine';
export type {
  ApplyBundleOptions, ApplyBundleResult, BundleAudienceId, BundleRecommendation, NutritionBundle, NutritionBundleItem,
  TourSideState, TourStepStatus,
} from './types';
