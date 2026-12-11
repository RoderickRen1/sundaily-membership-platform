import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CreditCard,
  Crown,
  FileText,
  Send,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';
import {
  domainStore,
  EGG_CARD_PRODUCT,
  ORDER_STATUS_LABELS,
  TIER_LABELS,
  TRACE_BATCHES,
  type IssueType,
  type Order,
} from '../domain';
import { useDomainState } from '../hooks/useDomain';
import { useToast } from './ToastProvider';
import { BrandLogo } from './BrandLogo';
import { getOrderThumbnail } from '../pages/consumer/AfterSalesCenter';
import { SPRING_SHEET } from '../styles/motion';
import type { AppRoute } from './Topbar';

interface CustomerServiceDrawerProps {
  open: boolean;
  initialOrderId?: string | null;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
}

const ESCALATION_REASONS: Array<{ label: string; issueType: IssueType }> = [
  { label: '破损关怀补赔', issueType: 'broken_1_2' },
  { label: '鲜度核查', issueType: 'freshness' },
  { label: '包装与配送反馈', issueType: 'delivery_delay' },
  { label: '超期关怀协商', issueType: 'other' },
];

export function CustomerServiceDrawer({
  open,
  initialOrderId,
  onClose,
  onNavigate,
}: CustomerServiceDrawerProps) {
  useDomainState();
  const { pushToast } = useToast();

  const member = domainStore.getCurrentMember();
  const orders = domainStore.getMemberOrders();
  const tickets = domainStore.getMemberTickets();
  const messages = domainStore.getMemberChatMessages();

  const [inputText, setInputText] = useState('');
  const [showOrderPicker, setShowOrderPicker] = useState(true);
  const [expandAllOrders, setExpandAllOrders] = useState(false);
  const [escalateReasonIdx, setEscalateReasonIdx] = useState(0);
  const [handledInitialOrder, setHandledInitialOrder] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const orderMap = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);

  // Ensure initial welcome message exists when opened
  useEffect(() => {
    if (!open) return;
    if (domainStore.getMemberChatMessages().length === 0) {
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `您好 ${member.name}，我是圣迪乐鲜蛋云管家。破损理赔、冷链查询、蛋卡预约或超期订单关怀都可以直接告诉我。`,
      });
    }
  }, [open, member.id, member.name]);

  // Handle auto-attached order when jumped from overdue dialog or ticket card
  useEffect(() => {
    if (!open) {
      setHandledInitialOrder(null);
      return;
    }
    if (initialOrderId && initialOrderId !== handledInitialOrder) {
      setHandledInitialOrder(initialOrderId);
      sendOrderIntoChat(initialOrderId);
    }
  }, [open, initialOrderId, handledInitialOrder]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 120);
    }
  }, [open, messages.length]);

  const sendOrderIntoChat = (orderId: string) => {
    const order = domainStore.getMemberOrders().find((o) => o.id === orderId);
    if (!order) return;
    const elig = domainStore.getOrderAfterSalesEligibility(order.id);
    const existingOpen = domainStore.getMemberTickets().find((t) => t.orderId === order.id && t.status === 'open');

    domainStore.appendCustomerChatMessage({
      sender: 'user',
      text: `咨询订单 ${order.id}（${order.skuName}）`,
      attachedOrderId: order.id,
    });

    if (existingOpen) {
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `已查到订单 ${order.id} 的在办工单（${existingOpen.id} · ${existingOpen.issueLabel}），当前为 P0 优先处理状态，且系统已自动暂停该家庭补货与营销提醒，专员核实后将立刻赔付或补发。`,
        quickAction: 'view_aftersales',
      });
    } else if (elig?.expired) {
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `已收到您发来的订单 ${order.id}。虽然这笔订单已超过自助售后期，但只要是圣迪乐鲜蛋的体验问题，我们都很重视。您可以直接点下方按钮，我为您走人工关怀通道加急转给专员处理。`,
        attachedOrderId: order.id,
        quickAction: 'escalate_overdue',
      });
    } else {
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `已查到订单 ${order.id}（${ORDER_STATUS_LABELS[order.status]}），当前在自助售后保障期内。如遇到蛋壳破损或鲜度问题，可直接点击下方按钮提交极速售后申请。`,
        attachedOrderId: order.id,
        quickAction: 'escalate_overdue',
      });
    }
    setShowOrderPicker(false);
  };

  const handleEscalateOrder = (orderId: string) => {
    const chosen = ESCALATION_REASONS[escalateReasonIdx] ?? ESCALATION_REASONS[0];
    const res = domainStore.createOverdueServiceEscalation(
      orderId,
      chosen.issueType,
      `在线客服人工通道转入：${chosen.label}`,
    );
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) {
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `已为您登记 P0 加急人工售后工单（${res.data.id} · ${chosen.label}），已置顶同步给圣迪乐专员处理，并立即暂停该家庭的所有营销与补货打扰。`,
        quickAction: 'view_aftersales',
      });
    }
  };

  const handleQuickFive = (kind: 'trace' | 'member' | 'invoice' | 'logistics' | 'card') => {
    if (kind === 'trace') {
      const batch = TRACE_BATCHES[0];
      domainStore.appendCustomerChatMessage({ sender: 'user', text: '帮我查一下最近鲜蛋的溯源批次' });
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `最近一盒鲜蛋批次为 ${batch.code}（${batch.baseName} · 车厢冷链 ${batch.coldChainTemperature}℃ · NSF 可生食与无抗双认证）。您可以直达品质溯源页查看完整 5 步档案。`,
        quickAction: 'view_trace',
      });
    } else if (kind === 'member') {
      const avail = member.unlockedBenefits.filter((b) => b.status === 'available').length;
      domainStore.appendCustomerChatMessage({ sender: 'user', text: '查询我的会籍与可领礼遇' });
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `您当前是圣迪乐 ${TIER_LABELS[member.tier]}（入会 ${member.joinedDays} 天 · 阳光值 ${member.sunlightPoints}），账户内有 ${avail} 项礼遇可立即领取。`,
      });
    } else if (kind === 'invoice') {
      domainStore.appendCustomerChatMessage({ sender: 'user', text: '申请开具鲜蛋电子发票' });
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: '支持开具个人/家庭电子普通发票，已为您登记近期已签收订单的开票申请，电子发票将在 24 小时内发送至您预留手机号关联邮箱。',
      });
      pushToast('电子发票申请已登记', 'success');
    } else if (kind === 'logistics') {
      domainStore.appendCustomerChatMessage({ sender: 'user', text: '查询我的鲜蛋冷链物流' });
      const transit = orders.find((o) => o.status === 'pending_ship' || o.status === 'shipping');
      if (transit) {
        domainStore.appendCustomerChatMessage({
          sender: 'assistant',
          text: `订单 ${transit.id}（${transit.quantityEggs} 枚 · 送往${transit.householdLabel}）当前为「${ORDER_STATUS_LABELS[transit.status]}」，顺丰全程 4.2℃ 恒温冷链配送（${transit.deliverySlot}）。`,
        });
      } else {
        const latest = orders[0];
        domainStore.appendCustomerChatMessage({
          sender: 'assistant',
          text: latest
            ? `您近期鲜蛋订单均已送达签收，最近一笔为 ${latest.id}（${latest.createdAtText} · 送往${latest.householdLabel}）。`
            : '当前暂无冷链配送中的订单。',
        });
      }
    } else {
      domainStore.appendCustomerChatMessage({ sender: 'user', text: '想了解日晷蛋卡年卡办理' });
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: `${EGG_CARD_PRODUCT.name}：12 期年卡 ¥1,188（30 枚×12 盒）、6 期半年卡 ¥628，实体附带陶瓷磁吸日晷与哑光易撕贴，可自用也可定制 To/From 心意转赠。`,
        quickAction: 'view_card',
      });
    }
  };

  const handleSendText = (customText?: string) => {
    const text = (customText ?? inputText).trim();
    if (!text) return;
    setInputText('');
    domainStore.appendCustomerChatMessage({ sender: 'user', text });

    if (/破损|裂|坏|超期|退款|赔|不新鲜|售后/.test(text)) {
      const targetOrder = orders[0];
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: targetOrder
          ? `非常理解您的心情！如果涉及破损或鲜度问题，无论是否在自助期内我们都会暖心兜底。您可以直接用下方最近订单 ${targetOrder.id} 一键提交人工极速售后，或重新选择对应订单。`
          : '非常理解您的心情！请选择您需要处理的订单，我立刻为您加急转接人工售后专员。',
        attachedOrderId: targetOrder?.id,
        quickAction: targetOrder ? 'escalate_overdue' : 'view_aftersales',
      });
    } else if (/评价/.test(text)) {
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: '感谢您愿意为我们打分！点击下方即可前往售后中心「待评价」为最近结案的工单给出星级反馈。',
        quickAction: 'rate_service',
      });
    } else if (/优惠券|礼遇/.test(text)) {
      handleQuickFive('member');
    } else if (/进度/.test(text)) {
      const openCount = tickets.filter((t) => t.status === 'open').length;
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: openCount > 0
          ? `您当前有 ${openCount} 笔售后正在 P0 优先核实中，已自动暂停该家庭补货与营销提醒，您可以直达售后中心查看进度。`
          : '您当前所有售后均已圆满结案，暂无待办工单。',
        quickAction: 'view_aftersales',
      });
    } else {
      domainStore.appendCustomerChatMessage({
        sender: 'assistant',
        text: '已收到您的消息！您可以选择上方任意订单咨询，或点击快捷服务按钮查溯源、查物流、申请极速售后。',
      });
    }
  };

  const pickerOrders: Order[] = expandAllOrders ? orders : orders.slice(0, 3);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="cs-backdrop"
            className="cs-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />

          <motion.aside
            key="cs-drawer"
            className="cs-drawer"
            role="dialog"
            aria-label="圣迪乐在线客服"
            initial={{ opacity: 0, x: 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 36, transition: { duration: 0.18 } }}
            transition={SPRING_SHEET}
          >
            {/* Header */}
            <div
              style={{
                padding: '14px 16px',
                borderBottom: '1px solid var(--glass-border-hairline)',
                background: 'rgba(255, 253, 249, 0.92)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BrandLogo variant="icon" height={34} style={{ borderRadius: '50%' }} />
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 600 }}>圣迪乐鲜蛋云管家</div>
                  <div style={{ fontSize: 11.5, color: 'var(--status-success)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#267353' }} />
                    在线 · 破损极速响应
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="btn-glass"
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => {
                    onClose();
                    onNavigate('/c/aftersales');
                  }}
                >
                  <Star size={12} color="#FF6A00" /> 评价
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭在线客服"
                  style={{
                    border: 'none',
                    background: 'rgba(28,25,23,0.06)',
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Top 5 Quick Self-Service Buttons */}
            <div className="cs-quick-five">
              <button type="button" className="cs-quick-btn" onClick={() => handleQuickFive('trace')}>
                <ShieldCheck size={16} color="#FF6A00" />
                <span>查溯源</span>
              </button>
              <button type="button" className="cs-quick-btn" onClick={() => handleQuickFive('member')}>
                <Crown size={16} color="#FF6A00" />
                <span>会籍权益</span>
              </button>
              <button type="button" className="cs-quick-btn" onClick={() => handleQuickFive('invoice')}>
                <FileText size={16} color="#FF6A00" />
                <span>申请发票</span>
              </button>
              <button type="button" className="cs-quick-btn" onClick={() => handleQuickFive('logistics')}>
                <Truck size={16} color="#FF6A00" />
                <span>查物流</span>
              </button>
              <button type="button" className="cs-quick-btn" onClick={() => handleQuickFive('card')}>
                <CreditCard size={16} color="#FF6A00" />
                <span>办理蛋卡</span>
              </button>
            </div>

            {/* Conversation Stream */}
            <div className="cs-messages">
              {/* Embedded Order Selector Card (Image #4 warm glass) */}
              {showOrderPicker && (
                <div
                  style={{
                    borderRadius: 20,
                    background: '#FFFFFF',
                    border: '1px solid rgba(255, 255, 255, 0.96)',
                    boxShadow: '0 10px 26px -14px rgba(32, 24, 16, 0.16)',
                    padding: '14px 14px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>请选择您要咨询的订单</span>
                    <button
                      type="button"
                      onClick={() => setExpandAllOrders((v) => !v)}
                      style={{ border: 'none', background: 'transparent', fontSize: 12, color: 'var(--ink-secondary)' }}
                    >
                      {expandAllOrders ? '收起' : `更多订单 (${orders.length}) >`}
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {pickerOrders.map((order) => {
                      const elig = domainStore.getOrderAfterSalesEligibility(order.id);
                      return (
                        <div
                          key={order.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '8px 9px',
                            borderRadius: 14,
                            background: 'rgba(247, 243, 236, 0.72)',
                          }}
                        >
                          <img
                            src={getOrderThumbnail(order.skuId)}
                            alt=""
                            style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {order.skuName}
                            </div>
                            <div className="tabular" style={{ fontSize: 11, color: 'var(--ink-secondary)', marginTop: 2 }}>
                              {order.id} · {order.amount === 0 ? '蛋卡抵扣' : `¥${order.amount}`}
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                            <span style={{ fontSize: 10.5, fontWeight: 600, color: elig?.expired ? 'var(--ink-muted)' : 'var(--brand-orange-deep)' }}>
                              {elig?.expired ? '已超自助期' : ORDER_STATUS_LABELS[order.status]}
                            </span>
                            <button
                              type="button"
                              className="btn-glass"
                              style={{ padding: '4px 9px', fontSize: 11.5, borderColor: 'rgba(255,106,0,0.34)', color: 'var(--brand-orange-deep)' }}
                              onClick={() => sendOrderIntoChat(order.id)}
                            >
                              发送订单
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Brand Orange Full-Width Pill (replaces Sam's blue) */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowOrderPicker(false);
                      domainStore.appendCustomerChatMessage({ sender: 'user', text: '咨询非订单问题' });
                      domainStore.appendCustomerChatMessage({
                        sender: 'assistant',
                        text: '好的，请直接输入您想了解的问题（例如 Omega-3 营养参数、6 分钟溏心蛋做法、年卡转赠或配送时段建议）。',
                      });
                    }}
                    style={{
                      width: '100%',
                      border: 'none',
                      borderRadius: 999,
                      padding: '10px 14px',
                      background: 'var(--brand-orange)',
                      color: '#FFFFFF',
                      fontSize: 13.5,
                      fontWeight: 600,
                      boxShadow: '0 8px 18px -8px rgba(255, 106, 0, 0.55)',
                    }}
                  >
                    非订单问题
                  </button>
                </div>
              )}

              {/* Chat Messages */}
              {messages.map((msg) => {
                const isUser = msg.sender === 'user';
                const attached = msg.attachedOrderId ? orderMap.get(msg.attachedOrderId) : undefined;
                const alreadyEscalated = msg.attachedOrderId
                  ? tickets.some((t) => t.orderId === msg.attachedOrderId && t.status === 'open')
                  : false;

                return (
                  <div key={msg.id} className={`cs-bubble-row ${isUser ? 'user' : ''}`}>
                    {!isUser && <BrandLogo variant="icon" height={28} style={{ borderRadius: '50%', marginTop: 2 }} />}
                    <div className={`cs-bubble ${isUser ? 'user' : ''}`}>
                      <div>{msg.text}</div>

                      {attached && isUser && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '8px 10px',
                            borderRadius: 12,
                            background: 'rgba(255,255,255,0.12)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <img
                            src={getOrderThumbnail(attached.skuId)}
                            alt=""
                            style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover' }}
                          />
                          <div style={{ fontSize: 11.5, lineHeight: 1.4 }}>
                            <div style={{ fontWeight: 600 }}>{attached.skuName}</div>
                            <div className="tabular" style={{ opacity: 0.8 }}>
                              {attached.id} · {attached.quantityEggs} 枚 · {attached.amount === 0 ? '蛋卡抵扣' : `¥${attached.amount}`}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Embedded Manual Escalation Form Card */}
                      {!isUser && msg.quickAction === 'escalate_overdue' && msg.attachedOrderId && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: 10,
                            borderRadius: 14,
                            background: 'rgba(247, 243, 236, 0.85)',
                            border: '1px solid rgba(255, 106, 0, 0.22)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                          }}
                        >
                          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--brand-orange-deep)' }}>
                            人工极速关怀通道 · 订单 {msg.attachedOrderId}
                          </div>
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            {ESCALATION_REASONS.map((reason, idx) => (
                              <button
                                key={reason.label}
                                type="button"
                                className={`btn-glass ${escalateReasonIdx === idx ? 'active' : ''}`}
                                style={{ padding: '4px 9px', fontSize: 11.5 }}
                                onClick={() => setEscalateReasonIdx(idx)}
                              >
                                {reason.label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={alreadyEscalated}
                            onClick={() => handleEscalateOrder(msg.attachedOrderId!)}
                            style={{
                              width: '100%',
                              border: 'none',
                              borderRadius: 999,
                              padding: '9px 12px',
                              background: alreadyEscalated ? 'rgba(126,120,113,0.22)' : 'var(--brand-orange)',
                              color: alreadyEscalated ? 'var(--ink-secondary)' : '#FFFFFF',
                              fontSize: 12.5,
                              fontWeight: 600,
                              cursor: alreadyEscalated ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {alreadyEscalated ? '已提交 P0 人工工单 · 处理中' : '提交人工极速售后申请'}
                          </button>
                        </div>
                      )}

                      {!isUser && msg.quickAction === 'view_aftersales' && (
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn-glass accent"
                            style={{ padding: '5px 12px', fontSize: 12 }}
                            onClick={() => {
                              onClose();
                              onNavigate('/c/aftersales');
                            }}
                          >
                            前往售后中心查看进度 →
                          </button>
                        </div>
                      )}

                      {!isUser && msg.quickAction === 'view_trace' && (
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn-glass accent"
                            style={{ padding: '5px 12px', fontSize: 12 }}
                            onClick={() => {
                              onClose();
                              onNavigate('/c/trace');
                            }}
                          >
                            去品质溯源看完整 5 步 →
                          </button>
                        </div>
                      )}

                      {!isUser && msg.quickAction === 'view_card' && (
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn-glass accent"
                            style={{ padding: '5px 12px', fontSize: 12 }}
                            onClick={() => {
                              onClose();
                              onNavigate('/c/card');
                            }}
                          >
                            去日晷蛋卡页 →
                          </button>
                        </div>
                      )}

                      {!isUser && msg.quickAction === 'rate_service' && (
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn-glass accent"
                            style={{ padding: '5px 12px', fontSize: 12 }}
                            onClick={() => {
                              onClose();
                              onNavigate('/c/aftersales');
                            }}
                          >
                            前往待评价打分 →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            {/* Footer Chips + Input */}
            <div className="cs-composer">
              <div className="cs-chip-bar">
                <button
                  type="button"
                  className="btn-glass"
                  style={{ padding: '4px 10px', fontSize: 11.5, whiteSpace: 'nowrap' }}
                  onClick={() => setShowOrderPicker(true)}
                >
                  选订单
                </button>
                {['评价客服', '售后进度', '订单备注', '我的优惠券'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="btn-glass"
                    style={{ padding: '4px 10px', fontSize: 11.5, whiteSpace: 'nowrap' }}
                    onClick={() => handleSendText(chip)}
                  >
                    {chip}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn-glass"
                  style={{ padding: '4px 10px', fontSize: 11.5, whiteSpace: 'nowrap' }}
                  onClick={onClose}
                >
                  结束会话
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendText();
                }}
                style={{ display: 'flex', gap: 8, alignItems: 'center' }}
              >
                <input
                  type="text"
                  className="glass-input"
                  style={{ borderRadius: 999, padding: '9px 14px', fontSize: 13 }}
                  placeholder="请用一句话简单概括描述您的问题"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                />
                <button
                  type="submit"
                  aria-label="发送消息"
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '9px 15px',
                    background: 'var(--brand-orange)',
                    color: '#FFFFFF',
                    fontSize: 13,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    flexShrink: 0,
                  }}
                >
                  <Send size={13} /> 发送
                </button>
              </form>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
