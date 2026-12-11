import React from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CreditCard,
  Package,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  BUNDLE_LABELS,
  CHANNEL_LABELS,
  domainStore,
  formatDay,
  ORDER_SOURCE_LABELS,
  TICKET_SOURCE_LABELS,
  type BundleAudienceId,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { BENTO_CONTAINER, BENTO_ITEM } from '../../styles/motion';
import type { AppRoute } from '../../components/Topbar';

interface OverviewPageProps {
  onNavigate: (route: AppRoute) => void;
  onFocusHousehold: (householdId: string, target: AppRoute) => void;
}

const BUNDLE_ORDER: BundleAudienceId[] = ['family_all', 'kids_growth', 'adult_light', 'senior_care'];

export function OverviewPage({ onNavigate, onFocusHousehold }: OverviewPageProps) {
  const state = useDomainState();
  const { pushToast } = useToast();

  const metrics = domainStore.getOverviewMetrics();
  const queue = domainStore.getActionQueue();
  const activeMember = domainStore.getCurrentMember();
  const ltvMultiple = activeMember.firstOrderValue > 0
    ? (activeMember.ltv90Days / activeMember.firstOrderValue).toFixed(1)
    : '—';

  return (
    <motion.div variants={BENTO_CONTAINER} initial="hidden" animate="show">
      <div className="page-header">
        <div>
          <h1 className="page-title">经营概览与今日待办</h1>
          <p className="page-subtitle tabular">
            {formatDay(state.currentDay)} · 同源实时同步 C 端会员家庭动态，所有数据即一线运营动作。
          </p>
        </div>
        <span className="chip chip-success">
          <Sparkles size={12} /> 实时双端联动在线
        </span>
      </div>

      {/* Top 4 Dynamic KPI Cards with AnimatedNumber */}
      <motion.div variants={BENTO_ITEM} className="grid-4" style={{ marginBottom: 16 }}>
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="card-kicker">活跃服务家庭</span>
            <Users size={16} color="var(--brand-orange-deep)" />
          </div>
          <div className="tabular" style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.03em' }}>
            <AnimatedNumber value={metrics.activeHouseholds} />
            <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink-secondary)', marginLeft: 4 }}>户</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }} className="tabular">
            含多家庭关爱 {metrics.multiHomeHouseholds} 户 · 已选套餐 {metrics.bundleAdoptedHouseholds} 户
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="card-kicker">3 日内需补货家庭</span>
            <Bell size={16} color="var(--status-warning)" />
          </div>
          <div className="tabular" style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.03em' }}>
            <AnimatedNumber value={metrics.upcomingReplenishments} />
            <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink-secondary)', marginLeft: 4 }}>户</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--status-warning)' }} className="tabular">
            通过护栏可温和询问：{metrics.readyToRemindHouseholds} 户
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="card-kicker">在期蛋卡与续卡窗</span>
            <CreditCard size={16} color="#9D7B46" />
          </div>
          <div className="tabular" style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.03em' }}>
            <AnimatedNumber value={metrics.activeCards} />
            <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink-secondary)', marginLeft: 4 }}>张</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }} className="tabular">
            第 11–12 期续卡提醒：{metrics.renewalWindowCards} 张
          </div>
        </div>

        <div
          className="glass-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            borderColor: metrics.openTickets > 0 ? 'rgba(200, 62, 55, 0.32)' : undefined,
            background: metrics.openTickets > 0 ? 'rgba(255, 246, 245, 0.85)' : undefined,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="card-kicker">在办售后工单</span>
            <AlertTriangle size={16} color={metrics.openTickets > 0 ? 'var(--status-danger)' : 'var(--status-success)'} />
          </div>
          <div
            className="tabular"
            style={{
              fontSize: 32,
              fontWeight: 600,
              letterSpacing: '-0.03em',
              color: metrics.openTickets > 0 ? 'var(--status-danger)' : 'var(--status-success)',
            }}
          >
            <AnimatedNumber value={metrics.openTickets} />
            <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink-secondary)', marginLeft: 4 }}>单</span>
          </div>
          <div style={{ fontSize: 12, color: metrics.openTickets > 0 ? 'var(--status-danger)' : 'var(--status-success)' }}>
            {metrics.openTickets > 0
              ? `P0 置顶 · 含客服转入 ${metrics.overdueEscalatedTickets} 单`
              : metrics.avgServiceRating !== null
                ? `全部结案 · 售后均分 ${metrics.avgServiceRating} ★`
                : '全部已结案 · 家庭体验健康'}
          </div>
        </div>
      </motion.div>

      {/* Compact Bundle Adoption Distribution Bar (Loop 08 Live Sync) */}
      <motion.section
        variants={BENTO_ITEM}
        className="glass-card"
        style={{
          marginBottom: 20,
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={15} color="var(--brand-orange-deep)" />
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>人群营养蛋套餐采纳分布</span>
          <span className="chip chip-orange tabular" style={{ fontSize: 11.5 }}>
            已采纳 {metrics.bundleAdoptedHouseholds} / {metrics.activeHouseholds} 户
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {BUNDLE_ORDER.map((bid) => (
            <span key={bid} className="chip chip-silent tabular" style={{ fontSize: 12 }}>
              {BUNDLE_LABELS[bid]}：<strong style={{ color: 'var(--ink-primary)' }}>{metrics.bundleDistribution[bid] ?? 0} 户</strong>
            </span>
          ))}
          {metrics.avgServiceRating !== null && (
            <span className="chip chip-success tabular" style={{ fontSize: 12 }}>
              售后满意度 {metrics.avgServiceRating} ★（{metrics.ratedTicketsCount} 评）
            </span>
          )}
        </div>
      </motion.section>

      {/* Main Split: Action Queue (60%) + 90-Day LTV & Live Events (40%) */}
      <motion.div variants={BENTO_ITEM} className="grid-split-60-40" style={{ alignItems: 'start' }}>
        <section className="glass-card" data-tour="b-overview-queue" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div className="card-kicker">按优先级自动排序 · P0 售后永远置顶</div>
              <h2 className="card-title" style={{ marginTop: 2 }}>今日运营待办队列</h2>
            </div>
            <span className="chip chip-orange tabular">{queue.length} 项待处理</span>
          </div>

          {queue.length === 0 ? (
            <div className="glass-subcard" style={{ padding: 24, textAlign: 'center', color: 'var(--status-success)', fontSize: 14 }}>
              今日待办已全部清零，所有家庭履约与售后状态良好。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {queue.map((item) => {
                const badgeClass =
                  item.priority === 'P0'
                    ? 'chip-danger'
                    : item.priority === 'P1'
                      ? 'chip-orange'
                      : item.priority === 'P2'
                        ? 'chip-warning'
                        : 'chip-success';

                return (
                  <div
                    key={item.id}
                    className="glass-subcard"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1, minWidth: 200 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className={`chip ${badgeClass}`}>{item.priority}</span>
                        {item.kind === 'service' && item.ticket.sourceChannel && (
                          <span className="chip chip-orange" style={{ fontSize: 11 }}>
                            {TICKET_SOURCE_LABELS[item.ticket.sourceChannel]}
                          </span>
                        )}
                        <span style={{ fontSize: 14.5, fontWeight: 600 }}>{item.title}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                        {item.kind === 'service' && `${item.ticket.description} · 订单 ${item.ticket.orderId}`}
                        {item.kind === 'fulfillment' &&
                          `${ORDER_SOURCE_LABELS[item.order.source]} · ${item.order.skuName} × ${item.order.quantityEggs} 枚${
                            item.order.discountAmount && item.order.pointsSpent
                              ? ` · 阳光值抵扣 -¥${item.order.discountAmount} · 实付 ¥${item.order.amount}`
                              : ''
                          }`}
                        {item.kind === 'replenishment' && item.decision.reason}
                        {item.kind === 'renewal' &&
                          `已兑 ${item.card.redeemedPeriods}/${item.card.totalPeriods} 期 · 有效期至 ${item.card.expiresAt}`}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      {item.kind === 'service' && (
                        <button
                          type="button"
                          className="btn-glass active"
                          style={{ padding: '7px 14px', fontSize: 12.5 }}
                          onClick={() => onNavigate('/b/fulfillment')}
                        >
                          立即理赔 <ArrowRight size={13} />
                        </button>
                      )}
                      {item.kind === 'fulfillment' && (
                        <button
                          type="button"
                          className="btn-glass active"
                          style={{ padding: '7px 14px', fontSize: 12.5 }}
                          onClick={() => {
                            const res = domainStore.adminShipOrder(item.order.id);
                            pushToast(res.message, res.ok ? 'success' : 'error');
                          }}
                        >
                          <Package size={13} /> 冷链发出
                        </button>
                      )}
                      {item.kind === 'replenishment' && (
                        <>
                          <button
                            type="button"
                            className="btn-glass"
                            style={{ padding: '7px 12px', fontSize: 12.5 }}
                            onClick={() => onFocusHousehold(item.household.id, '/b/decisions')}
                          >
                            看护栏
                          </button>
                          <button
                            type="button"
                            className="btn-glass active"
                            style={{ padding: '7px 14px', fontSize: 12.5 }}
                            onClick={() => {
                              const res = domainStore.adminDispatchReminder(item.household.id);
                              pushToast(res.message, res.ok ? 'success' : 'error');
                            }}
                          >
                            发送温和询问
                          </button>
                        </>
                      )}
                      {item.kind === 'renewal' && (
                        <button
                          type="button"
                          className="btn-glass active"
                          style={{ padding: '7px 14px', fontSize: 12.5 }}
                          onClick={() => {
                            const res = domainStore.adminSendCardRenewalOffer(item.card.id);
                            pushToast(res.message, res.ok ? 'success' : 'error');
                          }}
                        >
                          推送续卡礼遇
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="card-kicker">OneID 家庭视角 · {activeMember.name}</div>
                <h3 className="card-title" style={{ marginTop: 2 }}>90 天家庭价值视角对比</h3>
              </div>
              <TrendingUp size={17} color="var(--brand-orange-deep)" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                  <span className="muted">单次平台首购视角</span>
                  <strong className="tabular">¥{activeMember.firstOrderValue}</strong>
                </div>
                <div style={{ height: 10, borderRadius: 999, background: 'rgba(28,25,23,0.07)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${activeMember.ltv90Days > 0 ? Math.max(12, Math.round((activeMember.firstOrderValue / activeMember.ltv90Days) * 100)) : 12}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: '#9C948A',
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                  <span style={{ fontWeight: 600 }}>全域合人 90 天家庭累计价值</span>
                  <strong className="tabular" style={{ color: 'var(--brand-orange-deep)' }}>
                    ¥{activeMember.ltv90Days}（{ltvMultiple}×）
                  </strong>
                </div>
                <div style={{ height: 12, borderRadius: 999, background: 'rgba(255,106,0,0.12)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: activeMember.ltv90Days > 0 ? '100%' : '8%',
                      height: '100%',
                      borderRadius: 999,
                      background: 'linear-gradient(90deg, #FFA33C 0%, #FF6A00 100%)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {activeMember.channelsMerged.map((ch) => (
                <span key={ch} className="chip chip-silent" style={{ fontSize: 11.5 }}>
                  {CHANNEL_LABELS[ch]}
                </span>
              ))}
            </div>
          </section>

          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="card-title">跨端实时事件流</h3>
              <span className="chip chip-silent tabular">最近 6 条</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {state.timeline.slice(0, 6).map((ev) => (
                <div key={ev.id} className="glass-subcard" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{ev.title}</span>
                    <span className={`chip ${ev.side === 'consumer' ? 'chip-orange' : ev.side === 'admin' ? 'chip-success' : 'chip-silent'}`} style={{ fontSize: 10.5 }}>
                      {ev.side === 'consumer' ? 'C 端' : ev.side === 'admin' ? '运营台' : '系统'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{ev.detail}</div>
                  <div className="tabular" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    {ev.createdAtText}{ev.householdLabel ? ` · ${ev.householdLabel}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </motion.div>
    </motion.div>
  );
}
