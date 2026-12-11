import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Filter,
  Headphones,
  Search,
  ShieldAlert,
  Star,
  Store,
  X,
} from 'lucide-react';
import {
  BUNDLE_LABELS,
  CHILDREN_SKU_ID,
  domainStore,
  ISSUE_LABELS,
  LOWER_CHOLESTEROL_SKU_ID,
  ORDER_SOURCE_LABELS,
  SERVICE_RATING_TAGS,
  TICKET_SOURCE_LABELS,
  type IssueType,
  type Order,
  type OrderChannelType,
  type ServiceRatingScore,
  type ServiceTicket,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { SegmentedGlass } from '../../components/SegmentedGlass';
import { ConnectedPillButton } from '../../components/ConnectedPillButton';
import { SPRING_SHEET } from '../../styles/motion';

export type AfterSalesTab = 'apply' | 'processing' | 'completed' | 'pending_rating';

interface AfterSalesCenterProps {
  initialTab?: AfterSalesTab;
  onBackAccount: () => void;
  onOpenCustomerService: (initialOrderId?: string) => void;
}

export function getOrderThumbnail(skuId: string): string {
  if (skuId === CHILDREN_SKU_ID) return './assets/card-sunrise-flatlay.webp';
  if (skuId === LOWER_CHOLESTEROL_SKU_ID) return './assets/trace-lab-yolk.webp';
  return './assets/hero-egg.webp';
}

export function AfterSalesCenter({
  initialTab = 'apply',
  onBackAccount,
  onOpenCustomerService,
}: AfterSalesCenterProps) {
  useDomainState();
  const { pushToast } = useToast();

  const [channel, setChannel] = useState<OrderChannelType>('online');
  const [tab, setTab] = useState<AfterSalesTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [windowFilter, setWindowFilter] = useState<'all' | 'eligible' | 'expired'>('all');

  // Modals
  const [applyOrder, setApplyOrder] = useState<Order | null>(null);
  const [issueType, setIssueType] = useState<IssueType>('broken_1_2');
  const [issueDesc, setIssueDesc] = useState('开箱发现 2 枚蛋壳有轻微裂纹，其余鲜蛋完好');
  const [photoCrack, setPhotoCrack] = useState(true);
  const [photoBox, setPhotoBox] = useState(true);

  const [overdueModal, setOverdueModal] = useState<{
    order: Order;
    deadlineText: string;
  } | null>(null);

  const [ratingTicket, setRatingTicket] = useState<ServiceTicket | null>(null);
  const [ratingScore, setRatingScore] = useState<ServiceRatingScore>(5);
  const [ratingTags, setRatingTags] = useState<string[]>(['响应迅速', '理赔爽快']);
  const [ratingComment, setRatingComment] = useState('');

  const allOrders = domainStore.getMemberOrders();
  const allTickets = domainStore.getMemberTickets();

  const orderMap = useMemo(() => new Map(allOrders.map((o) => [o.id, o])), [allOrders]);

  const channelOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allOrders.filter((order) => {
      const elig = domainStore.getOrderAfterSalesEligibility(order.id);
      if (!elig || elig.channelType !== channel) return false;
      if (order.status === 'cancelled' || order.status === 'refunded') return false;
      if (windowFilter === 'eligible' && !elig.eligibleForSelfService) return false;
      if (windowFilter === 'expired' && !elig.expired) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.skuName.toLowerCase().includes(q) ||
        (order.storeName?.toLowerCase().includes(q) ?? false) ||
        order.householdLabel.toLowerCase().includes(q)
      );
    });
  }, [allOrders, channel, searchQuery, windowFilter]);

  const channelTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTickets.filter((ticket) => {
      const order = orderMap.get(ticket.orderId);
      const elig = domainStore.getOrderAfterSalesEligibility(ticket.orderId);
      if (elig && elig.channelType !== channel) return false;
      if (!q) return true;
      return (
        ticket.orderId.toLowerCase().includes(q) ||
        ticket.issueLabel.toLowerCase().includes(q) ||
        (order?.skuName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allTickets, orderMap, channel, searchQuery]);

  const openTickets = channelTickets.filter((t) => t.status === 'open');
  const resolvedTickets = channelTickets.filter((t) => t.status === 'resolved');
  const pendingRatingTickets = resolvedTickets.filter((t) => t.rating === undefined);

  const handleClickApply = (order: Order) => {
    const elig = domainStore.getOrderAfterSalesEligibility(order.id);
    if (!elig) return;
    if (elig.expired) {
      setOverdueModal({
        order,
        deadlineText: elig.deadlineText ?? '签收后 7 天内',
      });
      return;
    }
    if (!elig.eligibleForSelfService) {
      pushToast('该订单尚未签收，如有配送延迟可直接联系在线客服协助。', 'info');
      onOpenCustomerService(order.id);
      return;
    }
    setApplyOrder(order);
    setIssueType('broken_1_2');
    setIssueDesc('开箱发现 2 枚蛋壳有轻微裂纹，其余鲜蛋完好');
  };

  const handleSubmitClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyOrder) return;
    const photos = [
      photoCrack ? '开箱裂纹实拍' : '',
      photoBox ? '冷链冰袋与外箱' : '',
    ].filter(Boolean);
    const fullDesc = photos.length
      ? `${issueDesc.trim() || ISSUE_LABELS[issueType]}（已附：${photos.join('、')}）`
      : issueDesc.trim() || ISSUE_LABELS[issueType];
    const res = domainStore.createServiceTicket(applyOrder.id, issueType, fullDesc);
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) {
      setApplyOrder(null);
      setTab('processing');
    }
  };

  const handleSubmitRating = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTicket) return;
    const res = domainStore.submitServiceRating(ratingTicket.id, ratingScore, ratingTags, ratingComment);
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) {
      setRatingTicket(null);
      setRatingComment('');
      setTab('completed');
    }
  };

  const toggleRatingTag = (tag: string) => {
    setRatingTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Sam's-inspired Warm Glass Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn-glass"
          style={{ padding: '7px 14px', fontSize: 13 }}
          onClick={onBackAccount}
        >
          <ArrowLeft size={14} /> 返回我的
        </button>

        <SegmentedGlass
          layoutId="aftersales-channel"
          ariaLabel="售后渠道切换"
          value={channel}
          onChange={setChannel}
          options={[
            { value: 'online', label: '网购售后单' },
            { value: 'offline_store', label: '线下商超售后单', icon: <Store size={13} /> },
          ]}
        />

        <button
          type="button"
          className="btn-glass accent"
          style={{ padding: '7px 13px', fontSize: 12.5 }}
          onClick={() => onOpenCustomerService()}
        >
          <Headphones size={14} /> 联系在线客服
        </button>
      </div>

      {/* 4-Status Tab Bar + Search */}
      <section className="glass-card" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <SegmentedGlass
            layoutId="aftersales-tab"
            ariaLabel="售后状态筛选"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'apply', label: `申请 (${channelOrders.length})` },
              { value: 'processing', label: `处理中 (${openTickets.length})` },
              { value: 'completed', label: `已完成 (${resolvedTickets.length})` },
              { value: 'pending_rating', label: `待评价 (${pendingRatingTickets.length})` },
            ]}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 220, maxWidth: 360 }}>
            <div className="glass-input-wrap" style={{ flex: 1, padding: '4px 12px' }}>
              <Search size={15} color="var(--ink-muted)" style={{ flexShrink: 0 }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="请输入订单号 / 商品名称"
                aria-label="搜索售后订单"
                style={{ fontSize: 13, padding: '5px 0' }}
              />
            </div>
            <button
              type="button"
              className={`btn-glass ${showFilter ? 'active' : ''}`}
              style={{ padding: '8px 11px' }}
              aria-label="展开时效筛选"
              onClick={() => setShowFilter((v) => !v)}
            >
              <Filter size={14} />
            </button>
          </div>
        </div>

        {showFilter && tab === 'apply' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid var(--glass-border-hairline)' }}>
            {([
              { id: 'all', label: '全部时效' },
              { id: 'eligible', label: '自助售后期内' },
              { id: 'expired', label: '已超自助期' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`btn-glass ${windowFilter === item.id ? 'active' : ''}`}
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => setWindowFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Tab 1: Apply */}
      {tab === 'apply' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {channelOrders.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: 36, color: 'var(--ink-secondary)' }}>
              当前渠道下暂无匹配订单，如有疑问可点击右上角联系在线客服。
            </div>
          ) : (
            channelOrders.map((order) => {
              const elig = domainStore.getOrderAfterSalesEligibility(order.id)!;
              const openTicket = allTickets.find((t) => t.orderId === order.id && t.status === 'open');
              const is48h = elig.statusBadgeText.includes('48h');
              return (
                <article key={order.id} className="glass-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="tabular" style={{ fontSize: 13, fontWeight: 600 }}>订单号 {order.id}</span>
                      <span className="chip chip-orange" style={{ fontSize: 11 }}>{ORDER_SOURCE_LABELS[order.source]}</span>
                      {order.bundleId && (
                        <span className="chip chip-success" style={{ fontSize: 11 }}>{BUNDLE_LABELS[order.bundleId]}</span>
                      )}
                    </div>
                    <span
                      className={`chip ${
                        elig.expired
                          ? 'chip-silent'
                          : is48h
                            ? 'chip-success'
                            : elig.eligibleForSelfService
                              ? 'chip-orange'
                              : 'chip-warning'
                      }`}
                    >
                      {elig.statusBadgeText}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <img
                      src={getOrderThumbnail(order.skuId)}
                      alt={order.skuName}
                      style={{ width: 68, height: 68, borderRadius: 14, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.9)', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <div style={{ fontSize: 15, fontWeight: 600 }}>{order.skuName}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                        {order.storeName ? order.storeName : `送往 ${order.householdLabel} · ${order.deliverySlot}`}
                      </div>
                      {elig.deadlineText && (
                        <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                          自助售后截止：{elig.deadlineText}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>共 {order.quantityEggs} 枚</div>
                      <div className="tabular" style={{ fontSize: 17, fontWeight: 600, marginTop: 2 }}>
                        {order.amount === 0 ? '蛋卡抵扣' : `¥${order.amount.toFixed(2)}`}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 10, borderTop: '1px solid var(--glass-border-hairline)', flexWrap: 'wrap' }}>
                    <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      下单时间 {order.createdAtText}
                    </span>
                    {openTicket ? (
                      <button
                        type="button"
                        className="btn-glass accent"
                        style={{ padding: '7px 14px', fontSize: 12.5 }}
                        onClick={() => setTab('processing')}
                      >
                        售后处理中 · 查看进度
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-glass"
                        style={{ padding: '7px 16px', fontSize: 13, borderColor: 'rgba(255, 106, 0, 0.34)', color: 'var(--brand-orange-deep)' }}
                        onClick={() => handleClickApply(order)}
                      >
                        申请售后
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Processing */}
      {tab === 'processing' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {openTickets.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: 36, color: 'var(--ink-secondary)' }}>
              当前没有处理中的售后工单。
            </div>
          ) : (
            openTickets.map((ticket) => {
              const order = orderMap.get(ticket.orderId);
              return (
                <article key={ticket.id} className="glass-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="chip chip-danger">P0 专员加急处理中</span>
                      {ticket.sourceChannel && (
                        <span className="chip chip-orange" style={{ fontSize: 11 }}>
                          {TICKET_SOURCE_LABELS[ticket.sourceChannel]}
                        </span>
                      )}
                      <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>工单 {ticket.id}</span>
                    </div>
                    <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{ticket.createdAtText}</span>
                  </div>

                  <div style={{ fontSize: 15, fontWeight: 600 }}>
                    {order?.skuName ?? '圣迪乐鲜蛋'} · {ticket.issueLabel}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>{ticket.description}</div>

                  {/* Progress Track */}
                  <div className="glass-subcard" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
                    <span style={{ color: 'var(--status-success)', fontWeight: 600 }}>✓ 已提交申请</span>
                    <span style={{ color: 'var(--brand-orange-deep)', fontWeight: 600 }}>● 专员优先核实（已静默补货打扰）</span>
                    <span className="muted">○ 即将赔付 / 补发</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn-glass"
                      style={{ padding: '7px 14px', fontSize: 12.5 }}
                      onClick={() => onOpenCustomerService(ticket.orderId)}
                    >
                      <Headphones size={13} /> 联系客服催办
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3 & Tab 4: Completed / Pending Rating */}
      {(tab === 'completed' || tab === 'pending_rating') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(tab === 'pending_rating' ? pendingRatingTickets : resolvedTickets).length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: 36, color: 'var(--ink-secondary)' }}>
              {tab === 'pending_rating' ? '所有已结案售后均已完成评价，感谢您的反馈！' : '当前渠道暂无已完成的售后记录。'}
            </div>
          ) : (
            (tab === 'pending_rating' ? pendingRatingTickets : resolvedTickets).map((ticket) => {
              const order = orderMap.get(ticket.orderId);
              return (
                <article key={ticket.id} className="glass-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="chip chip-success">
                        <CheckCircle2 size={12} /> 已结案
                      </span>
                      {ticket.sourceChannel && (
                        <span className="chip chip-silent" style={{ fontSize: 11 }}>
                          {TICKET_SOURCE_LABELS[ticket.sourceChannel]}
                        </span>
                      )}
                      <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>订单 {ticket.orderId}</span>
                    </div>
                    <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      {ticket.resolution?.resolvedAtText ?? ticket.createdAtText}
                    </span>
                  </div>

                  <div style={{ fontSize: 15, fontWeight: 600 }}>
                    {order?.skuName ?? '圣迪乐鲜蛋'} · {ticket.issueLabel}
                  </div>

                  {ticket.resolution && (
                    <div style={{ padding: '10px 12px', borderRadius: 14, background: 'var(--status-success-bg)', color: 'var(--status-success)', fontSize: 13 }}>
                      处理结果：{ticket.resolution.summary}（{ticket.resolution.resolvedBy}）
                    </div>
                  )}

                  {ticket.rating ? (
                    <div className="glass-subcard" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ color: '#FF6A00', fontWeight: 600, letterSpacing: '0.08em' }}>
                          {'★'.repeat(ticket.rating)}{'☆'.repeat(5 - ticket.rating)}
                        </span>
                        {ticket.ratingTags?.map((tg) => (
                          <span key={tg} className="chip chip-orange" style={{ fontSize: 11 }}>{tg}</span>
                        ))}
                        {ticket.ratingComment && (
                          <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>“{ticket.ratingComment}”</span>
                        )}
                      </div>
                      <span className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{ticket.ratedAtText}</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn-glass active"
                        style={{ padding: '8px 18px', fontSize: 13, background: 'var(--brand-orange)', borderColor: 'var(--brand-orange)' }}
                        onClick={() => {
                          setRatingTicket(ticket);
                          setRatingScore(5);
                          setRatingTags(['响应迅速', '理赔爽快']);
                          setRatingComment('');
                        }}
                      >
                        <Star size={14} /> 去评价
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Branch A: Express Self-Service Claim Modal */}
      <AnimatePresence>
        {applyOrder && (
          <motion.div
            key="as-claim-bg"
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setApplyOrder(null)}
          >
            <motion.div
              key="as-claim-panel"
              className="modal-panel"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="极速售后申请单"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div className="card-kicker tabular">订单 {applyOrder.id} · 自助售后期内</div>
                  <h3 className="card-title" style={{ marginTop: 2 }}>极速破损 / 鲜度理赔</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setApplyOrder(null)}
                  aria-label="关闭弹窗"
                  style={{ border: 'none', background: 'rgba(28,25,23,0.06)', width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center' }}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmitClaim} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 7 }}>选择问题类型</div>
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

                <div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 7 }}>现场照片凭证（免等待极速通道）</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <label className="glass-subcard" style={{ padding: '8px 12px', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
                      <input type="checkbox" checked={photoCrack} onChange={(e) => setPhotoCrack(e.target.checked)} />
                      开箱裂纹实拍
                    </label>
                    <label className="glass-subcard" style={{ padding: '8px 12px', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
                      <input type="checkbox" checked={photoBox} onChange={(e) => setPhotoBox(e.target.checked)} />
                      冷链冰袋与外箱
                    </label>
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

                <div className="glass-subcard" style={{ fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <ShieldAlert size={15} color="var(--brand-orange-deep)" style={{ flexShrink: 0 }} />
                  <span>提交后自动置顶处理，并立即暂停该家庭所有补货与营销提醒。</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                  <ConnectedPillButton type="submit" label="提交极速售后" size="sm" />
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Branch B: Overdue Warm Glass Dialog (Image #3 faithful warm-glass translation) */}
      <AnimatePresence>
        {overdueModal && (
          <motion.div
            key="as-overdue-bg"
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setOverdueModal(null)}
          >
            <motion.div
              key="as-overdue-panel"
              className="overdue-dialog"
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              role="alertdialog"
              aria-label="订单自助售后申请时效提示"
            >
              <div style={{ padding: '26px 24px 22px' }}>
                <div style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.55, color: 'var(--ink-primary)' }}>
                  抱歉，订单自助售后申请时效已过，如有疑问，请联系在线客服
                </div>
                <div className="tabular" style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 12 }}>
                  售后时效为 {overdueModal.deadlineText} 前
                </div>
              </div>
              <div className="overdue-dialog-actions">
                <button
                  type="button"
                  className="overdue-dialog-btn"
                  onClick={() => setOverdueModal(null)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="overdue-dialog-btn primary"
                  onClick={() => {
                    const targetOrderId = overdueModal.order.id;
                    setOverdueModal(null);
                    onOpenCustomerService(targetOrderId);
                  }}
                >
                  联系客服
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Service Rating Modal */}
      <AnimatePresence>
        {ratingTicket && (
          <motion.div
            key="as-rate-bg"
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setRatingTicket(null)}
          >
            <motion.div
              key="as-rate-panel"
              className="modal-panel"
              style={{ maxWidth: 440 }}
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="售后体验评价"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div className="card-kicker tabular">工单 {ratingTicket.id}</div>
                  <h3 className="card-title" style={{ marginTop: 2 }}>本次售后处理还满意吗？</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRatingTicket(null)}
                  aria-label="关闭评价弹窗"
                  style={{ border: 'none', background: 'rgba(28,25,23,0.06)', width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center' }}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmitRating} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, padding: '8px 0' }}>
                  {([1, 2, 3, 4, 5] as ServiceRatingScore[]).map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingScore(star)}
                      aria-label={`${star} 星`}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        fontSize: 32,
                        color: star <= ratingScore ? '#FF6A00' : 'rgba(168,161,153,0.45)',
                        padding: 2,
                      }}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {SERVICE_RATING_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`btn-glass ${ratingTags.includes(tag) ? 'active' : ''}`}
                      style={{ padding: '6px 12px', fontSize: 12.5 }}
                      onClick={() => toggleRatingTag(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  className="glass-textarea"
                  placeholder="补充一句给圣迪乐客服团队的建议或鼓励（选填）"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <ConnectedPillButton type="submit" label="提交星级评价" size="sm" />
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
