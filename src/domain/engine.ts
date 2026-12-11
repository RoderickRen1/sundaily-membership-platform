import {
  AFTER_SALES_SELF_SERVICE_DAYS, BUNDLE_LABELS, CHILDREN_SKU_ID, dateForDay, formatShortDay,
  LOWER_CHOLESTEROL_SKU_ID, NUTRITION_BUNDLES, ORDER_STATUS_LABELS,
} from './seed';
import type {
  ActionQueueItem, BundleAudienceId, BundleRecommendation, DomainState, EggCard, Household, HouseholdFilter, HouseholdProfile,
  InventoryForecast, Member, Order, OrderAfterSalesEligibility, OrderChannelType, OverviewMetrics, RhythmPlan, ServiceTicket, TouchDecision,
} from './types';

const WINDOW_LEAD_DAYS = 3;
const CURVE_DAYS = 14;

export function recommendBundlesForHousehold(household: Household, preferAudience?: BundleAudienceId): BundleRecommendation[] {
  const isParents = household.roleTag === 'parents';
  const hasThreeOrMore = household.peopleCount >= 3 && !isParents;
  const recommendations = NUTRITION_BUNDLES.map((bundle) => {
    const isSelected = household.selectedBundleId === bundle.id;
    let score = 50 + (isSelected ? 6 : 0);
    let matchReason = isSelected ? `这是「${household.label}」目前选择的套餐。` : `适合${bundle.audienceTag}。`;
    switch (bundle.id) {
      case 'family_all':
        if (isParents) {
          score += 10;
          matchReason = `「${household.label}」想为长辈和家人搭配不同口味时，可选两盒混搭。`;
        }
        if (hasThreeOrMore) {
          score += 32;
          matchReason = `「${household.label}」有 ${household.peopleCount} 人，日均吃 ${household.dailyConsumption} 枚，两盒可搭配日常早餐。`;
        }
        break;
      case 'kids_growth':
        if (hasThreeOrMore) {
          score += 18;
          matchReason = `「${household.label}」有 ${household.peopleCount} 人，若要单独准备孩子的早餐，可以选儿童版。`;
        }
        if (household.preferredSkuId === CHILDREN_SKU_ID) {
          score += 40;
          matchReason = `「${household.label}」常购儿童营养蛋，礼盒可接续原来的早餐安排。`;
        }
        break;
      case 'adult_light':
        if (household.peopleCount <= 2 && household.roleTag === 'self') {
          score += 34;
          matchReason = `「${household.label}」有 ${household.peopleCount} 人，可以从 20 枚日常装开始。`;
        }
        break;
      case 'senior_care':
        if (household.preferredSkuId === LOWER_CHOLESTEROL_SKU_ID) {
          score += 30;
          matchReason = `「${household.label}」常购减胆固醇营养蛋，可继续按自家节奏补给。`;
        }
        if (isParents) {
          score += 42;
          matchReason = `「${household.label}」可以单独安排长辈早餐用的减胆固醇营养蛋。`;
        }
        break;
    }
    if (preferAudience === bundle.id) {
      score += 35;
      matchReason = `您已选择「${bundle.audienceTag}」，优先查看${bundle.name}。`;
    }
    return { bundle: structuredClone(bundle), score: Math.min(100, score), matchReason };
  });
  // An explicit filter takes priority even when another bundle has a higher capped score.
  return recommendations.sort((a, b) =>
    Number(b.bundle.id === preferAudience) - Number(a.bundle.id === preferAudience) || b.score - a.score,
  ).map((recommendation, index) => ({ ...recommendation, isPrimaryMatch: index === 0 }));
}

function bundleLabel(household: Household): string | null {
  return household.selectedBundleId ? BUNDLE_LABELS[household.selectedBundleId] : null;
}

function reminderMessage(household: Household, estimatedRemaining: number | null): string {
  const message = estimatedRemaining === null ? '家里的鸡蛋，还够吃吗？您可以按今天的安排确认补给。'
    : `家里的鸡蛋，还够吃吗？按 ${household.peopleCount} 人的日常习惯估算，家里约剩 ${Math.ceil(estimatedRemaining)} 枚鲜蛋。`;
  const label = bundleLabel(household);
  return label ? `${message}如果想继续选「${label}」，可以按家里的安排确认补给。` : message;
}

export function remainingStock(household: Household, currentDay: number): number | null {
  const { estimatedStock, stockUpdatedDay, dailyConsumption } = household;
  if (estimatedStock === null) return null;
  const age = Math.max(0, currentDay - stockUpdatedDay);
  return Math.max(0, estimatedStock - age * dailyConsumption);
}

export function forecastInventory(household: Household, currentDay: number): InventoryForecast {
  const estimatedRemaining = remainingStock(household, currentDay);
  const emptyDay = household.estimatedStock === null ? null
    : household.stockUpdatedDay + Math.ceil(household.estimatedStock / household.dailyConsumption);
  const neededDay = household.lastFeedback?.type === 'needed' ? household.lastFeedback.day : null;
  const rawStart = neededDay === null ? (emptyDay === null ? null : emptyDay - WINDOW_LEAD_DAYS)
    : Math.min(neededDay, emptyDay === null ? neededDay : emptyDay - WINDOW_LEAD_DAYS);
  const windowStartDay = rawStart === null ? null : Math.max(rawStart, household.snoozeUntilDay ?? rawStart);
  const windowEndDay = windowStartDay === null ? null : Math.max(windowStartDay, emptyDay === null ? windowStartDay : emptyDay + 1);
  return {
    householdId: household.id, estimatedRemaining,
    daysUntilEmpty: emptyDay === null ? null : Math.max(0, emptyDay - currentDay),
    emptyDay, windowStartDay, windowEndDay,
    // Once stock runs out, demand remains actionable until recalibration or replenishment.
    inWindow: windowStartDay !== null && currentDay >= windowStartDay,
    curve: Array.from({ length: CURVE_DAYS + 1 }, (_, index) => ({
      day: currentDay + index, remaining: remainingStock(household, currentDay + index),
    })),
  };
}

export function isPendingOrder(order: Order): boolean {
  return order.status === 'pending_ship' || order.status === 'shipping';
}

export function getOrderChannelType(order: Order): OrderChannelType {
  return order.channelType ?? (order.source === 'offline_store_sync' ? 'offline_store' : 'online');
}

export function evaluateOrderAfterSales(order: Order, currentDay: number): OrderAfterSalesEligibility {
  const channelType = getOrderChannelType(order);
  if (order.status !== 'delivered') {
    return {
      orderId: order.id, channelType, eligibleForSelfService: false, expired: false,
      deadlineDay: null, deadlineText: null, statusBadgeText: ORDER_STATUS_LABELS[order.status],
    };
  }

  const deliveredDay = order.deliveredDay ?? order.createdDay;
  const deadlineDay = deliveredDay + (order.afterSalesWindowDays ?? AFTER_SALES_SELF_SERVICE_DAYS);
  const expired = currentDay > deadlineDay;
  return {
    orderId: order.id, channelType, eligibleForSelfService: !expired, expired, deadlineDay,
    deadlineText: `${dateForDay(deadlineDay).replace(/-/g, '.')} 23:59`,
    statusBadgeText: expired ? '已超过售后期' : currentDay - deliveredDay <= 2 ? '签收 48h 内 · 支持极速破损理赔' : '自助售后期内',
  };
}

export function isCardActive(card: EggCard, currentDay: number): boolean {
  return card.status === 'active' && card.expiresAt >= dateForDay(currentDay);
}

export function isCardInRenewalWindow(card: EggCard, currentDay: number): boolean {
  return !card.renewalOfferSent && card.totalPeriods === 12 && card.redeemedPeriods >= 11 &&
    (isCardActive(card, currentDay) || (card.status === 'completed' && card.expiresAt >= dateForDay(currentDay)));
}

type RuleHit = Pick<TouchDecision, 'outcome' | 'kind' | 'headline' | 'reason' | 'stopCondition'>;
interface Rule { name: string; pass: string; hit: RuleHit | null }

function evaluateRules(
  household: Household, member: Member, plan: RhythmPlan | null, orders: Order[], tickets: ServiceTicket[], currentDay: number,
): TouchDecision {
  const forecast = forecastInventory(household, currentDay);
  const hasTicket = tickets.some((ticket) => ticket.householdId === household.id && ticket.status === 'open');
  const pendingOrder = orders.some((order) => order.householdId === household.id && isPendingOrder(order));
  const paused = plan !== null && plan.status !== 'active';
  const snooze = household.snoozeUntilDay;
  const uncapDay = member.lastContactDay === null ? null : member.lastContactDay + member.frequencyCapDays;
  const missingPermissions = [
    ...(!member.marketingOptIn ? ['账号营销许可'] : []),
    ...(!household.replenishmentAuth ? ['家庭补货提醒授权'] : []),
  ];
  const nextConfirmDay = plan?.nextConfirmDay ?? null;
  const regularPlanWaiting = nextConfirmDay !== null && nextConfirmDay > currentDay;
  const makeDelay = (headline: string, reason: string, stopCondition: string): RuleHit => ({
    outcome: 'delay', kind: 'none', headline, reason, stopCondition,
  });
  const makeSilent = (headline: string, reason: string, stopCondition: string): RuleHit => ({
    outcome: 'silent', kind: 'none', headline, reason, stopCondition,
  });
  const rules: Rule[] = [
    { name: '必要售后与主动请求优先', pass: '该家庭暂无在办售后，请求可按正常流程处理。', hit: hasTicket ? {
      outcome: 'execute', kind: 'service', headline: '售后优先，暂缓所有触达',
      reason: '该家庭有在办工单，先把这次鲜蛋问题处理好。', stopCondition: '在办工单全部处理完成后重新评估。',
    } : null },
    { name: '账号许可与家庭独立授权', pass: '账号许可与该家庭的补货提醒授权均已开启。', hit: missingPermissions.length
      ? makeSilent('保持静默 · 未取得完整授权', `${missingPermissions.join('、')}未开启。`, '等会员主动开启缺失的授权。') : null },
    { name: '在途订单与履约抑制', pass: '该家庭没有待发货或配送中的订单。', hit: pendingOrder
      ? makeDelay('有鲜蛋在路上，稍后再问', '该家庭有鲜蛋待发货或配送中，避免重复提醒。', '待在途订单全部签收或关闭后重新评估。') : null },
    { name: '计划状态与用户反馈抑制',
      pass: household.lastFeedback?.type === 'needed' ? '会员已确认正好需要，可直接确认补给。' : '计划与最近的反馈均未要求延后。',
      hit: paused ? makeSilent('补给计划已停止提醒',
        plan.status === 'paused' ? '会员已暂停该家庭的补给计划。' : '会员已取消该家庭的补给计划。', '由会员恢复或重新启用补给计划。')
        : snooze !== null && snooze > currentDay ? makeDelay('按家庭反馈延后',
          `${household.lastFeedback?.label ?? '会员选择延后'}，等到 ${formatShortDay(snooze)} 再重新评估。`, '延后日期到达后重新评估。')
        : regularPlanWaiting ? makeDelay('等待本期确认日', `本期确认日为 ${formatShortDay(nextConfirmDay)}。`, '到本期确认日后重新评估。')
        : null },
    { name: '全局触达频控窗口', pass: '已通过该账号的跨家庭触达频控。', hit: uncapDay !== null && currentDay < uncapDay
      ? makeDelay('触达频控保护中', `该账号最近已收到提醒，${formatShortDay(uncapDay)} 起可重新评估。`, '账号频控保护期结束。') : null },
  ];
  const windowHit: RuleHit = forecast.inWindow ? {
      outcome: 'execute', kind: 'outbound', headline: '适合发送温和补货询问',
      reason: forecast.estimatedRemaining === null ? '会员已确认正好需要。'
        : `按家庭近况估算约剩 ${Math.ceil(forecast.estimatedRemaining)} 枚鲜蛋，适合轻轻问一句。`,
      stopCondition: '如有库存反馈、在途订单、售后或授权变化，将即时重新评估。',
    } : forecast.windowStartDay === null
      ? makeDelay('先了解家里的库存', '还没有可用的库存基线，请等会员确认或收货。', '收到会员反馈或家庭订单签收。')
      : makeDelay('尚未到补货窗口', `建议从 ${formatShortDay(forecast.windowStartDay)} 起关注该家庭的补货需求。`, '到达补货窗口后重新评估。');
  rules.push({ name: '家庭补货需求窗口匹配', pass: '已进入家庭补货窗口。', hit: windowHit });
  const firstHit = rules.find((rule) => rule.hit !== null);
  const hitIndex = firstHit ? rules.indexOf(firstHit) : rules.length - 1;
  const hit = firstHit?.hit ?? windowHit;
  return {
    ...hit, householdId: household.id, windowStartDay: forecast.windowStartDay, windowEndDay: forecast.windowEndDay,
    estimatedRemaining: forecast.estimatedRemaining, canDispatchOutbound: hit.kind === 'outbound',
    reminderPreview: hit.kind === 'outbound' ? reminderMessage(household, forecast.estimatedRemaining) : null,
    ruleTrace: rules.map((rule, index) => ({
      step: index + 1, ruleName: rule.name, status: index > hitIndex ? 'skipped' : index === hitIndex ? 'trigger' : 'pass',
      detail: index > hitIndex ? '已由前序规则决定，本步未执行。' : rule.hit?.reason ?? rule.pass,
    })),
  };
}

export function evaluateTouchDecision(state: DomainState, householdId: string): TouchDecision | null {
  const household = state.households.find((entry) => entry.id === householdId);
  const member = household && state.members.find((entry) => entry.id === household.memberId);
  if (!household || !member) return null;
  return evaluateRules(household, member, state.plans.find((plan) => plan.householdId === householdId) ?? null,
    state.orders, state.serviceTickets, state.currentDay);
}

export function buildHouseholdProfile(state: DomainState, householdId: string): HouseholdProfile | null {
  const household = state.households.find((item) => item.id === householdId);
  const member = household && state.members.find((entry) => entry.id === household.memberId);
  if (!household || !member) return null;
  const orders = state.orders.filter((order) => order.householdId === householdId);
  const tickets = state.serviceTickets.filter((ticket) => ticket.householdId === householdId);
  const deliveries = orders.flatMap((order) => order.deliveredDay === undefined ? [] : [order.deliveredDay]);
  const plan = state.plans.find((item) => item.householdId === householdId) ?? null;
  return {
    household, bundleLabel: bundleLabel(household), member, plan, orders, tickets,
    forecast: forecastInventory(household, state.currentDay),
    decision: evaluateRules(household, member, plan, orders, tickets, state.currentDay),
    lastDeliveryDay: deliveries.length ? Math.max(...deliveries) : null,
    hasPendingOrder: orders.some(isPendingOrder), hasOpenTicket: tickets.some((ticket) => ticket.status === 'open'),
    timeline: state.timeline.filter((event) => event.householdId === householdId || (!event.householdId && event.memberId === member.id)),
  };
}

export function filterHouseholds(state: DomainState, filter: HouseholdFilter = 'all'): Household[] {
  return state.households.filter((household) => {
    switch (filter) {
      case 'window': return forecastInventory(household, state.currentDay).inWindow;
      case 'multi_home': return state.households.some((other) => other.id !== household.id && other.memberId === household.memberId);
      case 'open_service': return state.serviceTickets.some((ticket) => ticket.householdId === household.id && ticket.status === 'open');
      case 'egg_card': return state.cards.some((card) => card.memberId === household.memberId && card.totalPeriods === 12 && isCardActive(card, state.currentDay));
      case 'all': return true;
    }
  });
}

export function buildOverviewMetrics(state: DomainState): OverviewMetrics {
  const bundleDistribution: OverviewMetrics['bundleDistribution'] = { family_all: 0, kids_growth: 0, adult_light: 0, senior_care: 0 };
  let bundleAdoptedHouseholds = 0;
  for (const { selectedBundleId } of state.households) {
    if (selectedBundleId) {
      bundleDistribution[selectedBundleId] += 1;
      bundleAdoptedHouseholds += 1;
    }
  }
  let overdueEscalatedTickets = 0;
  let pendingRatingTickets = 0;
  let ratedTicketsCount = 0;
  let serviceRatingTotal = 0;
  for (const ticket of state.serviceTickets) {
    if (ticket.sourceChannel === 'overdue_escalation') overdueEscalatedTickets += 1;
    if (ticket.status !== 'resolved') continue;
    if (ticket.rating === undefined) pendingRatingTickets += 1;
    else {
      ratedTicketsCount += 1;
      serviceRatingTotal += ticket.rating;
    }
  }
  return {
    activeHouseholds: state.households.length,
    multiHomeHouseholds: state.households.length - new Set(state.households.map((household) => household.memberId)).size,
    upcomingReplenishments: filterHouseholds(state, 'window').length,
    readyToRemindHouseholds: state.households.filter((household) => evaluateTouchDecision(state, household.id)?.canDispatchOutbound).length,
    activeCards: state.cards.filter((card) => isCardActive(card, state.currentDay)).length,
    renewalWindowCards: state.cards.filter((card) => isCardInRenewalWindow(card, state.currentDay)).length,
    openTickets: state.serviceTickets.filter((ticket) => ticket.status === 'open').length,
    overdueEscalatedTickets, pendingRatingTickets, ratedTicketsCount,
    avgServiceRating: ratedTicketsCount ? Math.round(10 * serviceRatingTotal / ratedTicketsCount) / 10 : null,
    pendingOrders: state.orders.filter((order) => order.status === 'pending_ship').length,
    bundleAdoptedHouseholds, bundleDistribution,
  };
}

export function buildActionQueue(state: DomainState): ActionQueueItem[] {
  const service = state.serviceTickets.filter((ticket) => ticket.status === 'open')
    .sort((a, b) => Number(b.priority === 'urgent') - Number(a.priority === 'urgent'));
  return [
    ...service.map((ticket): ActionQueueItem => ({
      id: ticket.id, priority: 'P0', kind: 'service', title: `${ticket.householdLabel} · ${ticket.issueLabel}`, ticket,
    })),
    ...state.orders.filter((order) => order.status === 'pending_ship').map((order): ActionQueueItem => ({
      id: order.id, priority: 'P1', kind: 'fulfillment', title: `${order.householdLabel} · 鲜蛋待发货`, order,
    })),
    ...state.households.flatMap((household): ActionQueueItem[] => {
      const decision = evaluateTouchDecision(state, household.id);
      return decision?.canDispatchOutbound ? [{
        id: household.id, priority: 'P2', kind: 'replenishment', title: `${household.label} · 进入补货窗口`, household, decision,
      }] : [];
    }),
    ...state.cards.filter((card) => isCardInRenewalWindow(card, state.currentDay)).map((card): ActionQueueItem => ({
      id: card.id, priority: 'P3', kind: 'renewal', title: `${card.cardNumber} · 年卡续约礼遇`, card,
    })),
  ];
}
