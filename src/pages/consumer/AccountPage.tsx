import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Sparkles,
  CheckCircle2,
  Package,
  ShieldAlert,
  Lock,
  MessageSquareHeart,
  X,
  Headphones,
  Truck,
  Star,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import {
  BUNDLE_LABELS,
  domainStore,
  ISSUE_LABELS,
  ORDER_SOURCE_LABELS,
  ORDER_STATUS_LABELS,
  TIER_LABELS,
  TOPIC_LABELS,
  type CoCreationNote,
  type IssueType,
  type Order,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { ConnectedPillButton } from '../../components/ConnectedPillButton';
import { BrandLogo } from '../../components/BrandLogo';
import { WelcomeEggGiftModal } from '../../components/WelcomeEggGiftModal';
import { SPRING_SHEET } from '../../styles/motion';
import type { AfterSalesTab } from './AfterSalesCenter';

const WELCOME_GIFT_PROMPTED_KEY = 'sundaily_v32_welcome_gift_prompted';

function readPromptedMap(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(WELCOME_GIFT_PROMPTED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function hasPromptedWelcomeGift(memberId: string): boolean {
  return Boolean(readPromptedMap()[memberId]);
}

function markPromptedWelcomeGift(memberId: string): void {
  try {
    const next = { ...readPromptedMap(), [memberId]: true };
    window.localStorage.setItem(WELCOME_GIFT_PROMPTED_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function resetWelcomeGiftPrompted(): void {
  try {
    window.localStorage.removeItem(WELCOME_GIFT_PROMPTED_KEY);
  } catch {
    // ignore storage errors
  }
}

interface AccountPageProps {
  tourOpen: boolean;
  onOpenAfterSales: (tab?: AfterSalesTab) => void;
  onOpenCustomerService: (initialOrderId?: string) => void;
}

export function AccountPage({ tourOpen, onOpenAfterSales, onOpenCustomerService }: AccountPageProps) {
  useDomainState();
  const { pushToast } = useToast();

  const member = domainStore.getCurrentMember();
  const household = domainStore.getCurrentHousehold();
  const welcomeGift = domainStore.getWelcomeEggGiftStatus();
  const households = domainStore.getMemberHouseholds();
  const orders = domainStore.getMemberOrders();
  const tickets = domainStore.getMemberTickets();
  const notes = domainStore.getMemberNotes();

  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'pending_ship' | 'shipping' | 'delivered'>('all');
  const [eggGiftModalOpen, setEggGiftModalOpen] = useState(false);
  const [claimOrder, setClaimOrder] = useState<Order | null>(null);
  const [issueType, setIssueType] = useState<IssueType>('broken_1_2');
  const [issueDesc, setIssueDesc] = useState('开箱发现 2 枚蛋壳有轻微裂纹，已拍照留存');
  const [photoAttached, setPhotoAttached] = useState(true);

  const [topic, setTopic] = useState<CoCreationNote['topic']>('delivery');
  const [noteContent, setNoteContent] = useState('');
  const [interestNew, setInterestNew] = useState(true);

  const canSpendWelcomeGift = welcomeGift.claimed && welcomeGift.pointsGranted > 0 && !welcomeGift.consumed;
  const isWelcomeGiftConsumed = welcomeGift.consumed;

  // Never overlap with the guided tour; auto-prompt once on visiting C5 when gift is claimed & unspent
  useEffect(() => {
    if (tourOpen) {
      setEggGiftModalOpen(false);
      return;
    }
    if (!canSpendWelcomeGift) {
      setEggGiftModalOpen(false);
      return;
    }
    if (claimOrder || eggGiftModalOpen) return;
    if (hasPromptedWelcomeGift(member.id)) return;

    const timer = window.setTimeout(() => {
      markPromptedWelcomeGift(member.id);
      setEggGiftModalOpen(true);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [tourOpen, canSpendWelcomeGift, member.id, claimOrder, eggGiftModalOpen]);

  const handleCloseEggGiftModal = useCallback(
    (dismissedByUser?: boolean) => {
      if (dismissedByUser) {
        markPromptedWelcomeGift(member.id);
      }
      setEggGiftModalOpen(false);
    },
    [member.id],
  );

  const pendingShipCount = orders.filter((o) => o.status === 'pending_ship').length;
  const shippingCount = orders.filter((o) => o.status === 'shipping').length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const pendingRatingCount = tickets.filter((t) => t.status === 'resolved' && t.rating === undefined).length;
  const openTicketCount = tickets.filter((t) => t.status === 'open').length;

  const filteredOrders = orders.filter((o) =>
    orderStatusFilter === 'all' ? true : o.status === orderStatusFilter,
  );

  const handleSubmitClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimOrder) return;
    const desc = photoAttached ? `${issueDesc.trim()}（已附现场照片）` : issueDesc.trim();
    const res = domainStore.createServiceTicket(claimOrder.id, issueType, desc);
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) setClaimOrder(null);
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const res = domainStore.submitCoCreationNote({
      topic,
      content: noteContent,
      interestNewProduct: interestNew,
    });
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) setNoteContent('');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">我的 · 订单、礼遇与售后保障</h1>
          <p className="page-subtitle">全域订单统一记录、破损极速兜底，每一次提醒开关完全掌握在您手中。</p>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left Column: Obsidian Card + Sam's 5-Grid Orders + CS Service Cards + Orders List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Obsidian Membership & Benefits Card with Official White Logo + CS Button */}
          <section className="obsidian-card" data-tour="c-account-overview" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <BrandLogo variant="white" height={22} />
                  <span className="chip chip-dark" style={{ fontSize: 11 }}>{TIER_LABELS[member.tier]}</span>
                </div>
                <div style={{ fontSize: 22, fontWeight: 600, marginTop: 8 }}>{member.name}</div>
                <div className="tabular" style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.68)', marginTop: 3 }}>
                  {member.phoneMasked} · 入会 {member.joinedDays} 天
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.64)' }}>阳光值</div>
                  <div className="tabular" style={{ fontSize: 28, fontWeight: 600, color: '#FFA33C' }}>
                    {member.sunlightPoints}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCustomerService()}
                  aria-label="打开鲜蛋云管家在线客服"
                  title="在线客服"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    border: '1px solid rgba(255,255,255,0.18)',
                    background: 'rgba(255,255,255,0.10)',
                    color: '#FFFFFF',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Headphones size={15} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {member.unlockedBenefits.map((benefit) => {
                const isWelcomeEgg = benefit.id === 'welcome_eggs';
                return (
                  <div
                    key={benefit.id}
                    style={{
                      padding: '11px 14px',
                      borderRadius: 16,
                      background: 'rgba(255, 255, 255, 0.07)',
                      border: '1px solid rgba(255, 255, 255, 0.10)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#FFFFFF' }}>{benefit.title}</div>
                      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 2 }}>{benefit.desc}</div>
                    </div>
                    {benefit.status === 'available' ? (
                      <button
                        type="button"
                        className="btn-white-mini"
                        onClick={() => {
                          const res = domainStore.redeemBenefit(benefit.id);
                          pushToast(res.message, res.ok ? 'success' : 'error');
                          if (res.ok && isWelcomeEgg && !tourOpen) {
                            markPromptedWelcomeGift(member.id);
                            setEggGiftModalOpen(true);
                          }
                        }}
                      >
                        立即领取
                      </button>
                    ) : isWelcomeEgg && isWelcomeGiftConsumed ? (
                      <button
                        type="button"
                        disabled
                        className="chip chip-dark"
                        data-testid="welcome-egg-consumed-badge"
                        style={{
                          border: '1px solid rgba(110, 231, 183, 0.25)',
                          color: 'rgba(255,255,255,0.72)',
                          cursor: 'not-allowed',
                          opacity: 0.78,
                        }}
                      >
                        <CheckCircle2 size={12} color="#6EE7B7" /> 已抵扣购蛋
                      </button>
                    ) : isWelcomeEgg && canSpendWelcomeGift ? (
                      <button
                        type="button"
                        className="benefit-pill-action"
                        data-testid="welcome-egg-redeem-trigger"
                        onClick={() => {
                          markPromptedWelcomeGift(member.id);
                          setEggGiftModalOpen(true);
                        }}
                      >
                        <CheckCircle2 size={12} /> 已领取 · 用积分买蛋
                      </button>
                    ) : benefit.status === 'redeemed' ? (
                      <span className="chip chip-dark" style={{ color: '#6EE7B7' }}>
                        <CheckCircle2 size={12} /> 已领取
                      </span>
                    ) : (
                      <span className="chip chip-dark" style={{ opacity: 0.65 }}>
                        <Lock size={11} /> 待解锁
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sam's-inspired 5-Grid Orders Card (Warm Glass) */}
          <section className="glass-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">我的订单</h2>
              <button
                type="button"
                onClick={() => setOrderStatusFilter('all')}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: 12.5,
                  color: 'var(--ink-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                }}
              >
                全部订单 ({orders.length}) <ChevronRight size={14} />
              </button>
            </div>

            <div className="order-five-grid">
              <button
                type="button"
                className={`order-five-item ${orderStatusFilter === 'pending_ship' ? 'active' : ''}`}
                onClick={() => setOrderStatusFilter((f) => (f === 'pending_ship' ? 'all' : 'pending_ship'))}
              >
                <Package size={18} />
                <span>待发货</span>
                {pendingShipCount > 0 && <span className="order-five-badge tabular">{pendingShipCount}</span>}
              </button>

              <button
                type="button"
                className={`order-five-item ${orderStatusFilter === 'shipping' ? 'active' : ''}`}
                onClick={() => setOrderStatusFilter((f) => (f === 'shipping' ? 'all' : 'shipping'))}
              >
                <Truck size={18} />
                <span>待收货</span>
                {shippingCount > 0 && <span className="order-five-badge tabular">{shippingCount}</span>}
              </button>

              <button
                type="button"
                className={`order-five-item ${orderStatusFilter === 'delivered' ? 'active' : ''}`}
                onClick={() => setOrderStatusFilter((f) => (f === 'delivered' ? 'all' : 'delivered'))}
              >
                <CheckCircle2 size={18} />
                <span>已签收</span>
                {deliveredCount > 0 && (
                  <span className="order-five-badge tabular" style={{ background: 'rgba(28,25,23,0.12)', color: 'var(--ink-primary)' }}>
                    {deliveredCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                className="order-five-item"
                onClick={() => onOpenAfterSales('pending_rating')}
              >
                <Star size={18} color="#FF6A00" />
                <span>待评价</span>
                {pendingRatingCount > 0 && <span className="order-five-badge tabular">{pendingRatingCount}</span>}
              </button>

              <button
                type="button"
                className="order-five-item"
                onClick={() => onOpenAfterSales(openTicketCount > 0 ? 'processing' : 'apply')}
              >
                <ShieldAlert size={18} color="#D95400" />
                <span>售后</span>
                {openTicketCount > 0 && <span className="order-five-badge danger tabular">{openTicketCount}</span>}
              </button>
            </div>
          </section>

          {/* Online CS & Broken-Egg Guarantee Dual Glass Service Cards */}
          <div className="grid-2" style={{ gap: 12 }}>
            <button
              type="button"
              className="glass-card"
              onClick={() => onOpenCustomerService()}
              style={{
                padding: '16px 18px',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                cursor: 'pointer',
              }}
            >
              <BrandLogo variant="icon" height={38} style={{ borderRadius: '50%' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 600 }}>鲜蛋云管家 · 在线客服</div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                  破损极速赔 · 1v1 贴心解答
                </div>
              </div>
              <ChevronRight size={16} color="var(--ink-muted)" />
            </button>

            <button
              type="button"
              className="glass-card"
              onClick={() => onOpenAfterSales('apply')}
              style={{
                padding: '16px 18px',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  background: 'var(--status-success-bg)',
                  color: 'var(--status-success)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <ShieldCheck size={19} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 600 }}>破损必赔保障 · 售后中心</div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                  7 天内自助申请 · 超期云管家暖心协商
                </div>
              </div>
              <ChevronRight size={16} color="var(--ink-muted)" />
            </button>
          </div>

          {/* Orders & Instant Claim List */}
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Package size={17} color="var(--brand-orange-deep)" />
                <h2 className="card-title">全域订单明细</h2>
              </div>
              <button
                type="button"
                className="btn-glass accent"
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => onOpenAfterSales('apply')}
              >
                进入售后中心 →
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredOrders.slice(0, 6).map((order) => {
                const ticket = tickets.find((t) => t.orderId === order.id);
                const elig = domainStore.getOrderAfterSalesEligibility(order.id);
                const canConfirm = order.status === 'pending_ship' || order.status === 'shipping';
                const canClaim = order.status === 'delivered' && (!ticket || ticket.status !== 'open');
                return (
                  <div key={order.id} className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className="chip chip-orange" style={{ fontSize: 11 }}>{ORDER_SOURCE_LABELS[order.source]}</span>
                        {order.bundleId && (
                          <span className="chip chip-success" style={{ fontSize: 11 }}>{BUNDLE_LABELS[order.bundleId]}</span>
                        )}
                        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{order.skuName}</span>
                      </div>
                      <span
                        className={`chip ${
                          order.status === 'delivered'
                            ? 'chip-success'
                            : order.status === 'shipping' || order.status === 'pending_ship'
                              ? 'chip-warning'
                              : 'chip-silent'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>

                    <div className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <span>
                        {order.storeName ? order.storeName : `送往 ${order.householdLabel}`} · {order.quantityEggs} 枚 ·{' '}
                        {order.discountAmount && order.pointsSpent ? (
                          <>
                            <span style={{ textDecoration: 'line-through', opacity: 0.72, marginRight: 4 }}>
                              原价 ¥{order.originalAmount ?? order.amount + order.discountAmount}
                            </span>
                            <strong style={{ color: 'var(--brand-orange-deep)' }}>实付 ¥{order.amount}</strong>
                          </>
                        ) : order.amount === 0 ? (
                          '蛋卡抵扣'
                        ) : (
                          `¥${order.amount}`
                        )}
                      </span>
                      <span>{order.createdAtText} · {order.id}</span>
                    </div>

                    {order.discountAmount && order.pointsSpent && (
                      <div
                        className="tabular"
                        style={{
                          padding: '7px 11px',
                          borderRadius: 12,
                          background: 'linear-gradient(135deg, rgba(255, 106, 0, 0.11) 0%, rgba(255, 163, 60, 0.08) 100%)',
                          border: '1px solid rgba(255, 106, 0, 0.22)',
                          color: 'var(--brand-orange-deep)',
                          fontSize: 12,
                          fontWeight: 600,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Sparkles size={12} /> 阳光值抵扣 -¥{order.discountAmount} · 实付 ¥{order.amount}
                        </span>
                        <span style={{ fontWeight: 500, fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                          已消耗 {order.pointsSpent} 阳光值（原价 ¥{order.originalAmount ?? order.amount + order.discountAmount}）
                        </span>
                      </div>
                    )}

                    {ticket && (
                      <div
                        style={{
                          padding: '9px 12px',
                          borderRadius: 12,
                          background: ticket.status === 'open' ? 'var(--status-danger-bg)' : 'var(--status-success-bg)',
                          color: ticket.status === 'open' ? 'var(--status-danger)' : 'var(--status-success)',
                          fontSize: 12.5,
                        }}
                      >
                        {ticket.status === 'open' ? (
                          <span>售后优先处理中：{ticket.issueLabel}（已暂停所有营销与补货提醒）</span>
                        ) : (
                          <span>
                            已结案 · {ticket.resolution?.summary}（{ticket.resolution?.resolvedBy}）
                          </span>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                      {canConfirm && (
                        <button
                          type="button"
                          className="btn-glass active"
                          style={{ padding: '6px 13px', fontSize: 12.5 }}
                          onClick={() => {
                            const res = domainStore.confirmOrderDelivered(order.id);
                            pushToast(res.message, res.ok ? 'success' : 'error');
                          }}
                        >
                          <CheckCircle2 size={13} /> 确认收货（回补家庭库存）
                        </button>
                      )}
                      {canClaim && (
                        <button
                          type="button"
                          className="btn-glass"
                          style={{ padding: '6px 13px', fontSize: 12.5 }}
                          onClick={() => {
                            if (elig?.expired) {
                              onOpenAfterSales('apply');
                            } else {
                              setClaimOrder(order);
                              setIssueType('broken_1_2');
                              setIssueDesc('开箱发现 2 枚蛋壳有轻微裂纹');
                            }
                          }}
                        >
                          <ShieldAlert size={13} /> {elig?.expired ? '超期售后 · 联系客服' : '鲜度 / 破损极速理赔'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Privacy & Permissions + Family Co-Creation */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div className="card-kicker">清晰克制 · 随时说停就停</div>
              <h2 className="card-title" style={{ marginTop: 2 }}>透明沟通与隐私许可</h2>
            </div>

            <div className="glass-subcard" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>账号级礼遇与活动提醒</div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
                  关闭后立即停止主动消息，不影响订单履约与售后服务。
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={member.marketingOptIn}
                aria-label="开关账号级营销与礼遇提醒"
                className={`ios-switch ${member.marketingOptIn ? 'on' : ''}`}
                onClick={() => {
                  const res = domainStore.togglePermission('marketing', !member.marketingOptIn);
                  pushToast(res.message, res.ok ? 'success' : 'error');
                }}
              >
                <span className="ios-switch-thumb" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>按家庭独立设置补货提醒授权</div>
              {households.map((hh) => (
                <div
                  key={hh.id}
                  className="glass-subcard"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{hh.label}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {hh.recipientName} · {hh.replenishmentAuth ? '允许在补货窗口轻问一句' : '已设为静默，不发送补货询问'}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hh.replenishmentAuth}
                    aria-label={`开关${hh.label}补货提醒授权`}
                    className={`ios-switch ${hh.replenishmentAuth ? 'on' : ''}`}
                    onClick={() => {
                      const res = domainStore.togglePermission('household', !hh.replenishmentAuth, hh.id);
                      pushToast(res.message, res.ok ? 'success' : 'error');
                    }}
                  >
                    <span className="ios-switch-thumb" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquareHeart size={17} color="var(--brand-orange-deep)" />
              <h2 className="card-title">家庭心声共创</h2>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              告诉圣迪乐产品团队您对配送时段、包装规格或早餐新品的真实想法，一经采纳即赠 200 阳光值。
            </p>

            <form onSubmit={handleSubmitNote} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(Object.keys(TOPIC_LABELS) as Array<CoCreationNote['topic']>).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`btn-glass ${topic === t ? 'active' : ''}`}
                    style={{ padding: '6px 12px', fontSize: 12.5 }}
                    onClick={() => setTopic(t)}
                  >
                    {TOPIC_LABELS[t]}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                className="glass-textarea"
                placeholder="例如：希望周末上午配送能细化到 9:00–11:00，或推出 15 枚小家庭尝鲜盒"
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--ink-secondary)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={interestNew} onChange={(e) => setInterestNew(e.target.checked)} />
                  愿意参与圣迪乐新品尝鲜共创
                </label>
                <ConnectedPillButton
                  type="submit"
                  label="提交家庭心声"
                  size="sm"
                  disabled={!noteContent.trim()}
                />
              </div>
            </form>

            {notes.length > 0 && (
              <div style={{ borderTop: '1px solid var(--glass-border-hairline)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>我的共创记录</div>
                {notes.map((n) => (
                  <div key={n.id} className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="chip chip-silent" style={{ fontSize: 11 }}>{TOPIC_LABELS[n.topic]}</span>
                      <span className={`chip ${n.status === 'adopted' ? 'chip-success' : 'chip-orange'}`} style={{ fontSize: 11 }}>
                        {n.status === 'adopted' ? (
                          <><Sparkles size={11} /> 已采纳 · +{n.pointsAwarded ?? 200} 阳光值</>
                        ) : (
                          '已送达产品团队'
                        )}
                      </span>
                    </div>
                    <div style={{ fontSize: 13.5 }}>{n.content}</div>
                    {n.adoptedReply && (
                      <div style={{ fontSize: 12.5, color: 'var(--status-success)', background: 'var(--status-success-bg)', padding: '8px 10px', borderRadius: 10 }}>
                        ✓ 圣迪乐产品团队回应：{n.adoptedReply}
                      </div>
                    )}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{n.createdAtText} · {n.householdLabel}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Welcome Egg Gift Points Redemption Modal */}
      <WelcomeEggGiftModal
        open={eggGiftModalOpen && !tourOpen && canSpendWelcomeGift}
        member={member}
        household={household}
        welcomeGift={welcomeGift}
        onClose={handleCloseEggGiftModal}
        onSuccess={(_order, message) => {
          setEggGiftModalOpen(false);
          pushToast(message, 'success');
        }}
        onError={(message) => {
          pushToast(message, 'error');
        }}
      />

      {/* Instant Service Claim Modal */}
      <AnimatePresence>
        {claimOrder && (
          <motion.div
            key="claim-backdrop"
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setClaimOrder(null)}
          >
            <motion.div
              key="claim-panel"
              className="modal-panel"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="鲜度与破损极速理赔"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div className="card-kicker tabular">订单 {claimOrder.id} · {claimOrder.householdLabel}</div>
                  <h3 className="card-title" style={{ marginTop: 2 }}>鲜度 / 破损极速理赔</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setClaimOrder(null)}
                  aria-label="关闭弹窗"
                  style={{ border: 'none', background: 'rgba(28,25,23,0.06)', width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center' }}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmitClaim} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 7 }}>选择遇到的问题</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(Object.keys(ISSUE_LABELS) as IssueType[]).map((it) => (
                      <button
                        key={it}
                        type="button"
                        className={`btn-glass ${issueType === it ? 'active' : ''}`}
                        style={{ padding: '7px 12px', fontSize: 12.5 }}
                        onClick={() => setIssueType(it)}
                      >
                        {ISSUE_LABELS[it]}
                      </button>
                    ))}
                  </div>
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                  <span className="muted">简要说明</span>
                  <textarea
                    rows={3}
                    className="glass-textarea"
                    value={issueDesc}
                    onChange={(e) => setIssueDesc(e.target.value)}
                  />
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: 'var(--ink-secondary)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={photoAttached} onChange={(e) => setPhotoAttached(e.target.checked)} />
                  已附开箱实拍照片（极速通道免等待审核）
                </label>

                <div className="glass-subcard" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  提交后系统将立刻把您的售后置顶处理，并自动暂停该家庭的一切补货与营销提醒，直至问题圆满解决。
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                  <ConnectedPillButton type="submit" label="提交极速理赔" size="sm" />
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
