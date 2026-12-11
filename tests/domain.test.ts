import { deepStrictEqual, equal, match, ok, strictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import {
  BUNDLE_LABELS, NUTRITION_BUNDLES, recommendBundlesForHousehold, TOUR_STORAGE_KEY, type BundleAudienceId,
} from '../src/domain/index';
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

test('16 all nutrition bundles match official SKU packs, prices, facts, and seed preferences', () => {
  const store = service();
  equal(TOUR_STORAGE_KEY, 'sundaily-membership-platform:tour:v2');
  deepStrictEqual(store.getNutritionBundles(), NUTRITION_BUNDLES);
  const catalog = store.getBundleCatalog();
  deepStrictEqual(catalog, NUTRITION_BUNDLES);
  catalog[0].items[0].quantityEggs = 10;
  equal(store.getBundleCatalog()[0].items[0].quantityEggs, 20);
  deepStrictEqual(NUTRITION_BUNDLES.map((bundle) => [
    bundle.id, bundle.totalEggs, bundle.referencePrice, bundle.primarySkuId, bundle.primaryQuantityEggs,
    bundle.recommendedCadenceDays, bundle.recommendedTier, bundle.supportsParentsQuickSetup === true,
  ]), [
    ['family_all', 40, 135, OMEGA_SKU_ID, 30, 14, 'flex_plan', false],
    ['kids_growth', 30, 118, CHILDREN_SKU_ID, 30, 14, 'flex_plan', false],
    ['adult_light', 20, 69, OMEGA_SKU_ID, 20, 14, 'reorder', false],
    ['senior_care', 20, 66, LOWER_CHOLESTEROL_SKU_ID, 20, 14, 'family_care', true],
  ]);
  for (const bundle of NUTRITION_BUNDLES) {
    equal(bundle.name, BUNDLE_LABELS[bundle.id]);
    let sum = 0;
    for (const item of bundle.items) {
      const spec = PRODUCT_SKUS.find((sku) => sku.id === item.skuId)?.specs.find((pack) => pack.quantityEggs === item.quantityEggs);
      ok(spec);
      ok(item.roleLabel);
      sum += spec.price;
    }
    equal(bundle.referencePrice, sum);
    equal(bundle.totalEggs, bundle.items.reduce((eggs, item) => eggs + item.quantityEggs, 0));
    const facts = bundle.officialFacts.join(' ');
    match(facts, /NSF 可生食认证.*NSF 无抗生素认证/);
    equal(/降血脂|预防心血管|提升智商|免疫力|治疗三高|降低 60%/.test(facts + bundle.scenarioCopy), false);
  }
  const [family, kids, adult, senior] = NUTRITION_BUNDLES.map((bundle) => bundle.officialFacts.join(' '));
  match(family, /326mg Omega-3.*226mg α-亚麻酸.*100mg DHA.*339mg\/100g/);
  match(kids, /2 倍 Omega-3.*DHA.*谷物喂养.*CN201310620108\.6/);
  match(adult, /326mg Omega-3.*>40N.*15 天.*水煮蛋、煎鸡蛋、荷包蛋/);
  match(senior, /6:2:2.*339mg\/100g.*12\.8g\/100g.*硒与维生素 E/);
  deepStrictEqual(store.listHouseholds().map(({ selectedBundleId, bundleAppliedDay }) => [selectedBundleId, bundleAppliedDay]),
    [['family_all', -14], ['senior_care', -10], [undefined, undefined], ['senior_care', -20], ['kids_growth', -12]]);
  equal(store.getOverviewMetrics().bundleAdoptedHouseholds, 4);
  deepStrictEqual(store.getOverviewMetrics().bundleDistribution, { family_all: 1, kids_growth: 1, adult_light: 0, senior_care: 2 });
});

test('17 recommendations are bounded and deterministic, with explicit filters overriding natural rank', () => {
  const store = service();
  const expected = [
    [DEFAULT_HOUSEHOLD_ID, 'family_all', 88], [PARENTS_HOUSEHOLD_ID, 'senior_care', 100],
    [NEW_HOUSEHOLD_ID, 'adult_light', 84], ['HH-ZHOU-RELATIVE', 'kids_growth', 100],
  ] as const;
  for (const [householdId, first, score] of expected) {
    const profile = store.getHouseholdProfile(householdId);
    ok(profile);
    const recommendations = store.getBundleRecommendations(householdId);
    deepStrictEqual(recommendations, recommendBundlesForHousehold(profile.household));
    deepStrictEqual(recommendations, store.recommendBundlesForHousehold(profile.household));
    equal(recommendations.length, 4);
    equal(recommendations[0].bundle.id, first);
    equal(recommendations[0].score, score);
    deepStrictEqual(recommendations.map((item) => item.isPrimaryMatch), [true, false, false, false]);
    ok(recommendations.every((item) => item.score >= 0 && item.score <= 100 && item.matchReason.length > 0));
  }
  const parents = store.getBundleRecommendations(PARENTS_HOUSEHOLD_ID, 'adult_light');
  deepStrictEqual(parents.map(({ bundle, score }) => [bundle.id, score]),
    [['adult_light', 85], ['senior_care', 100], ['family_all', 60], ['kids_growth', 50]]);
  equal(parents[0].isPrimaryMatch, true);
  deepStrictEqual(store.recommendBundlesForHousehold(PARENTS_HOUSEHOLD_ID, 'adult_light'), parents);
  const capped = store.getBundleRecommendations(DEFAULT_HOUSEHOLD_ID, 'kids_growth');
  deepStrictEqual(capped.map(({ bundle, score }) => [bundle.id, score]),
    [['kids_growth', 100], ['family_all', 88], ['adult_light', 50], ['senior_care', 50]]);
  const household = store.getCurrentHousehold();
  const tied = recommendBundlesForHousehold({ ...household, roleTag: 'relative', peopleCount: 1, selectedBundleId: undefined });
  deepStrictEqual(tied.map((item) => item.bundle.id), NUTRITION_BUNDLES.map((bundle) => bundle.id));
  deepStrictEqual(tied.map((item) => item.score), [50, 50, 50, 50]);
  deepStrictEqual(store.getBundleRecommendations(), store.getBundleRecommendations(DEFAULT_HOUSEHOLD_ID));
  deepStrictEqual(store.getBundleRecommendations('missing'), []);
});

test('18 applying family_all counts a household once and two orders reach fulfillment in one update', () => {
  const store = service();
  applied(store.switchPersona(NEW_MEMBER_ID));
  const initial = store.getOverviewMetrics();
  const previousUnread = store.getState().unread.admin;
  const originalLtv = store.getCurrentMember().ltv90Days;
  const configured = applied(store.applyBundleToHousehold(NEW_HOUSEHOLD_ID, 'family_all'));
  equal(configured.household.selectedBundleId, 'family_all');
  equal(configured.household.bundleAppliedDay, store.getState().currentDay);
  equal(configured.household.preferredSkuId, OMEGA_SKU_ID);
  deepStrictEqual(configured.orders, []);
  equal(configured.plan.status, 'active');
  equal(configured.plan.tier, 'flex_plan');
  equal(configured.plan.skuId, OMEGA_SKU_ID);
  equal(configured.plan.quantityPerPeriod, 30);
  equal(configured.plan.cadenceDays, 14);
  equal(store.getOverviewMetrics().bundleAdoptedHouseholds, initial.bundleAdoptedHouseholds + 1);
  equal(store.getOverviewMetrics().bundleDistribution.family_all, initial.bundleDistribution.family_all + 1);
  equal(store.getState().timeline[0].kind, 'bundle_applied');
  equal(store.getState().unread.admin, previousUnread + 1);
  equal(store.getOverviewMetrics().pendingOrders, initial.pendingOrders);
  equal(store.getCurrentMember().ltv90Days, originalLtv);

  const queueSizes: number[] = [];
  const unsubscribe = store.subscribe(() => { queueSizes.push(store.getOverviewMetrics().pendingOrders); });
  const { orders } = applied(store.applyBundleToHousehold(NEW_HOUSEHOLD_ID, 'family_all', { createOrder: true }));
  unsubscribe();
  deepStrictEqual(queueSizes, [initial.pendingOrders + 2]);
  equal(store.getOverviewMetrics().bundleAdoptedHouseholds, initial.bundleAdoptedHouseholds + 1);
  equal(store.getCurrentMember().ltv90Days, originalLtv + 135);
  equal(store.getState().unread.admin, previousUnread + 2);
  equal(store.getState().timeline[0].kind, 'bundle_applied');
  match(store.getState().timeline[0].detail, /营养蛋全家福.*2 笔/);
  equal(new Set(orders.map((order) => order.id)).size, 2);
  deepStrictEqual(orders.map((order) => [order.skuId, order.quantityEggs, order.amount]),
    [[OMEGA_SKU_ID, 20, 69], [LOWER_CHOLESTEROL_SKU_ID, 20, 66]]);
  for (const order of orders) {
    equal(order.bundleId, 'family_all');
    equal(order.source, 'rhythm_reorder');
    equal(order.householdId, NEW_HOUSEHOLD_ID);
    equal(order.deliverySlot, '每次预约时确认');
    ok(store.getActionQueue().some((item) => item.priority === 'P1' && item.order.id === order.id));
    equal(applied(store.adminShipOrder(order.id)).status, 'shipping');
    equal(applied(store.adminMarkOrderDelivered(order.id)).status, 'delivered');
    equal(store.adminMarkOrderDelivered(order.id).ok, false);
  }
  equal(store.getInventoryForecast()?.estimatedRemaining, 40);
  equal(store.getState().unread.consumer, 4);
  equal(store.getOverviewMetrics().pendingOrders, initial.pendingOrders);
});

test('19 V1 storage restores without bundle fields and retains V2 tags, orders, and events on reload', () => {
  const storage = memoryStorage();
  const legacyStore = createDomainStore(storage);
  applied(legacyStore.advanceDays(3));
  const legacy = structuredClone(legacyStore.getState());
  for (const household of legacy.households) {
    delete household.selectedBundleId;
    delete household.bundleAppliedDay;
  }
  for (const order of legacy.orders) delete order.bundleId;
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: legacy }));

  const restored = createDomainStore(storage);
  deepStrictEqual(restored.getState(), legacy);
  equal(restored.getOverviewMetrics().bundleAdoptedHouseholds, 0);
  deepStrictEqual(restored.getOverviewMetrics().bundleDistribution, { family_all: 0, kids_growth: 0, adult_light: 0, senior_care: 0 });
  equal(restored.getHouseholdProfile()?.bundleLabel, null);
  applied(restored.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'adult_light', { createOrder: true }));
  const reloaded = createDomainStore(storage);
  deepStrictEqual(reloaded.getState(), restored.getState());
  equal(reloaded.getCurrentHousehold().bundleAppliedDay, 3);
  equal(reloaded.getHouseholdProfile()?.bundleLabel, BUNDLE_LABELS.adult_light);
  equal(reloaded.getMemberOrders()[0].bundleId, 'adult_light');
  equal(reloaded.getState().timeline[0].kind, 'bundle_applied');
  equal(JSON.parse(storage.getItem(STORAGE_KEY)!).version, 1);

  for (const fields of [{ selectedBundleId: 'invalid' }, { bundleAppliedDay: '3' }]) {
    const invalid = structuredClone(reloaded.getState());
    Object.assign(invalid.households[0], fields);
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: invalid }));
    deepStrictEqual(createDomainStore(storage).getState(), createSeedState());
  }
  const invalidOrder = structuredClone(reloaded.getState());
  Object.assign(invalidOrder.orders[0], { bundleId: 'invalid' });
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: invalidOrder }));
  deepStrictEqual(createDomainStore(storage).getState(), createSeedState());
});

test('parents quick setup reuses an existing household or creates and selects one with family care unlocked', () => {
  const store = service();
  const existingParent = store.getMemberHouseholds().find((household) => household.roleTag === 'parents');
  ok(existingParent);
  applied(store.applyBundleToHousehold(existingParent.id, 'senior_care'));
  applied(store.selectHousehold(existingParent.id));
  equal(store.getMemberHouseholds().length, 2);
  equal(store.getCurrentHousehold().id, existingParent.id);
  equal(store.getHouseholdProfile()?.bundleLabel, BUNDLE_LABELS.senior_care);
  equal(store.getHouseholdProfile(DEFAULT_HOUSEHOLD_ID)?.bundleLabel, BUNDLE_LABELS.family_all);

  applied(store.switchPersona(NEW_MEMBER_ID));
  equal(store.getMemberHouseholds().filter((household) => household.roleTag === 'parents').length, 0);
  const parents = applied(store.addHousehold({
    roleTag: 'parents', label: '爸妈的家', preferredSkuId: LOWER_CHOLESTEROL_SKU_ID,
    recipientName: '陈女士', address: '成都市锦江区',
  }));
  const result = applied(store.applyBundleToHousehold(parents.id, 'senior_care', { enablePlan: true, createOrder: false }));
  equal(store.getCurrentHousehold().id, parents.id);
  equal(result.plan.tier, 'family_care');
  equal(result.plan.quantityPerPeriod, 20);
  equal(result.plan.skuId, LOWER_CHOLESTEROL_SKU_ID);
  equal(store.getCurrentMember().unlockedBenefits.find((item) => item.id === 'family_care_gift')?.status, 'available');
  deepStrictEqual(store.getMemberHouseholds().map(({ selectedBundleId }) => selectedBundleId), [undefined, 'senior_care']);
  equal(store.getHouseholdProfile(NEW_HOUSEHOLD_ID)?.bundleLabel, null);
  equal(store.getHouseholdProfile(parents.id)?.bundleLabel, BUNDLE_LABELS.senior_care);
  const event = store.getHouseholdProfile()?.timeline[0];
  equal(event?.kind, 'bundle_applied');
  equal(event?.entityId, 'senior_care');
  match(event?.detail ?? '', /爸妈的家.*营养蛋青老年版/);
  ok(store.listHouseholds().some((item) => item.id === parents.id && item.selectedBundleId === 'senior_care'));
});

test('reminder preview and dispatched message share the selected bundle and respect guardrails', () => {
  const store = service();
  const before = store.getOverviewMetrics();
  const configured = applied(store.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'kids_growth', { enablePlan: false }));
  equal(configured.plan.skuId, OMEGA_SKU_ID);
  equal(configured.household.preferredSkuId, CHILDREN_SKU_ID);
  equal(store.getOverviewMetrics().bundleAdoptedHouseholds, before.bundleAdoptedHouseholds);
  equal(store.getOverviewMetrics().bundleDistribution.family_all, before.bundleDistribution.family_all - 1);
  equal(store.getOverviewMetrics().bundleDistribution.kids_growth, before.bundleDistribution.kids_growth + 1);
  const preview = store.getReminderPreview();
  ok(preview);
  match(preview, /约剩 6 枚.*营养蛋儿童版/);
  equal(store.getTouchDecision()?.reminderPreview, preview);
  equal(store.getHouseholdProfile()?.decision.reminderPreview, preview);
  equal(applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID)).message, preview);
  equal(store.getCurrentHousehold().activeReminderPrompt?.message, preview);
  equal(store.getState().timeline[0].detail, preview);
  equal(store.getReminderPreview(), null);
  equal(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID).ok, false);

  applied(store.switchPersona(NEW_MEMBER_ID));
  applied(store.togglePermission('marketing', true));
  applied(store.togglePermission('household', true));
  applied(store.submitReplenishmentFeedback(NEW_HOUSEHOLD_ID, 'needed'));
  equal(store.getReminderPreview(), '家里的鸡蛋，还够吃吗？您可以按今天的安排确认补给。');
});

test('a rejected split leaves snapshot and persistence intact and can be retried', () => {
  const storage = memoryStorage();
  const store = createDomainStore(storage);
  applied(store.switchPersona(NEW_MEMBER_ID));
  const before = store.getState();
  const serialized = storage.getItem(STORAGE_KEY);
  let updates = 0;
  store.subscribe(() => { updates += 1; });
  equal(store.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'family_all', { createOrder: true }).ok, false);
  equal(store.applyBundleToHousehold(NEW_HOUSEHOLD_ID, 'unknown' as BundleAudienceId).ok, false);
  const secondItem = NUTRITION_BUNDLES[0].items[1];
  const quantity = secondItem.quantityEggs;
  try {
    secondItem.quantityEggs = 10;
    equal(store.applyBundleToHousehold(NEW_HOUSEHOLD_ID, 'family_all', { createOrder: true }).ok, false);
  } finally {
    secondItem.quantityEggs = quantity;
  }
  strictEqual(store.getState(), before);
  equal(storage.getItem(STORAGE_KEY), serialized);
  equal(updates, 0);
  equal(applied(store.applyBundleToHousehold(NEW_HOUSEHOLD_ID, 'family_all', { createOrder: true })).orders.length, 2);
  equal(updates, 1);
  deepStrictEqual(createDomainStore(storage).getState(), store.getState());
});

test('applying updates an active plan without changing its tier, and reactivates a paused plan', () => {
  const store = service();
  applied(store.updateRhythmPlan(DEFAULT_HOUSEHOLD_ID, { cadenceDays: 7, scheduleMode: 'regular_confirm' }));
  const active = applied(store.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'kids_growth')).plan;
  equal(active.tier, 'reorder');
  equal(active.skuId, CHILDREN_SKU_ID);
  equal(active.quantityPerPeriod, 30);
  equal(active.cadenceDays, 14);
  equal(active.nextConfirmDay, 14);
  applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'defer_3d'));
  equal(applied(store.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'kids_growth')).plan.nextConfirmDay, 17);
  applied(store.stepRhythmPlan(DEFAULT_HOUSEHOLD_ID, 'pause'));
  const resumed = applied(store.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'kids_growth')).plan;
  equal(resumed.tier, 'flex_plan');
  equal(resumed.status, 'active');
  equal(resumed.nextConfirmDay, 14);
});

test('applying on a legacy household without a plan creates one only if enabled', () => {
  const storage = memoryStorage();
  const legacy = createSeedState();
  legacy.plans = legacy.plans.filter((plan) => plan.householdId !== DEFAULT_HOUSEHOLD_ID);
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: legacy }));
  const store = createDomainStore(storage);
  equal(store.getRhythmPlan(), null);
  applied(store.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'adult_light', { enablePlan: false }));
  equal(store.getRhythmPlan(), null);
  const { plan } = applied(store.applyBundleToHousehold(DEFAULT_HOUSEHOLD_ID, 'adult_light'));
  equal(plan.tier, 'reorder');
  equal(plan.status, 'active');
  equal(plan.quantityPerPeriod, 20);
  deepStrictEqual(store.getRhythmPlan(), plan);
});

import {
  evaluateOrderAfterSales, getOrderChannelType, OVERDUE_OFFLINE_ORDER_ID, OVERDUE_ONLINE_ORDER_ID, PENDING_RATING_TICKET_ID,
  SCAN_DEMO_CARD_NUMBER, SCAN_DEMO_CARD_PIN, SERVICE_RATING_TAGS, type ScanRedeemInput, type ServiceRatingScore,
} from '../src/domain/index';

const scanInput: ScanRedeemInput = {
  cardNumber: ' sdl-8809-6820 ', pin: SCAN_DEMO_CARD_PIN, origin: 'gift', fromName: ' 林婉清 ', blessing: ' 每天都有热乎的早餐。 ',
  recipientName: ' 苏晴 ', householdLabel: ' 我的家 ', roleTag: 'self', address: ' 成都高新区 · 悠方寓所 ', peopleCount: 3,
  deliveryPreference: 'confirm_each_time', deliverySlot: ' 明日冷链直发 ',
};

test('25 · after-sales policies distinguish channel, delivery and deadline boundaries', () => {
  const store = service();
  const state = store.getState();
  deepStrictEqual(store.getOrderAfterSalesEligibility(HOME_ORDER_ID), {
    orderId: HOME_ORDER_ID, channelType: 'online', eligibleForSelfService: true, expired: false, deadlineDay: 7,
    deadlineText: '2026.12.18 23:59', statusBadgeText: '签收 48h 内 · 支持极速破损理赔',
  });
  for (const [orderId, channelType, deadlineText] of [
    [OVERDUE_ONLINE_ORDER_ID, 'online', '2026.09.17 23:59'], [OVERDUE_OFFLINE_ORDER_ID, 'offline_store', '2026.09.11 23:59'],
  ]) {
    const order = store.getMemberOrders().find((item) => item.id === orderId);
    ok(order && order.createdDay <= -90);
    const eligibility = store.getOrderAfterSalesEligibility(orderId);
    ok(eligibility);
    equal(eligibility.channelType, channelType);
    equal(eligibility.expired, true);
    equal(eligibility.eligibleForSelfService, false);
    equal(eligibility.deadlineText, deadlineText);
    equal(eligibility.statusBadgeText, '已超过售后期');
    const result = store.createServiceTicket(orderId, 'freshness', '超过自助时效');
    if (result.ok) throw new Error('Expected overdue self-service to fail');
    equal(result.error, '该订单自助售后申请时效已过，请联系在线客服处理。');
    strictEqual(store.getState(), state);
  }
  const offline = store.getMemberOrders().find((order) => order.id === OVERDUE_OFFLINE_ORDER_ID)!;
  const home = store.getMemberOrders().find((order) => order.id === HOME_ORDER_ID)!;
  equal(getOrderChannelType({ ...offline, channelType: undefined }), 'offline_store');
  equal(getOrderChannelType({ ...offline, channelType: 'online' }), 'online');
  const withCustomWindow = { ...home, deliveredDay: undefined, afterSalesWindowDays: 3 };
  equal(evaluateOrderAfterSales(withCustomWindow, 3).statusBadgeText, '自助售后期内');
  equal(evaluateOrderAfterSales(withCustomWindow, 3).eligibleForSelfService, true);
  equal(evaluateOrderAfterSales(withCustomWindow, 4).expired, true);
  deepStrictEqual(evaluateOrderAfterSales({ ...home, status: 'shipping' }, 0), {
    orderId: HOME_ORDER_ID, channelType: 'online', eligibleForSelfService: false, expired: false, deadlineDay: null,
    deadlineText: null, statusBadgeText: '配送中',
  });
  equal(applied(store.createServiceTicket(HOME_ORDER_ID, 'freshness', '')).sourceChannel, 'self_service');
});

test('26 · offline overdue escalation is P0, pauses reminders and clears the rule after resolution', () => {
  const store = service();
  applied(store.adminDispatchReminder(DEFAULT_HOUSEHOLD_ID));
  const before = store.getState();
  const ticket = applied(store.createOverdueServiceEscalation(OVERDUE_OFFLINE_ORDER_ID, 'other', ' 请协助处理 '));
  equal(ticket.sourceChannel, 'overdue_escalation');
  equal(ticket.escalatedFromCs, true);
  equal(ticket.priority, 'urgent');
  equal(ticket.description, '请协助处理');
  equal(store.getActionQueue()[0].id, ticket.id);
  equal(store.getActionQueue()[0].priority, 'P0');
  assertRule(store, 1, 'execute');
  equal(store.getCurrentHousehold().activeReminderPrompt?.dismissed, true);
  equal(store.getState().timeline[0].title, '超期订单转人工售后');
  equal(store.getState().unread.admin, before.unread.admin + 1);
  equal(store.getOverviewMetrics().overdueEscalatedTickets, 1);
  const escalated = store.getState();
  equal(store.createOverdueServiceEscalation(OVERDUE_OFFLINE_ORDER_ID, 'other', '').ok, false);
  equal(store.createOverdueServiceEscalation('SDL2612100720', 'other', '').ok, false);
  strictEqual(store.getState(), escalated);
  applied(store.adminResolveTicket(ticket.id, 'coupon_care', ''));
  equal(decision(store).ruleTrace[0].status, 'pass');
  equal(store.getActionQueue().some((item) => item.id === ticket.id), false);
  equal(store.getOverviewMetrics().overdueEscalatedTickets, 1);
  const inWindow = applied(store.createOverdueServiceEscalation(HOME_ORDER_ID, 'other', ''));
  equal(inWindow.sourceChannel, 'online_cs');
  equal(inWindow.priority, 'urgent');
});

test('27 · members can rate their resolved ticket once and update the admin metrics', () => {
  const store = service();
  const before = store.getOverviewMetrics();
  equal(before.avgServiceRating, null);
  const previous = store.getState();
  equal(store.getMemberTickets().find((ticket) => ticket.id === PENDING_RATING_TICKET_ID)?.orderId, 'SDL2611240110');
  equal(store.submitServiceRating(PENDING_RATING_TICKET_ID, 4.5 as ServiceRatingScore).ok, false);
  equal(store.submitServiceRating(OPEN_TICKET_ID, 5).ok, false);
  strictEqual(store.getState(), previous);
  const tags = [...SERVICE_RATING_TAGS.slice(0, 2)];
  const ticket = applied(store.submitServiceRating(PENDING_RATING_TICKET_ID, 5, tags, ' 谢谢客服 '));
  equal(ticket.rating, 5);
  deepStrictEqual(ticket.ratingTags, tags);
  tags.pop();
  equal(ticket.ratingTags?.length, 2);
  equal(ticket.ratingComment, '谢谢客服');
  ok(ticket.ratedAtText);
  const rated = store.getState();
  equal(store.submitServiceRating(ticket.id, 4).ok, false);
  strictEqual(store.getState(), rated);
  equal(store.getOverviewMetrics().pendingRatingTickets, before.pendingRatingTickets - 1);
  equal(store.getOverviewMetrics().ratedTicketsCount, 1);
  equal(store.getOverviewMetrics().avgServiceRating, 5);
  equal(rated.timeline[0].kind, 'ticket_rated');
  equal(rated.unread.admin, previous.unread.admin + 1);
  const second = applied(store.createOverdueServiceEscalation(OVERDUE_ONLINE_ORDER_ID, 'freshness', ''));
  applied(store.adminResolveTicket(second.id, 'instant_refund', ''));
  applied(store.submitServiceRating(second.id, 3));
  const third = applied(store.createServiceTicket(HOME_ORDER_ID, 'freshness', ''));
  applied(store.adminResolveTicket(third.id, 'instant_refund', ''));
  applied(store.submitServiceRating(third.id, 5));
  equal(store.getOverviewMetrics().avgServiceRating, 4.3);
});

test('28 · calibrating stock updates the forecast, profile and event atomically', () => {
  const store = service();
  const before = store.getState();
  for (const amount of [-1, 61, NaN, Infinity]) equal(store.adjustHouseholdRemainingEggs(DEFAULT_HOUSEHOLD_ID, amount).ok, false);
  equal(store.adjustHouseholdRemainingEggs(GIFT_HOUSEHOLD_ID, 2).ok, false);
  strictEqual(store.getState(), before);
  const household = applied(store.adjustHouseholdRemainingEggs(DEFAULT_HOUSEHOLD_ID, 2, '早餐吃了 2 枚'));
  equal(household.estimatedStock, 2);
  equal(household.stockUpdatedDay, store.getState().currentDay);
  equal(household.stockSource, 'user_reported');
  equal(store.getInventoryForecast()?.daysUntilEmpty, 1);
  equal(store.getInventoryForecast()?.inWindow, true);
  equal(store.getHouseholdProfile()?.forecast.estimatedRemaining, 2);
  equal(store.getState().timeline[0].kind, 'stock_calibrated');
  match(store.getState().timeline[0].detail, /早餐吃了 2 枚/);
  equal(store.getState().unread.admin, before.unread.admin + 1);
  equal(applied(store.adjustHouseholdRemainingEggs(DEFAULT_HOUSEHOLD_ID, 3.3)).estimatedStock, 3.5);
});

test('29 · chats persist by member, and legacy snapshots restore without new keys', () => {
  const storage = memoryStorage();
  const legacy = createSeedState();
  legacy.orders = legacy.orders.filter(({ id }) => id !== OVERDUE_ONLINE_ORDER_ID && id !== OVERDUE_OFFLINE_ORDER_ID);
  legacy.serviceTickets = legacy.serviceTickets.filter(({ id }) => id !== PENDING_RATING_TICKET_ID);
  legacy.currentDay = 2;
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: legacy }));
  const store = createDomainStore(storage);
  deepStrictEqual(store.getState(), legacy);
  equal('chatMessages' in store.getState(), false);
  deepStrictEqual(store.getMemberChatMessages(), []);
  const message = applied(store.appendCustomerChatMessage({ sender: 'user', text: '你好，请查收订单', attachedOrderId: HOME_ORDER_ID }));
  const reply = applied(store.appendCustomerChatMessage({ sender: 'assistant', text: '已收到订单', quickAction: 'view_aftersales' }));
  applied(store.switchPersona(GIFT_MEMBER_ID));
  deepStrictEqual(store.getMemberChatMessages(), []);
  const before = store.getState();
  const beforeStorage = storage.getItem(STORAGE_KEY);
  equal(store.appendCustomerChatMessage({ sender: 'user', text: '别人的订单', attachedOrderId: HOME_ORDER_ID }).ok, false);
  equal(store.appendCustomerChatMessage({ sender: 'user', text: ' ' }).ok, false);
  strictEqual(store.getState(), before);
  equal(storage.getItem(STORAGE_KEY), beforeStorage);
  const giftMessage = applied(store.appendCustomerChatMessage({ sender: 'user', text: '查询我的蛋卡' }));
  const restored = createDomainStore(storage);
  deepStrictEqual(restored.getMemberChatMessages(), [giftMessage]);
  deepStrictEqual(restored.getMemberChatMessages(DEFAULT_MEMBER_ID), [message, reply]);
  applied(restored.clearCustomerChat());
  deepStrictEqual(createDomainStore(storage).getMemberChatMessages(), []);
  deepStrictEqual(createDomainStore(storage).getMemberChatMessages(DEFAULT_MEMBER_ID), [message, reply]);
  const corrupt = { ...restored.getState(), chatMessages: [{ ...message, memberId: GIFT_MEMBER_ID }] };
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: corrupt }));
  deepStrictEqual(createDomainStore(storage).getState(), createSeedState());
});

test('30 · gift scan creates one member, household, plan, card and protected zero-value first order', () => {
  const storage = memoryStorage();
  const store = createDomainStore(storage);
  const before = store.getState();
  const metrics = store.getOverviewMetrics();
  for (const invalid of [{ pin: '12ab' }, { cardNumber: 'SDL-INVALID' }, { peopleCount: 12.5 }, { peopleCount: 0 },
    { householdLabel: ' ' }, { address: ' ' }, { recipientName: ' ' }, { deliverySlot: ' ' }]) {
    equal(store.completeScanEggCardRedemption({ ...scanInput, ...invalid }).ok, false);
  }
  strictEqual(store.getState(), before);
  equal(storage.getItem(STORAGE_KEY), null);
  let publishes = 0;
  const unsubscribe = store.subscribe(() => { publishes += 1; });
  const { member, household, plan, card, order } = applied(store.completeScanEggCardRedemption(scanInput));
  equal(publishes, 1);
  equal(store.getState().activeMemberId, member.id);
  equal(store.getState().activeHouseholdId, household.id);
  equal(store.getState().members.length, 4);
  equal(store.getState().plans.length, before.plans.length + 1);
  equal(store.getState().orders.length, before.orders.length + 1);
  deepStrictEqual(member.channelsMerged, ['offline_qr', 'miniprogram']);
  equal(member.sunlightPoints, 300);
  equal(member.lifecycleStage, 'first_buy');
  equal(member.unlockedBenefits.find((benefit) => benefit.title === '入会鲜蛋礼')?.status, 'redeemed');
  equal(household.peopleCount, 3);
  equal(household.dailyConsumption, 2.5);
  equal(household.selectedBundleId, 'family_all');
  equal(plan.householdId, household.id);
  equal(plan.tier, 'reminder');
  equal(plan.scheduleMode, 'on_demand');
  equal(card.cardNumber, SCAN_DEMO_CARD_NUMBER);
  equal(card.redeemedPeriods, 1);
  equal(card.totalPeriods, 12);
  deepStrictEqual(card.receivedGiftMeta, { origin: 'gift', fromName: '林婉清', toName: '苏晴', blessing: '每天都有热乎的早餐。' });
  equal(order.status, 'pending_ship');
  equal(order.deliverySlot, '明日冷链直发');
  equal(order.amount, 0);
  equal(order.quantityEggs, 30);
  equal(order.eggCardId, card.id);
  equal(store.getOverviewMetrics().activeHouseholds, metrics.activeHouseholds + 1);
  equal(store.getOverviewMetrics().activeCards, metrics.activeCards + 1);
  equal(store.getOverviewMetrics().pendingOrders, metrics.pendingOrders + 1);
  equal(store.getState().unread.admin, before.unread.admin + 1);
  equal(store.getState().timeline[0].kind, 'egg_card_scan_activated');
  assertRule(store, 3, 'delay', household.id);
  equal(store.adminDispatchReminder(household.id).ok, false);
  ok(store.getActionQueue().some((item) => item.priority === 'P1' && item.id === order.id));
  const committed = store.getState();
  const persisted = storage.getItem(STORAGE_KEY);
  const retry = store.completeScanEggCardRedemption({ ...scanInput, cardNumber: '88096820' });
  if (retry.ok) throw new Error('Expected a duplicate card to fail');
  equal(retry.error, '该实体蛋卡已完成首盒兑换，请直接进入会员主页查看进度。');
  equal(store.completeScanEggCardRedemption({ ...scanInput, cardNumber: '88094176' }).ok, false);
  strictEqual(store.getState(), committed);
  equal(storage.getItem(STORAGE_KEY), persisted);
  equal(publishes, 1);
  deepStrictEqual(createDomainStore(storage).getState(), committed);
  unsubscribe();
});

test('31 · self-purchased scan card ships, replenishes by 30 on receipt and round-trips storage', () => {
  const storage = memoryStorage();
  const store = createDomainStore(storage);
  const { fromName: _fromName, blessing: _blessing, ...input } = scanInput;
  const { member, household, plan, card, order } = applied(store.completeScanEggCardRedemption({
    ...input, cardNumber: '8809 6821', origin: 'self', roleTag: 'parents', peopleCount: 12, enableGentleReminder: false,
  }));
  equal(member.marketingOptIn, false);
  equal(member.unlockedBenefits.find((benefit) => benefit.title === '家庭关爱专属礼')?.status, 'available');
  equal(household.replenishmentAuth, false);
  equal(household.dailyConsumption, 6);
  equal(household.selectedBundleId, 'senior_care');
  equal(plan.tier, 'family_care');
  equal(plan.quantityPerPeriod, 30);
  equal(household.estimatedStock, 0);
  equal(store.adminMarkOrderDelivered(order.id).ok, false);
  applied(store.adminShipOrder(order.id));
  equal(store.getMemberCards()[0].redemptionHistory[0].status, 'shipping');
  equal(store.getInventoryForecast()?.estimatedRemaining, 0);
  applied(store.adminMarkOrderDelivered(order.id));
  equal(store.getCurrentHousehold().estimatedStock, 30);
  equal(store.getCurrentHousehold().stockSource, 'delivery_verified');
  equal(store.getMemberCards()[0].redemptionHistory[0].status, 'delivered');
  equal(store.getOrderAfterSalesEligibility(order.id)?.eligibleForSelfService, true);
  const committed = store.getState();
  equal(store.adminMarkOrderDelivered(order.id).ok, false);
  strictEqual(store.getState(), committed);
  const restored = createDomainStore(storage);
  deepStrictEqual(restored.getState(), committed);
  equal(restored.getCurrentMember().id, member.id);
  equal(restored.getCurrentMember().verifiedPurchases, 0);
  equal(restored.getMemberCards()[0].id, card.id);
  deepStrictEqual(restored.getMemberCards()[0].receivedGiftMeta, { origin: 'self', toName: '苏晴' });
});

test('scan automatically claims Su Qing’s 300-point gift and leaves it ready to spend', () => {
  const store = service();
  applied(store.completeScanEggCardRedemption(scanInput));
  deepStrictEqual(store.getWelcomeEggGiftStatus(), { claimed: true, pointsGranted: 300, consumed: false });
  const claimed = store.getState();
  equal(store.redeemBenefit('welcome_eggs').ok, false);
  equal(store.completeScanEggCardRedemption(scanInput).ok, false);
  strictEqual(store.getState(), claimed);
  equal(store.getCurrentMember().sunlightPoints, 300);
});

test('default gift redemption is a paid order shared with C5, operations and fulfillment', () => {
  const storage = memoryStorage();
  const store = createDomainStore(storage);
  const { member, household } = applied(store.completeScanEggCardRedemption(scanInput));
  const pending = store.getOverviewMetrics().pendingOrders;
  const unread = store.getState().unread.admin;
  const order = applied(store.redeemPointsForEggBox());
  equal(order.householdId, household.id);
  equal(order.source, 'welcome_egg_points');
  deepStrictEqual([order.skuId, order.quantityEggs, order.originalAmount, order.discountAmount, order.pointsSpent, order.amount],
    [OMEGA_SKU_ID, 10, 39, 30, 300, 9]);
  equal(order.status, 'pending_ship');
  equal(order.eggCardId, undefined);
  equal(store.getCurrentMember().sunlightPoints, 0);
  equal(store.getCurrentMember().firstOrderValue, 9);
  equal(store.getCurrentMember().ltv90Days, 9);
  deepStrictEqual(store.getWelcomeEggGiftStatus(), { claimed: true, pointsGranted: 300, consumed: true });
  equal(store.getMemberOrders()[0].id, order.id);
  equal(store.getOverviewMetrics().pendingOrders, pending + 1);
  equal(store.getState().unread.admin, unread + 1);
  const event = store.getMemberTimeline()[0];
  deepStrictEqual([event.kind, event.side, event.memberId, event.entityId], ['order_created', 'consumer', member.id, order.id]);
  match(event.detail, /300 阳光值抵 ¥30 · 实付 ¥9/);
  applied(store.switchSide('admin'));
  equal(store.getState().orders[0].id, order.id);
  ok(store.getActionQueue().some((item) => item.kind === 'fulfillment' && item.id === order.id));
  applied(store.adminShipOrder(order.id));
  equal(store.getState().unread.consumer, 1);
  applied(store.switchSide('consumer'));
  equal(applied(store.confirmOrderDelivered(order.id)).status, 'delivered');
  equal(store.getCurrentHousehold().estimatedStock, 10);
  equal(store.getCurrentMember().verifiedPurchases, 1);

  const reloaded = createDomainStore(storage);
  const beforeRetry = reloaded.getState();
  const retry = reloaded.redeemPointsForEggBox();
  if (retry.ok) throw new Error('Expected a spent gift to fail after reload');
  match(retry.error, /已用于抵扣/);
  strictEqual(reloaded.getState(), beforeRetry);
  deepStrictEqual(reloaded.getMemberOrders()[0], { ...order, status: 'delivered', deliveredDay: beforeRetry.currentDay });
});

test('insufficient points do not publish, save, spend the gift or create an order', () => {
  const storage = memoryStorage();
  const store = createDomainStore(storage);
  applied(store.completeScanEggCardRedemption(scanInput));
  const saved = structuredClone(store.getState());
  saved.members.find((member) => member.id === saved.activeMemberId)!.sunlightPoints = 299;
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: saved }));

  const restored = createDomainStore(storage);
  const before = restored.getState();
  const persisted = storage.getItem(STORAGE_KEY);
  let publishes = 0;
  const unsubscribe = restored.subscribe(() => { publishes += 1; });
  const result = restored.redeemPointsForEggBox();
  if (result.ok) throw new Error('Expected an insufficient balance to fail');
  match(result.error, /阳光值余额不足/);
  strictEqual(restored.getState(), before);
  equal(storage.getItem(STORAGE_KEY), persisted);
  equal(publishes, 0);
  unsubscribe();
});

test('manual claim credits 300 points once and accepts only matching catalog specs and owned households', () => {
  const store = service();
  applied(store.switchPersona(NEW_MEMBER_ID));
  deepStrictEqual(store.getWelcomeEggGiftStatus(), { claimed: false, pointsGranted: 0, consumed: false });
  equal(store.redeemPointsForEggBox().ok, false);
  equal(applied(store.redeemBenefit('welcome_eggs')).status, 'redeemed');
  equal(store.getCurrentMember().sunlightPoints, 400);
  const before = store.getState();
  for (const [input, error] of [
    [{ skuId: 'unknown' }, /未找到该鲜蛋商品/],
    [{ skuId: CHILDREN_SKU_ID, quantityEggs: 10 }, /没有这个规格/],
    [{ householdId: DEFAULT_HOUSEHOLD_ID }, /当前会员的收货家庭/],
  ] as const) {
    const result = store.redeemPointsForEggBox(input);
    if (result.ok) throw new Error('Expected the invalid order to fail');
    match(result.error, error);
  }
  equal(store.redeemBenefit('welcome_eggs').ok, false);
  strictEqual(store.getState(), before);
  const order = applied(store.redeemPointsForEggBox({ householdId: NEW_HOUSEHOLD_ID, skuId: LOWER_CHOLESTEROL_SKU_ID }));
  deepStrictEqual([order.skuId, order.quantityEggs, order.originalAmount, order.discountAmount, order.amount],
    [LOWER_CHOLESTEROL_SKU_ID, 20, 66, 30, 36]);
  equal(store.getCurrentMember().sunlightPoints, 100);
});

test('explicit OMEGA-3 sizes use catalog prices and cap the discount at the order amount', () => {
  for (const [quantityEggs, originalAmount, amount] of [[20, 69, 39], [30, 99, 69]] as const) {
    const store = service();
    applied(store.completeScanEggCardRedemption(scanInput));
    const order = applied(store.redeemPointsForEggBox({ skuId: OMEGA_SKU_ID, quantityEggs }));
    deepStrictEqual([order.quantityEggs, order.originalAmount, order.discountAmount, order.amount], [quantityEggs, originalAmount, 30, amount]);
  }

  const storage = memoryStorage();
  const store = createDomainStore(storage);
  applied(store.completeScanEggCardRedemption(scanInput));
  const saved = structuredClone(store.getState());
  const member = saved.members.find((item) => item.id === saved.activeMemberId)!;
  member.sunlightPoints = 500;
  member.welcomeEggGift = { pointsGranted: 500, consumed: false };
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: saved }));
  const restored = createDomainStore(storage);
  const order = applied(restored.redeemPointsForEggBox());
  deepStrictEqual([order.originalAmount, order.discountAmount, order.pointsSpent, order.amount], [39, 39, 390, 0]);
  equal(restored.getCurrentMember().sunlightPoints, 110);
});

test('legacy scan and manual claim records restore eligibility without crediting a scan twice', () => {
  const storage = memoryStorage();
  const store = createDomainStore(storage);
  applied(store.switchPersona(NEW_MEMBER_ID));
  applied(store.redeemBenefit('welcome_eggs'));
  const { member } = applied(store.completeScanEggCardRedemption(scanInput));
  const legacy = structuredClone(store.getState());
  const oldScan = legacy.members.find((item) => item.id === member.id)!;
  delete oldScan.welcomeEggGift;
  oldScan.unlockedBenefits.find((benefit) => benefit.id === 'welcome_eggs')!.status = 'available';
  const oldManual = legacy.members.find((item) => item.id === NEW_MEMBER_ID)!;
  delete oldManual.welcomeEggGift;
  oldManual.sunlightPoints = 100;
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: legacy }));

  const restored = createDomainStore(storage);
  equal(restored.getCurrentMember().sunlightPoints, 300);
  deepStrictEqual(restored.getWelcomeEggGiftStatus(), { claimed: true, pointsGranted: 300, consumed: false });
  equal(restored.redeemBenefit('welcome_eggs').ok, false);
  applied(restored.switchPersona(NEW_MEMBER_ID));
  equal(restored.getCurrentMember().sunlightPoints, 400);
  deepStrictEqual(restored.getWelcomeEggGiftStatus(), { claimed: true, pointsGranted: 300, consumed: false });
  equal(createDomainStore(storage).getCurrentMember().sunlightPoints, 400);
  applied(restored.switchPersona(DEFAULT_MEMBER_ID));
  deepStrictEqual(restored.getWelcomeEggGiftStatus(), { claimed: true, pointsGranted: 0, consumed: false });
  equal(restored.getCurrentMember().sunlightPoints, 1280);
  equal(restored.redeemPointsForEggBox().ok, false);
});
