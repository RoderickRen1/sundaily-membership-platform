import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Gift,
  MessageSquareHeart,
  Package,
  ShieldAlert,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  BUNDLE_LABELS,
  domainStore,
  isCardInRenewalWindow,
  ORDER_SOURCE_LABELS,
  ORDER_STATUS_LABELS,
  TICKET_SOURCE_LABELS,
  TOPIC_LABELS,
  type ResolutionAction,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { SegmentedGlass } from '../../components/SegmentedGlass';

type FulfillmentTab = 'orders' | 'cards' | 'service';

const RESOLUTION_OPTIONS: Array<{ action: ResolutionAction; label: string; defaultSummary: string }> = [
  { action: 'instant_refund', label: '破损按枚极速退款', defaultSummary: '已按破损枚数极速赔付 ¥12.00 至原账户。' },
  { action: 'resend_box', label: '免费冷链补发一盒', defaultSummary: '已免费安排顺丰冷链补发一盒鲜蛋。' },
  { action: 'coupon_care', label: '发放鲜蛋关怀礼券', defaultSummary: '已发放一张鲜蛋无门槛关怀礼券至会员账户。' },
];

export function FulfillmentPage() {
  const state = useDomainState();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<FulfillmentTab>('orders');

  const [resolutionMap, setResolutionMap] = useState<Record<string, ResolutionAction>>({});
  const [summaryMap, setSummaryMap] = useState<Record<string, string>>({});
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  const pendingCount = state.orders.filter((o) => o.status === 'pending_ship' || o.status === 'shipping').length;
  const visibleCards = state.cards.filter((c) => c.status !== 'unactivated');
  const openTickets = state.serviceTickets.filter((t) => t.status === 'open');
  const openNotes = state.coCreationNotes.filter((n) => n.status === 'submitted');

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">蛋卡、订单与售后工单台</h1>
          <p className="page-subtitle">发货签收自动回补 C 端家庭库存，售后结案即时解禁静默，心声采纳自动到账阳光值。</p>
        </div>

        <SegmentedGlass
          layoutId="fulfillment-page-tabs"
          ariaLabel="履约台模块切换"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'orders', label: `订单履约 (${pendingCount} 待完成)`, icon: <Package size={14} /> },
            { value: 'cards', label: `蛋卡全周期 (${visibleCards.length})`, icon: <CreditCard size={14} /> },
            { value: 'service', label: `售后与心声 (${openTickets.length + openNotes.length})`, icon: <ShieldAlert size={14} /> },
          ]}
        />
      </div>

      <div data-tour="b-fulfillment-tabs">

      {/* Tab 1: Order Fulfillment */}
      {tab === 'orders' && (
        <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 className="card-title">全部家庭订单履约队列</h2>
            <span className="chip chip-silent tabular">共 {state.orders.length} 笔</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {state.orders.slice(0, 12).map((order) => {
              const member = state.members.find((m) => m.id === order.memberId);
              return (
                <div
                  key={order.id}
                  className="glass-subcard"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1, minWidth: 230 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="chip chip-orange" style={{ fontSize: 11 }}>{ORDER_SOURCE_LABELS[order.source]}</span>
                      {order.bundleId && (
                        <span className="chip chip-success" style={{ fontSize: 11 }}>{BUNDLE_LABELS[order.bundleId]}</span>
                      )}
                      <span style={{ fontSize: 14, fontWeight: 600 }}>
                        {member?.name} · {order.householdLabel} · {order.skuName}
                      </span>
                      <span
                        className={`chip ${
                          order.status === 'delivered'
                            ? 'chip-success'
                            : order.status === 'shipping'
                              ? 'chip-warning'
                              : 'chip-orange'
                        }`}
                        style={{ fontSize: 11 }}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>
                    <div className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      订单 {order.id} · {order.quantityEggs} 枚 ·{' '}
                      {order.discountAmount && order.pointsSpent ? (
                        <>
                          原价 ¥{order.originalAmount ?? order.amount + order.discountAmount} ·{' '}
                          <strong style={{ color: 'var(--brand-orange-deep)' }}>
                            阳光值抵扣 -¥{order.discountAmount} · 实付 ¥{order.amount}
                          </strong>
                        </>
                      ) : order.amount === 0 ? (
                        '蛋卡抵扣'
                      ) : (
                        `¥${order.amount}`
                      )}{' '}
                      · {order.deliverySlot} · {order.createdAtText}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {order.status === 'pending_ship' && (
                      <button
                        type="button"
                        className="btn-glass active"
                        style={{ padding: '7px 14px', fontSize: 12.5 }}
                        onClick={() => {
                          const res = domainStore.adminShipOrder(order.id);
                          pushToast(res.message, res.ok ? 'success' : 'error');
                        }}
                      >
                        <Truck size={14} /> 冷链发出
                      </button>
                    )}
                    {order.status === 'shipping' && (
                      <button
                        type="button"
                        className="btn-glass active"
                        style={{ padding: '7px 14px', fontSize: 12.5 }}
                        onClick={() => {
                          const res = domainStore.adminMarkOrderDelivered(order.id);
                          pushToast(res.message, res.ok ? 'success' : 'error');
                        }}
                      >
                        <CheckCircle2 size={14} /> 确认送达签收（自动回补库存）
                      </button>
                    )}
                    {order.status === 'delivered' && (
                      <span className="chip chip-success" style={{ fontSize: 12 }}>
                        <CheckCircle2 size={12} /> 已签收并入账
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab 2: Egg Card Lifecycle */}
      {tab === 'cards' && (
        <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div className="card-kicker">激活、兑换、转赠与 11–12 期续卡预警</div>
              <h2 className="card-title" style={{ marginTop: 2 }}>蛋卡全周期看板</h2>
            </div>
            <span className="chip chip-orange tabular">有效与流转中 {visibleCards.length} 张</span>
          </div>

          <div className="grid-2" style={{ gap: 14 }}>
            {visibleCards.map((card) => {
              const member = state.members.find((m) => m.id === card.memberId);
              const inRenewal = isCardInRenewalWindow(card, state.currentDay);
              const memberHasOpenTicket = state.serviceTickets.some((t) => t.memberId === card.memberId && t.status === 'open');
              const pct = Math.round((card.redeemedPeriods / Math.max(1, card.totalPeriods)) * 100);

              return (
                <div key={card.id} className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div className="tabular" style={{ fontSize: 12, color: '#9D7B46', fontWeight: 600 }}>
                        SDL-{card.cardNumber.replace(/\s+/g, '-')} · 持卡人：{member?.name}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{card.title}</div>
                    </div>
                    <span
                      className={`chip ${
                        card.status === 'gifted'
                          ? 'chip-orange'
                          : inRenewal
                            ? 'chip-warning'
                            : 'chip-success'
                      }`}
                    >
                      {card.status === 'gifted'
                        ? '已转赠待领'
                        : inRenewal
                          ? '11–12 期续卡窗'
                          : card.renewalOfferSent
                            ? '已发续卡礼'
                            : '履约正常'}
                    </span>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                      <span className="muted">已兑期数进度</span>
                      <strong className="tabular">{card.redeemedPeriods} / {card.totalPeriods} 期</strong>
                    </div>
                    <div style={{ height: 8, borderRadius: 999, background: 'rgba(28,25,23,0.08)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--brand-orange)', borderRadius: 999 }} />
                    </div>
                  </div>

                  {card.giftInfo && (
                    <div style={{ padding: '8px 10px', borderRadius: 12, background: 'rgba(255,106,0,0.07)', fontSize: 12.5 }}>
                      <Gift size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                      <strong>{card.giftInfo.fromName}</strong> 赠予 <strong>{card.giftInfo.toName}</strong>：“{card.giftInfo.blessing}”
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                    <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      有效期至 {card.expiresAt}
                    </span>

                    {inRenewal && (
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {memberHasOpenTicket && (
                          <button
                            type="button"
                            className="btn-glass"
                            style={{ padding: '6px 11px', fontSize: 12, color: 'var(--status-danger)' }}
                            onClick={() => setTab('service')}
                          >
                            先去结案售后
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-glass active"
                          style={{ padding: '7px 14px', fontSize: 12.5 }}
                          onClick={() => {
                            const res = domainStore.adminSendCardRenewalOffer(card.id);
                            pushToast(res.message, res.ok ? 'success' : 'error');
                          }}
                        >
                          <Sparkles size={13} /> 推送老客续卡礼遇
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab 3: Service Tickets & Co-Creation Pool */}
      {tab === 'service' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Service Tickets */}
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={17} color="var(--status-danger)" />
                <h2 className="card-title">极速售后工单</h2>
              </div>
              <span className={`chip ${openTickets.length > 0 ? 'chip-danger' : 'chip-success'} tabular`}>
                {openTickets.length} 单待处理
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {state.serviceTickets.map((ticket) => {
                const member = state.members.find((m) => m.id === ticket.memberId);
                const selectedAction = resolutionMap[ticket.id] ?? 'instant_refund';
                const currentSummary =
                  summaryMap[ticket.id] ??
                  RESOLUTION_OPTIONS.find((r) => r.action === selectedAction)!.defaultSummary;

                return (
                  <div
                    key={ticket.id}
                    className="glass-subcard"
                    style={{
                      borderColor: ticket.status === 'open' ? 'rgba(200, 62, 55, 0.32)' : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className={`chip ${ticket.status === 'open' ? 'chip-danger' : 'chip-success'}`}>
                          {ticket.status === 'open' ? 'P0 待理赔 · 触达已静默' : '已结案'}
                        </span>
                        {ticket.sourceChannel && (
                          <span className="chip chip-orange" style={{ fontSize: 11 }}>
                            {TICKET_SOURCE_LABELS[ticket.sourceChannel]}
                          </span>
                        )}
                        <span style={{ fontSize: 14.5, fontWeight: 600 }}>
                          {member?.name} · {ticket.householdLabel} · {ticket.issueLabel}
                        </span>
                      </div>
                      <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {ticket.id} · 订单 {ticket.orderId} · {ticket.createdAtText}
                      </span>
                    </div>

                    <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>会员反馈：{ticket.description}</div>

                    {ticket.status === 'open' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6, borderTop: '1px solid var(--glass-border-hairline)' }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {RESOLUTION_OPTIONS.map((opt) => (
                            <button
                              key={opt.action}
                              type="button"
                              className={`btn-glass ${selectedAction === opt.action ? 'active' : ''}`}
                              style={{ padding: '6px 12px', fontSize: 12.5 }}
                              onClick={() => {
                                setResolutionMap((prev) => ({ ...prev, [ticket.id]: opt.action }));
                                setSummaryMap((prev) => ({ ...prev, [ticket.id]: opt.defaultSummary }));
                              }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          <input
                            className="glass-input"
                            style={{ flex: 1, minWidth: 220 }}
                            value={currentSummary}
                            onChange={(e) => setSummaryMap((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                          />
                          <button
                            type="button"
                            className="btn-glass active"
                            onClick={() => {
                              const res = domainStore.adminResolveTicket(ticket.id, selectedAction, currentSummary);
                              pushToast(res.message, res.ok ? 'success' : 'error');
                            }}
                          >
                            <CheckCircle2 size={14} /> 确认处理并通知会员
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ fontSize: 12.5, color: 'var(--status-success)', background: 'var(--status-success-bg)', padding: '9px 12px', borderRadius: 12 }}>
                          处理结果：{ticket.resolution?.summary}（{ticket.resolution?.resolvedBy} · {ticket.resolution?.resolvedAtText}）
                        </div>
                        {ticket.rating && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
                            <span style={{ color: '#FF6A00', fontWeight: 600, letterSpacing: '0.06em' }}>
                              {'★'.repeat(ticket.rating)}{'☆'.repeat(5 - ticket.rating)}
                            </span>
                            {ticket.ratingTags?.map((tg) => (
                              <span key={tg} className="chip chip-orange" style={{ fontSize: 11 }}>{tg}</span>
                            ))}
                            {ticket.ratingComment && (
                              <span className="muted">“{ticket.ratingComment}”</span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Family Co-Creation Demand Pool */}
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageSquareHeart size={17} color="var(--brand-orange-deep)" />
                <h2 className="card-title">家庭心声需求洞察池</h2>
              </div>
              <span className="chip chip-orange tabular">{openNotes.length} 条待采纳</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {state.coCreationNotes.map((note) => {
                const replyText =
                  replyMap[note.id] ?? '感谢您的真诚建议！圣迪乐产品团队已纳入近期体验优化清单，赠您 200 阳光值。';
                return (
                  <div key={note.id} className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="chip chip-silent" style={{ fontSize: 11 }}>{TOPIC_LABELS[note.topic]}</span>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{note.memberName} · {note.householdLabel}</span>
                      </div>
                      <span className={`chip ${note.status === 'adopted' ? 'chip-success' : 'chip-orange'}`} style={{ fontSize: 11 }}>
                        {note.status === 'adopted' ? '已采纳 · +200 阳光值' : '待评审'}
                      </span>
                    </div>

                    <div style={{ fontSize: 13.5 }}>{note.content}</div>

                    {note.status === 'submitted' ? (
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                        <input
                          className="glass-input"
                          style={{ flex: 1, minWidth: 220 }}
                          value={replyText}
                          onChange={(e) => setReplyMap((prev) => ({ ...prev, [note.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="btn-glass active"
                          onClick={() => {
                            const res = domainStore.adminAdoptCoCreationNote(note.id, replyText);
                            pushToast(res.message, res.ok ? 'success' : 'error');
                          }}
                        >
                          <Sparkles size={14} /> 采纳并赠送 200 阳光值
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12.5, color: 'var(--status-success)' }}>
                        已回复：{note.adoptedReply}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
      </div>
    </div>
  );
}
