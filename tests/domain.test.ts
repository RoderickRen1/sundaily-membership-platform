import { deepStrictEqual, equal, match, ok, strictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACTIVATION_CARD_NUMBER, ACTIVATION_CARD_PIN, CHILDREN_SKU_ID, createDomainStore, createSeedState,
  DEFAULT_HOUSEHOLD_ID, DEFAULT_MEMBER_ID, EGG_CARD_PRODUCT, formatDay, GIFT_HOUSEHOLD_ID, GIFT_MEMBER_ID,
  HOME_ORDER_ID, LOWER_CHOLESTEROL_SKU_ID, MAIN_CARD_ID, NEW_HOUSEHOLD_ID, NEW_MEMBER_ID, OMEGA_SKU_ID,
  OPEN_TICKET_ID, PARENTS_HOUSEHOLD_ID, PRODUCT_SKUS, RENEWAL_CARD_ID, STORAGE_KEY,
  type ActionResult, type DomainStore, type StorageLike, type TouchDecision,
} from '../src/domain/index';

const service = () => createDomainStore(null);
function applied<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
function decision(store: DomainStore, householdId: string = DEFAULT_HOUSEHOLD_ID): TouchDecision {
  const value = store.getTouchDecision(householdId);
  ok(value);
  return value;
}
function assertRule(store: DomainStore, step: number, outcome: TouchDecision['outcome'], householdId?: string): void {
  const value = decision(store, householdId);
  equal(value.outcome, outcome);
  deepStrictEqual(value.ruleTrace.map((rule) => rule.step), [1, 2, 3, 4, 5, 6]);
  deepStrictEqual(value.ruleTrace.map((rule) => rule.status),
    Array.from({ length: 6 }, (_, index) => index + 1 < step ? 'pass' : index + 1 === step ? 'trigger' : 'skipped'));
  equal(value.canDispatchOutbound, step === 6 && outcome === 'execute');
}
function memoryStorage() {
  const entries = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => { entries.set(key, value); },
  };
  return storage;
}

test('seed, verified SKU options, dates and five trace nodes match the product contract', () => {
  const store = service();
  const state = store.getState();
  equal(state.members.length, 3);
  equal(state.households.length, 5);
  equal(state.cards.length, 3);
  equal(store.getMemberHouseholds().length, 2);
  equal(store.getCurrentMember().name, '林婉清');
  equal(store.getCurrentMember().joinedDays, 142);
  equal(store.getMemberCards()[0].redeemedPeriods, 4);
  equal(state.cards.find((card) => card.id === RENEWAL_CARD_ID)?.redeemedPeriods, 11);
  equal(store.getOverviewMetrics().openTickets, 1);
  equal(store.getActionQueue()[0].priority, 'P0');
  equal(formatDay(state.currentDay), '2026年12月11日');
  deepStrictEqual(PRODUCT_SKUS.map((sku) => sku.specs.map(({ quantityEggs, price }) => [quantityEggs, price])),
    [[[10, 39], [20, 69], [30, 99]], [[30, 118]], [[20, 66], [30, 92]]]);
  deepStrictEqual(EGG_CARD_PRODUCT.specs.map(({ totalPeriods, eggsPerPeriod, price }) => [totalPeriods, eggsPerPeriod, price]),
    [[12, 30, 1188], [6, 30, 628]]);
  match(PRODUCT_SKUS[0].highlights.join(' '), /326mg Omega-3.*226mg α-亚麻酸.*100mg DHA/);
  match(PRODUCT_SKUS[1].highlights.join(' '), /CN201310620108\.6/);
  match(PRODUCT_SKUS[2].highlights.join(' '), /339mg\/100g.*1338mg\/100g.*降低 60%/);
  equal(store.getTraceBatches().length, 3);
  const batch = store.queryTraceBatch(' sdl-zt261209-083 ');
  ok(batch);
  equal(batch.baseName, '绵阳梓潼基地');
  equal(batch.packedAt, '2026-12-09');
  deepStrictEqual(batch.nodes.map((node) => node.step), [1, 2, 3, 4, 5]);
  ok(batch.certificates.every((certificate) => certificate.issuedAt < batch.packedAt && certificate.expiresAt > batch.deliveredAt));
  equal(store.queryTraceBatch('missing'), null);
});

test('01 stock feedback recalibrates the window, records the event and releases after four days', () => {
  const store = service();
  assertRule(store, 6, 'execute');
  const before = store.getInventoryForecast();
  equal(before?.estimatedRemaining, 6);
  equal(before?.windowStartDay, 0);
  equal(before?.curve.length, 15);
  const household = applied(store.submitReplenishmentFeedback(DEFAULT_HOUSEHOLD_ID, 'has_stock'));
  equal(household.estimatedStock, 12);
  equal(household.stockSource, 'user_reported');
  equal(household.snoozeUntilDay, 4);
  equal(store.getInventoryForecast()?.windowStartDay, 4);
  equal(store.getHouseholdProfile()?.timeline[0].kind, 'feedback_received');
  equal(store.getState().unread.admin, 1);
  assertRule(store, 4, 'delay');
  equal(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID).ok, false);
  applied(store.advanceDays(3));
  equal(store.getInventoryForecast()?.estimatedRemaining, 6);
  assertRule(store, 4, 'delay');
  applied(store.advanceDays(1));
  equal(store.getInventoryForecast()?.estimatedRemaining, 4);
  assertRule(store, 6, 'execute');
  ok(store.getState().timeline.some((event) => event.kind === 'window_entered' && event.householdId === DEFAULT_HOUSEHOLD_ID));
});

test('02 reserving card period 5 travels through dispatch and delivery, restoring 30 eggs once', () => {
  const store = service();
  const order = applied(store.redeemEggCardPeriod(MAIN_CARD_ID, DEFAULT_HOUSEHOLD_ID, '明日冷链直发'));
  equal(order.status, 'pending_ship');
  equal(order.amount, 0);
  equal(order.source, 'egg_card');
  equal(store.getMemberCards()[0].redeemedPeriods, 5);
  equal(store.getMemberCards()[0].redemptionHistory[4].orderId, order.id);
  equal(store.getHouseholdProfile()?.hasPendingOrder, true);
  equal(store.getActionQueue()[1].priority, 'P1');
  equal(store.getOverviewMetrics().pendingOrders, 1);
  assertRule(store, 3, 'delay');
  equal(store.adminMarkOrderDelivered(order.id).ok, false);
  applied(store.switchSide('admin'));
  equal(store.getState().unread.admin, 0);
  applied(store.adminShipOrder(order.id));
  equal(store.getMemberCards()[0].redemptionHistory[4].status, 'shipping');
  applied(store.advanceDays(2));
  const before = store.getInventoryForecast()?.estimatedRemaining;
  equal(before, 2);
  equal(applied(store.adminMarkOrderDelivered(order.id)).status, 'delivered');
  equal(store.getInventoryForecast()?.estimatedRemaining, Number(before) + 30);
  equal(store.getMemberCards()[0].redemptionHistory[4].status, 'delivered');
  equal(store.getHouseholdProfile()?.hasPendingOrder, false);
  assertRule(store, 6, 'delay');
  equal(store.getState().unread.consumer, 2);
  equal(store.confirmOrderDelivered(order.id).ok, false);
  equal(store.getInventoryForecast()?.estimatedRemaining, 32);
  applied(store.switchSide('consumer'));
  equal(store.getState().unread.consumer, 0);
});

test('03 urgent after-sales takes priority and resolution returns a consumer result', () => {
  const store = service();
  const ticket = applied(store.createServiceTicket(HOME_ORDER_ID, 'broken_1_2', '收到破损 2 枚'));
  equal(ticket.priority, 'urgent');
  equal(store.getActionQueue()[0].id, ticket.id);
  equal(store.getHouseholdProfile()?.hasOpenTicket, true);
  assertRule(store, 1, 'execute');
  equal(decision(store).kind, 'service');
  equal(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID).ok, false);
  equal(store.createServiceTicket(HOME_ORDER_ID, 'freshness', '重复反馈').ok, false);
  const resolution = applied(store.adminResolveTicket(ticket.id, 'instant_refund', '已极速赔付 ¥12.00 至原账户'));
  equal(resolution.status, 'resolved');
  match(resolution.resolution?.summary ?? '', /¥12\.00/);
  equal(store.getMemberTickets()[0].status, 'resolved');
  equal(store.getState().unread.consumer, 1);
  equal(store.getHouseholdProfile()?.hasOpenTicket, false);
  assertRule(store, 6, 'execute');
});

test('04 admin sends a prompt, account frequency cap applies across homes, C can then reorder', () => {
  const store = service();
  applied(store.submitReplenishmentFeedback(PARENTS_HOUSEHOLD_ID, 'needed'));
  applied(store.switchSide('admin'));
  const prompt = applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID));
  match(prompt.message, /约剩 6 枚/);
  equal(store.getCurrentHousehold().activeReminderPrompt?.id, prompt.id);
  equal(store.getCurrentMember().lastContactDay, 0);
  equal(store.getState().unread.consumer, 1);
  assertRule(store, 5, 'delay');
  assertRule(store, 5, 'delay', PARENTS_HOUSEHOLD_ID);
  applied(store.advanceDays(1));
  applied(store.adminUpdateFrequencyCap(DEFAULT_MEMBER_ID, 1));
  assertRule(store, 6, 'execute', PARENTS_HOUSEHOLD_ID);
  applied(store.switchSide('consumer'));
  applied(store.submitReplenishmentFeedback(DEFAULT_HOUSEHOLD_ID, 'needed'));
  equal(store.getCurrentHousehold().activeReminderPrompt?.dismissed, true);
  const order = applied(store.createQuickOrder(DEFAULT_HOUSEHOLD_ID, OMEGA_SKU_ID, 30, 'rhythm_reorder'));
  equal(order.amount, 99);
  equal(store.getCurrentMember().ltv90Days, 570);
  assertRule(store, 3, 'delay');
  applied(store.adminShipOrder(order.id));
  applied(store.confirmOrderDelivered(order.id));
  equal(store.getCurrentMember().verifiedPurchases, 7);
});

test('05 adding parents unlocks family care and only changes their own habits and inventory', () => {
  const store = service();
  equal(store.selectHousehold(NEW_HOUSEHOLD_ID).ok, false);
  applied(store.switchPersona(NEW_MEMBER_ID));
  equal(store.getCurrentHousehold().id, NEW_HOUSEHOLD_ID);
  const previous = store.getOverviewMetrics();
  const parents = applied(store.addHousehold({
    label: '爸妈的家', roleTag: 'parents', recipientName: '陈女士', address: '成都市锦江区',
    estimatedStock: 8, replenishmentAuth: true, deliveryPreference: 'weekend_morning',
  }));
  equal(store.getCurrentHousehold().id, parents.id);
  equal(parents.preferredSkuId, LOWER_CHOLESTEROL_SKU_ID);
  equal(store.getMemberHouseholds().length, 2);
  equal(store.getRhythmPlan()?.tier, 'family_care');
  equal(store.getRhythmPlan()?.quantityPerPeriod, 20);
  equal(store.getOverviewMetrics().activeHouseholds, previous.activeHouseholds + 1);
  equal(store.getOverviewMetrics().multiHomeHouseholds, previous.multiHomeHouseholds + 1);
  equal(store.getCurrentMember().unlockedBenefits.find((benefit) => benefit.id === 'family_care_gift')?.status, 'available');
  equal(applied(store.redeemBenefit('family_care_gift')).status, 'redeemed');
  equal(store.redeemBenefit('family_care_gift').ok, false);
  applied(store.advanceDays(2));
  applied(store.updateHouseholdHabits(parents.id, { peopleCount: 3, dailyConsumption: 2, deliveryPreference: 'weekday_evening' }));
  equal(store.getCurrentHousehold().estimatedStock, 5);
  equal(store.getInventoryForecast()?.curve[1].remaining, 3);
  equal(store.getInventoryForecast(NEW_HOUSEHOLD_ID)?.estimatedRemaining, null);
  assertRule(store, 2, 'silent', parents.id);
  applied(store.togglePermission('marketing', true));
  assertRule(store, 6, 'execute', parents.id);
  assertRule(store, 2, 'silent', NEW_HOUSEHOLD_ID);
});

test('06 peel activation, gift, and 11/12 renewal all produce visible and idempotent outcomes', () => {
  const store = service();
  const initialCount = store.getOverviewMetrics().activeCards;
  equal(store.activateEggCardByPeel(ACTIVATION_CARD_NUMBER, 'incorrect').ok, false);
  const activated = applied(store.activateEggCardByPeel('SDL-8809-3210', ACTIVATION_CARD_PIN));
  equal(activated.totalPeriods, 6);
  equal(activated.memberId, DEFAULT_MEMBER_ID);
  equal(store.getOverviewMetrics().activeCards, initialCount + 1);
  equal(store.activateEggCardByPeel('8809 5518', '6492 18').ok, false);
  const gifted = applied(store.transferEggCardGift(activated.id, { toName: '爸妈', fromName: '婉清', blessing: '愿天天有好早餐。' }));
  equal(gifted.status, 'gifted');
  equal(gifted.giftInfo?.toName, '爸妈');
  equal(store.getOverviewMetrics().activeCards, initialCount);
  equal(store.redeemEggCardPeriod(activated.id, DEFAULT_HOUSEHOLD_ID, '明日冷链直发').ok, false);
  equal(store.getOverviewMetrics().renewalWindowCards, 1);
  equal(store.adminSendCardRenewalOffer(RENEWAL_CARD_ID).ok, false);
  applied(store.adminResolveTicket(OPEN_TICKET_ID, 'resend_box', '已安排补发鲜蛋'));
  const coupon = applied(store.adminSendCardRenewalOffer(RENEWAL_CARD_ID));
  match(coupon.title, /88 折/);
  equal(store.getOverviewMetrics().renewalWindowCards, 0);
  applied(store.switchPersona(GIFT_MEMBER_ID));
  equal(applied(store.redeemBenefit(coupon.id)).status, 'redeemed');
  equal(store.adminSendCardRenewalOffer(RENEWAL_CARD_ID).ok, false);
  const fresh = service();
  equal(applied(fresh.activateEggCardByPeel('8809 5518', '6492 18')).cardNumber, '8809 5518');
});

test('07 business adoption adds 200 points only to the submitting member, once', () => {
  const store = service();
  const original = store.getCurrentMember().sunlightPoints;
  const note = applied(store.submitCoCreationNote({
    householdId: PARENTS_HOUSEHOLD_ID, content: '希望周末配送细分到 9–11 点。', topic: 'delivery', interestNewProduct: false,
  }));
  equal(note.status, 'submitted');
  equal(store.getState().coCreationNotes[0].householdLabel, '爸妈的家');
  applied(store.switchSide('admin'));
  applied(store.switchPersona(NEW_MEMBER_ID));
  const adopted = applied(store.adminAdoptCoCreationNote(note.id, '我们将评估细化周末配送窗口。'));
  equal(adopted.pointsAwarded, 200);
  equal(adopted.status, 'adopted');
  equal(store.getState().unread.consumer, 1);
  equal(store.getCurrentMember().sunlightPoints, 100);
  applied(store.switchPersona(DEFAULT_MEMBER_ID));
  equal(store.getCurrentMember().sunlightPoints, original + 200);
  equal(store.getMemberNotes()[0].adoptedReply, adopted.adoptedReply);
  equal(store.adminAdoptCoCreationNote(note.id, '重复采纳').ok, false);
  equal(store.getCurrentMember().sunlightPoints, original + 200);
});

test('stacked guard conditions use service, consent, transit, plan, frequency then demand', () => {
  const store = service();
  applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID));
  const order = applied(store.createQuickOrder(DEFAULT_HOUSEHOLD_ID, OMEGA_SKU_ID, 20));
  const ticket = applied(store.createServiceTicket(HOME_ORDER_ID, 'broken_3_plus', '收到三枚破损'));
  applied(store.togglePermission('marketing', false));
  applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'pause'));
  assertRule(store, 1, 'execute');
  applied(store.adminResolveTicket(ticket.id, 'coupon_care', '已发关怀礼券'));
  ok(store.getCurrentMember().unlockedBenefits.some((benefit) => benefit.id === `service_care_${ticket.id}`));
  assertRule(store, 2, 'silent');
  applied(store.togglePermission('marketing', true));
  assertRule(store, 3, 'delay');
  applied(store.adminShipOrder(order.id));
  applied(store.adminMarkOrderDelivered(order.id));
  assertRule(store, 4, 'silent');
  applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'resume'));
  assertRule(store, 5, 'delay');
  applied(store.advanceDays(3));
  assertRule(store, 6, 'delay');
});

test('opening a service ticket for one household leaves the other household independent', () => {
  const store = service();
  assertRule(store, 1, 'execute', GIFT_HOUSEHOLD_ID);
  assertRule(store, 6, 'execute', DEFAULT_HOUSEHOLD_ID);
  applied(store.submitReplenishmentFeedback(PARENTS_HOUSEHOLD_ID, 'needed'));
  applied(store.createServiceTicket(HOME_ORDER_ID, 'freshness', '想确认鲜度'));
  assertRule(store, 1, 'execute');
  assertRule(store, 6, 'execute', PARENTS_HOUSEHOLD_ID);
});

test('pause and privacy controls remove the prompt immediately without blocking user orders', () => {
  const store = service();
  applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID));
  equal(store.getCurrentHousehold().activeReminderPrompt?.dismissed, false);
  applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'pause'));
  equal(store.getCurrentHousehold().activeReminderPrompt?.dismissed, true);
  assertRule(store, 4, 'silent');
  equal(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID).ok, false);
  applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'resume'));
  applied(store.advanceDays(3));
  applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID));
  applied(store.submitReplenishmentFeedback(DEFAULT_HOUSEHOLD_ID, 'snooze'));
  equal(store.getCurrentHousehold().replenishmentAuth, false);
  equal(store.getCurrentHousehold().activeReminderPrompt?.dismissed, true);
  assertRule(store, 2, 'silent');
  applied(store.advanceDays(7));
  assertRule(store, 2, 'silent');
  applied(store.togglePermission('household', true, DEFAULT_HOUSEHOLD_ID));
  assertRule(store, 6, 'execute');
  applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID));
  applied(store.togglePermission('marketing', false));
  equal(store.getCurrentHousehold().activeReminderPrompt?.dismissed, true);
  equal(applied(store.createQuickOrder(DEFAULT_HOUSEHOLD_ID, OMEGA_SKU_ID, 10)).amount, 39);
});

test('cycle deferral, skipping, cancellation and external purchase never create an automatic order', () => {
  const store = service();
  const before = store.getState().orders.length;
  applied(store.updateRhythmPlan(DEFAULT_HOUSEHOLD_ID, { tier: 'flex_plan', cadenceDays: 7, scheduleMode: 'regular_confirm' }));
  equal(store.getRhythmPlan()?.nextConfirmDay, 7);
  equal(applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'defer_3d')).nextConfirmDay, 10);
  equal(applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'skip')).nextConfirmDay, 17);
  assertRule(store, 4, 'delay');
  applied(store.advanceDays(17));
  equal(store.getState().orders.length, before);
  const confirmed = applied(store.createQuickOrder(DEFAULT_HOUSEHOLD_ID, OMEGA_SKU_ID, 30, 'rhythm_plan'));
  equal(confirmed.source, 'rhythm_plan');
  equal(store.getRhythmPlan()?.nextConfirmDay, 24);
  applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'cancel'));
  equal(store.getRhythmPlan()?.status, 'cancelled');
  equal(store.createQuickOrder(DEFAULT_HOUSEHOLD_ID, OMEGA_SKU_ID, 30, 'rhythm_plan').ok, false);
  equal(store.createQuickOrder(DEFAULT_HOUSEHOLD_ID, CHILDREN_SKU_ID, 20, 'rhythm_reorder').ok, false);
  const fresh = service();
  const reported = applied(fresh.submitReplenishmentFeedback(DEFAULT_HOUSEHOLD_ID, {
    type: 'bought_elsewhere', remainingEggs: 16, note: '在超市补了鲜蛋。',
  }));
  equal(reported.estimatedStock, 16);
  equal(reported.snoozeUntilDay, 5);
  equal(reported.lastFeedback?.note, '在超市补了鲜蛋。');
  assertRule(fresh, 4, 'delay');
});

test('subscription snapshots are stable and read counters clear only on the selected side', () => {
  const store = service();
  const original = store.getState();
  strictEqual(store.getState(), original);
  let calls = 0;
  const unsubscribe = store.subscribe(() => { calls += 1; equal(Object.isFrozen(store.getState()), true); });
  equal(store.adminUpdateFrequencyCap(DEFAULT_MEMBER_ID, 8).ok, false);
  equal(calls, 0);
  applied(store.submitReplenishmentFeedback(DEFAULT_HOUSEHOLD_ID, 'needed'));
  equal(calls, 1);
  equal(original.households[0].lastFeedback, null);
  applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID));
  deepStrictEqual(store.getState().unread, { consumer: 1, admin: 1 });
  applied(store.switchSide('admin'));
  deepStrictEqual(store.getState().unread, { consumer: 1, admin: 0 });
  unsubscribe();
  applied(store.switchSide('consumer'));
  equal(calls, 3);
  deepStrictEqual(store.getState().unread, { consumer: 0, admin: 0 });
});

test('storage round-trip restores both sides, delivery updates, points and clock; reset survives reload', () => {
  const storage = memoryStorage();
  const store = createDomainStore(storage);
  const order = applied(store.redeemEggCardPeriod(MAIN_CARD_ID, PARENTS_HOUSEHOLD_ID, '明日冷链直发'));
  const note = applied(store.submitCoCreationNote({ content: '想要规格更灵活。', topic: 'new_product', interestNewProduct: true }));
  const card = applied(store.activateEggCardByPeel(ACTIVATION_CARD_NUMBER, ACTIVATION_CARD_PIN));
  applied(store.transferEggCardGift(card.id, { toName: '爸妈', fromName: '婉清', blessing: '天天好早餐。' }));
  applied(store.adminAdoptCoCreationNote(note.id, '已转给产品团队。'));
  applied(store.advanceDays(4));
  applied(store.switchSide('admin'));
  applied(store.adminShipOrder(order.id));
  applied(store.adminMarkOrderDelivered(order.id));
  equal(store.getState().currentDay, 4);
  deepStrictEqual(createDomainStore(storage).getState(), store.getState());
  const restored = createDomainStore(storage);
  applied(restored.resetDemoState());
  deepStrictEqual(restored.getState(), createSeedState());
  deepStrictEqual(createDomainStore(storage).getState(), createSeedState());
});

test('invalid JSON, obsolete versions, malformed state and blocked storage fall back cleanly', () => {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, '{');
  deepStrictEqual(createDomainStore(storage).getState(), createSeedState());
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 0, state: createSeedState() }));
  deepStrictEqual(createDomainStore(storage).getState(), createSeedState());
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: { ...createSeedState(), households: [{ ...createSeedState().households[0], dailyConsumption: 0 }] } }));
  deepStrictEqual(createDomainStore(storage).getState(), createSeedState());
  const blocked = createDomainStore({
    getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceededError'); },
  });
  applied(blocked.advanceDays(7));
  equal(blocked.getState().currentDay, 7);
  equal(blocked.getInventoryForecast()?.estimatedRemaining, 0);
  equal(blocked.advanceDays(-1).ok, false);
  applied(blocked.resetDemoState());
  equal(blocked.getState().currentDay, 0);
});
