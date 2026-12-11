import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Gift, Sparkles, Truck, X } from 'lucide-react';
import {
  domainStore,
  EGG_BOX_POINTS_PER_YUAN,
  OMEGA_SKU_ID,
  PRODUCT_SKUS,
  WELCOME_EGG_GIFT_POINTS,
  type Household,
  type Member,
  type Order,
  type WelcomeEggGiftStatus,
} from '../domain';
import { SPRING_SHEET } from '../styles/motion';

interface WelcomeEggGiftModalProps {
  open: boolean;
  member: Member;
  household: Household;
  welcomeGift: WelcomeEggGiftStatus;
  onClose: (dismissedByUser?: boolean) => void;
  onSuccess: (order: Order, message: string) => void;
  onError: (message: string) => void;
}

type EggQty = 10 | 20 | 30;

export function WelcomeEggGiftModal({
  open,
  member,
  household,
  welcomeGift,
  onClose,
  onSuccess,
  onError,
}: WelcomeEggGiftModalProps) {
  const [selectedQty, setSelectedQty] = useState<EggQty>(10);
  const [submitting, setSubmitting] = useState(false);

  const omegaSku = useMemo(
    () => PRODUCT_SKUS.find((s) => s.id === OMEGA_SKU_ID) ?? PRODUCT_SKUS[0],
    [],
  );

  useEffect(() => {
    if (open) {
      setSelectedQty(10);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const selectedSpec =
    omegaSku.specs.find((spec) => spec.quantityEggs === selectedQty) ?? omegaSku.specs[0];
  const grantPoints = welcomeGift.pointsGranted > 0 ? welcomeGift.pointsGranted : WELCOME_EGG_GIFT_POINTS;
  const pointsToSpend = Math.min(grantPoints, selectedSpec.price * EGG_BOX_POINTS_PER_YUAN);
  const discountYuan = Math.min(selectedSpec.price, Math.round(pointsToSpend / EGG_BOX_POINTS_PER_YUAN));
  const payAmount = Math.max(0, selectedSpec.price - discountYuan);
  const hasEnoughPoints = member.sunlightPoints >= pointsToSpend;

  const handleConfirm = () => {
    if (submitting || !hasEnoughPoints) return;
    setSubmitting(true);
    const res = domainStore.redeemPointsForEggBox({
      householdId: household.id,
      skuId: OMEGA_SKU_ID,
      quantityEggs: selectedQty,
    });
    setSubmitting(false);
    if (res.ok) {
      onSuccess(
        res.data,
        `下单成功！已消耗 ${pointsToSpend} 阳光值抵扣 ¥${discountYuan}，实付 ¥${res.data.amount}`,
      );
    } else {
      onError(res.message);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="welcome-egg-gift-backdrop"
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => onClose(true)}
        >
          <motion.div
            key="welcome-egg-gift-panel"
            className="modal-panel welcome-egg-modal"
            data-testid="welcome-egg-gift-modal"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.15 } }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-egg-gift-title"
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span className="chip chip-orange" style={{ width: 'fit-content', fontSize: 11.5 }}>
                  <Gift size={12} /> 圣迪乐入会鲜蛋礼 · 积分直抵
                </span>
                <h3
                  id="welcome-egg-gift-title"
                  style={{
                    margin: 0,
                    fontSize: 18.5,
                    fontWeight: 600,
                    lineHeight: 1.35,
                    letterSpacing: '-0.01em',
                    color: 'var(--ink-primary)',
                  }}
                >
                  入会鲜蛋礼已领取 · 是否消耗此次积分买下一盒蛋？
                </h3>
              </div>

              <button
                type="button"
                onClick={() => onClose(true)}
                aria-label="关闭弹窗"
                style={{
                  border: 'none',
                  background: 'rgba(28,25,23,0.06)',
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Points Summary Bar */}
            <div className="welcome-egg-points-bar">
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>当前账户阳光值</div>
                <div className="tabular" style={{ fontSize: 22, fontWeight: 700, color: 'var(--brand-orange-deep)', marginTop: 2 }}>
                  {member.sunlightPoints}{' '}
                  <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-secondary)' }}>阳光值</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>本次一次性抵扣（10 阳光值 = ¥1）</div>
                <div className="tabular" style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-primary)', marginTop: 4 }}>
                  消耗 <span style={{ color: 'var(--brand-orange-deep)' }}>{pointsToSpend} 阳光值</span> → 立减{' '}
                  <span style={{ color: 'var(--brand-orange-deep)' }}>¥{discountYuan}</span>
                </div>
              </div>
            </div>

            {/* SKU + Spec Selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
                  选择规格 · {omegaSku.shortName}
                </div>
                <span style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Truck size={13} color="var(--brand-orange-deep)" /> 48h 顺丰冷链 · 送往{household.label}
                </span>
              </div>

              <div className="egg-spec-grid" role="radiogroup" aria-label="选择 OMEGA-3 营养蛋规格">
                {omegaSku.specs.map((spec) => {
                  const qty = spec.quantityEggs as EggQty;
                  const active = selectedQty === qty;
                  const specDiscount = Math.min(spec.price, Math.round(pointsToSpend / EGG_BOX_POINTS_PER_YUAN));
                  const specPay = Math.max(0, spec.price - specDiscount);
                  return (
                    <button
                      key={spec.quantityEggs}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`egg-spec-card ${active ? 'active' : ''}`}
                      onClick={() => setSelectedQty(qty)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-primary)' }}>
                          {spec.label}
                        </span>
                        {active && (
                          <span className="egg-spec-check" aria-hidden="true">
                            <Check size={11} />
                          </span>
                        )}
                      </div>
                      <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-muted)', textDecoration: 'line-through' }}>
                        原价 ¥{spec.price}
                      </div>
                      <div className="tabular" style={{ display: 'flex', alignItems: 'baseline', gap: 3, marginTop: 2 }}>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>实付</span>
                        <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--brand-orange-deep)' }}>
                          ¥{specPay}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Delivery & Deduction Breakdown */}
            <div className="glass-subcard" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span className="muted">收货家庭</span>
                <span style={{ fontWeight: 500, textAlign: 'right' }}>
                  {household.label}（{household.recipientName}）
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }} className="tabular">
                <span className="muted">金额明细</span>
                <span>
                  原价 ¥{selectedSpec.price} - 阳光值抵扣 ¥{discountYuan} ={' '}
                  <strong style={{ color: 'var(--brand-orange-deep)' }}>实付 ¥{payAmount}</strong>
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }} className="tabular">
                <span className="muted">下单后阳光值余额</span>
                <span style={{ fontWeight: 600 }}>
                  {Math.max(0, member.sunlightPoints - pointsToSpend)} 阳光值
                </span>
              </div>
            </div>

            {!hasEnoughPoints && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: 'var(--status-danger-bg)',
                  color: 'var(--status-danger)',
                  fontSize: 12.5,
                }}
              >
                当前阳光值余额不足（需 {pointsToSpend} 阳光值），暂不可抵扣。
              </div>
            )}

            {/* Actions */}
            <div className="welcome-egg-modal-actions">
              <button
                type="button"
                className="btn-glass"
                style={{ padding: '11px 16px', fontSize: 13.5 }}
                onClick={() => onClose(true)}
              >
                暂不使用，先存着
              </button>
              <button
                type="button"
                className="btn-orange-primary tabular"
                disabled={!hasEnoughPoints || submitting}
                onClick={handleConfirm}
              >
                <Sparkles size={15} />
                <span>
                  消耗 {pointsToSpend} 阳光值 · ¥{payAmount} 买下一盒蛋
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
