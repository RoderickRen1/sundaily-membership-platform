import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Bell, CheckCircle2, Clock, Sparkles, X } from 'lucide-react';
import {
  dateForDay,
  domainStore,
  PERSONAS,
  PRODUCT_SKUS,
  TIER_LABELS,
  type BundleAudienceId,
  type FeedbackType,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { ConnectedPillButton } from '../../components/ConnectedPillButton';
import { ConsumptionRing } from '../../components/ConsumptionRing';
import { SundialCard } from '../../components/SundialCard';
import { BundleRecommendations } from '../../components/BundleRecommendations';
import { BrandLogo } from '../../components/BrandLogo';
import { BENTO_CONTAINER, BENTO_ITEM, SPRING_SHEET } from '../../styles/motion';
import type { AppRoute } from '../../components/Topbar';

interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
  onStartParentsSetup?: (bundleId: BundleAudienceId) => void;
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatOrdinal(dayNum: number) {
  if (dayNum >= 11 && dayNum <= 13) return `${dayNum}th`;
  const mod = dayNum % 10;
  if (mod === 1) return `${dayNum}st`;
  if (mod === 2) return `${dayNum}nd`;
  if (mod === 3) return `${dayNum}rd`;
  return `${dayNum}th`;
}

export function HomePage({ onNavigate, onStartParentsSetup }: HomePageProps) {
  const state = useDomainState();
  const { pushToast } = useToast();
  const prefersReduced = useReducedMotion();
  const [quickModalOpen, setQuickModalOpen] = useState(false);

  const member = domainStore.getCurrentMember();
  const households = domainStore.getMemberHouseholds();
  const household = domainStore.getCurrentHousehold();
  const forecast = domainStore.getInventoryForecast(household.id)!;
  const cards = domainStore.getMemberCards();
  const primaryCard = cards.find((c) => c.status === 'active') ?? cards[0];
  const tickets = domainStore.getMemberTickets();
  const recentResolvedTicket = tickets.find((t) => t.status === 'resolved');
  const openTicket = tickets.find((t) => t.status === 'open');

  const sku = PRODUCT_SKUS.find((s) => s.id === household.preferredSkuId) ?? PRODUCT_SKUS[0];
  const defaultSpec = sku.specs[sku.specs.length - 1];
  const [orderQty, setOrderQty] = useState<number>(defaultSpec.quantityEggs);

  const iso = dateForDay(state.currentDay);
  const [, monthStr, dayStr] = iso.split('-');
  const monthLabel = MONTHS_EN[Number(monthStr) - 1] ?? 'Dec';
  const dayOrdinal = formatOrdinal(Number(dayStr));
  const persona = PERSONAS.find((p) => p.memberId === member.id);
  const greetingName = persona?.greeting ?? member.name;

  const availableBenefits = member.unlockedBenefits.filter((b) => b.status === 'available').length;
  const activePrompt = household.activeReminderPrompt && !household.activeReminderPrompt.dismissed
    ? household.activeReminderPrompt
    : null;

  const totalEggsDelivered = domainStore
    .getMemberOrders()
    .filter((o) => o.status === 'delivered')
    .reduce((sum, o) => sum + o.quantityEggs, 0);

  const handleFeedback = (type: FeedbackType) => {
    const res = domainStore.submitReplenishmentFeedback(household.id, type);
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok && type === 'needed') {
      setOrderQty(defaultSpec.quantityEggs);
      setQuickModalOpen(true);
    }
  };

  const handleQuickOrder = () => {
    const validQty = sku.specs.some((s) => s.quantityEggs === orderQty)
      ? orderQty
      : sku.specs[sku.specs.length - 1].quantityEggs;
    const res = domainStore.createQuickOrder(household.id, sku.id, validQty, 'rhythm_reorder');
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) setQuickModalOpen(false);
  };

  const orbOffset =
    forecast.estimatedRemaining !== null
      ? Math.min(18, Math.max(-12, (12 - forecast.estimatedRemaining) * 0.8))
      : 0;

  return (
    <motion.div variants={BENTO_CONTAINER} initial="hidden" animate="show">
      {/* Row 1: Split Sunrise Hero + Consumption Ring */}
      <div className="grid-bento-home">
        {/* Signature Split Frosted Sunrise Card */}
        <motion.section variants={BENTO_ITEM} className="sunrise-hero" aria-label="家庭晨光概览">
          <motion.div
            className="sunrise-orb"
            animate={{ x: `calc(-50% + ${orbOffset}px)`, y: '-50%' }}
            transition={SPRING_SHEET}
            style={{ transform: undefined }}
            aria-hidden="true"
          >
            <motion.div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                background: 'var(--brand-yolk-gradient)',
              }}
              animate={
                prefersReduced
                  ? undefined
                  : { scale: [1, 1.045, 1], y: [0, -5, 0] }
              }
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.div>

          <div className="sunrise-left-frost">
            <div>
              <div className="display-date-month">{monthLabel}</div>
              <div className="display-date-day tabular">{dayOrdinal}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--ink-primary)' }}>
                早安，{greetingName}
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                {household.label} ·{' '}
                {forecast.inWindow
                  ? '已进入建议补货窗口，鲜蛋刚好接上'
                  : forecast.daysUntilEmpty !== null
                    ? `预计 ${forecast.daysUntilEmpty} 天后需要补蛋`
                    : '记录一次余量，开启贴心家庭节奏'}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {households.map((hh) => {
                  const hhForecast = domainStore.getInventoryForecast(hh.id);
                  const active = hh.id === household.id;
                  return (
                    <button
                      key={hh.id}
                      type="button"
                      className={`btn-glass ${active ? 'active' : ''}`}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => domainStore.selectHousehold(hh.id)}
                    >
                      <span>{hh.label}</span>
                      <span className="tabular" style={{ opacity: active ? 0.9 : 0.72 }}>
                        ·{' '}
                        {hhForecast?.estimatedRemaining === null || hhForecast?.estimatedRemaining === undefined
                          ? '待校准'
                          : `剩 ${Math.ceil(hhForecast.estimatedRemaining)} 枚`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center' }}>
              <BrandLogo variant="color" height={30} />
            </div>
          </div>

          <div className="sunrise-right-clear">
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
                OMEGA-3 家庭鲜蛋
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                48h 恒温冷链 · 鲜到早餐桌
              </div>
              {openTicket && (
                <div className="chip chip-danger" style={{ marginTop: 10 }}>
                  售后优先跟进中
                </div>
              )}
              {!openTicket && recentResolvedTicket?.resolution && (
                <div className="chip chip-success" style={{ marginTop: 10 }}>
                  <CheckCircle2 size={12} /> 理赔已到账
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                常备：{sku.shortName}
              </div>
              <ConnectedPillButton
                label="立即预约鲜蛋"
                onClick={() => {
                  setOrderQty(defaultSpec.quantityEggs);
                  setQuickModalOpen(true);
                }}
              />
            </div>
          </div>
        </motion.section>

        {/* Household Consumption Ring + 4-Option Gentle Feedback */}
        <motion.section
          variants={BENTO_ITEM}
          className="glass-card"
          data-tour="c-home-predict"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
        >
          {activePrompt && (
            <div
              style={{
                borderRadius: 18,
                padding: '12px 14px',
                background: 'linear-gradient(135deg, rgba(255, 106, 0, 0.13) 0%, rgba(255, 163, 60, 0.10) 100%)',
                border: '1px solid rgba(255, 106, 0, 0.24)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--brand-orange-deep)' }}>
                  <Bell size={14} /> 来自圣迪乐贴心提醒 · {activePrompt.sentAtText}
                </span>
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--ink-primary)', lineHeight: 1.5 }}>
                {activePrompt.message}
              </div>
              <div>
                <button
                  type="button"
                  className="btn-glass active"
                  style={{ padding: '6px 14px', fontSize: 12.5 }}
                  onClick={() => handleFeedback('needed')}
                >
                  正好需要 · 确认补购 <ArrowRight size={13} />
                </button>
              </div>
            </div>
          )}

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div className="card-kicker">家庭消耗预测仪</div>
                <h2 className="card-title" style={{ marginTop: 2 }}>家里的鸡蛋，还够吃吗？</h2>
              </div>
              <button
                type="button"
                className="btn-glass"
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => onNavigate('/c/rhythm')}
              >
                调整节奏
              </button>
            </div>

            <ConsumptionRing
              forecast={forecast}
              capacity={defaultSpec.quantityEggs}
              householdLabel={household.label}
              peopleCount={household.peopleCount}
              dailyConsumption={household.dailyConsumption}
              skuShortName={sku.shortName}
            />
          </div>

          <div style={{ borderTop: '1px solid var(--glass-border-hairline)', paddingTop: 14 }}>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 9, display: 'flex', justifyContent: 'space-between' }}>
              <span>轻点一下，自动为您校准补货窗口</span>
              {household.lastFeedback && (
                <span style={{ color: 'var(--brand-orange-deep)', fontWeight: 500 }}>
                  上次：{household.lastFeedback.label}
                </span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              <button type="button" className="btn-glass accent" onClick={() => handleFeedback('needed')}>
                正好需要
              </button>
              <button type="button" className="btn-glass" onClick={() => handleFeedback('has_stock')}>
                还有库存（延后 4 天）
              </button>
              <button type="button" className="btn-glass" onClick={() => handleFeedback('bought_elsewhere')}>
                已在别处买过
              </button>
              <button type="button" className="btn-glass" onClick={() => handleFeedback('snooze')}>
                暂不提醒
              </button>
            </div>
          </div>
        </motion.section>
      </div>

      {/* Row 2: Obsidian Member Card + Dual Quick Cards */}
      <motion.div variants={BENTO_ITEM} className="grid-bento-home-bottom">
        <section className="obsidian-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <BrandLogo variant="white" height={22} />
                <span style={{ fontSize: 11, letterSpacing: '0.1em', color: '#D7B784', fontWeight: 600 }}>
                  FAMILY MEMBER
                </span>
              </div>
              <div style={{ fontSize: 22, fontWeight: 600, marginTop: 8 }}>
                {member.name}
              </div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.68)', marginTop: 4 }} className="tabular">
                {TIER_LABELS[member.tier]} · 入会 {member.joinedDays} 天 · 阳光值 {member.sunlightPoints}
              </div>
            </div>
            <span className="chip chip-dark tabular">
              <Sparkles size={12} color="#FFA33C" /> {availableBenefits} 项礼遇可领
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.78)', lineHeight: 1.6 }} className="tabular">
              已守护 {households.length} 个家 · 累计品尝 {totalEggsDelivered} 枚鲜蛋
            </div>
            <button type="button" className="btn-white-mini" onClick={() => onNavigate('/c/account')}>
              去查看 <ArrowRight size={13} />
            </button>
          </div>
        </section>

        <div className="grid-2" style={{ gap: 16 }}>
          <div
            className="glass-card"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, padding: 20 }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="chip chip-orange" style={{ width: 'fit-content' }}>日晷磁吸年卡</span>
              <div style={{ fontSize: 16.5, fontWeight: 600 }}>
                {primaryCard ? `已兑 ${primaryCard.redeemedPeriods} / ${primaryCard.totalPeriods} 期` : '绑定您的日晷蛋卡'}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                {primaryCard ? '本期鲜蛋随时可约，冷链顺丰直发' : '轻揭易撕贴，开启 365 天鲜蛋陪伴'}
              </div>
              <div style={{ marginTop: 4 }}>
                <button type="button" className="btn-glass" style={{ padding: '7px 13px', fontSize: 12.5 }} onClick={() => onNavigate('/c/card')}>
                  预约鲜蛋 <ArrowRight size={13} />
                </button>
              </div>
            </div>
            {primaryCard && <SundialCard card={primaryCard} compact />}
          </div>

          <div
            className="glass-card"
            style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12, padding: 20 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span className="chip chip-success" style={{ width: 'fit-content' }}>
                  <Clock size={12} /> 晨光厨房
                </span>
                <div style={{ fontSize: 16.5, fontWeight: 600, marginTop: 8 }}>
                  6 min 琥珀溏心
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4, lineHeight: 1.55 }}>
                  水煮最锁 Omega-3 · NSF 可生食认证才敢安心流心
                </div>
              </div>
              <img
                src="./assets/hero-egg.webp"
                alt="圣迪乐鲜蛋"
                style={{ width: 64, height: 64, borderRadius: 18, objectFit: 'cover', flexShrink: 0, border: '1px solid rgba(255,255,255,0.9)' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn-glass" style={{ padding: '7px 13px', fontSize: 12.5 }} onClick={() => onNavigate('/c/trace')}>
                开启煮蛋计时器 <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Row 3: Compact Audience Nutrition Bundle Strip */}
      <motion.div variants={BENTO_ITEM} style={{ marginTop: 20 }}>
        <BundleRecommendations
          variant="strip"
          household={household}
          onGoToRhythm={() => onNavigate('/c/rhythm')}
          onOpenParentsSetup={
            onStartParentsSetup ? (bundle) => onStartParentsSetup(bundle.id) : undefined
          }
        />
      </motion.div>

      {/* Quick Reorder Modal */}
      <AnimatePresence>
        {quickModalOpen && (
          <motion.div
            key="quick-backdrop"
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setQuickModalOpen(false)}
          >
            <motion.div
              key="quick-panel"
              className="modal-panel"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="快捷预约鲜蛋"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div className="card-kicker">顺丰冷链直发 · 送往 {household.label}</div>
                  <h3 className="card-title" style={{ marginTop: 2 }}>{sku.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickModalOpen(false)}
                  aria-label="关闭弹窗"
                  style={{ border: 'none', background: 'rgba(28,25,23,0.06)', width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center' }}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="glass-subcard" style={{ marginBottom: 14, fontSize: 13, color: 'var(--ink-secondary)' }}>
                收货人：{household.recipientName} · {household.address}
              </div>

              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginBottom: 8 }}>选择鲜蛋规格</div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${sku.specs.length}, minmax(0, 1fr))`, gap: 8 }}>
                  {sku.specs.map((sp) => (
                    <button
                      key={sp.quantityEggs}
                      type="button"
                      className={`btn-glass ${orderQty === sp.quantityEggs ? 'active' : ''}`}
                      style={{ flexDirection: 'column', padding: '12px 10px', borderRadius: 16 }}
                      onClick={() => setOrderQty(sp.quantityEggs)}
                    >
                      <span style={{ fontWeight: 600 }}>{sp.label}</span>
                      <span className="tabular" style={{ fontSize: 12.5, opacity: 0.85 }}>¥{sp.price}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <button type="button" className="btn-glass" onClick={() => { setQuickModalOpen(false); onNavigate('/c/rhythm'); }}>
                  去选其他家庭或周期计划
                </button>
                <ConnectedPillButton label="确认本次补给" size="sm" onClick={handleQuickOrder} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
