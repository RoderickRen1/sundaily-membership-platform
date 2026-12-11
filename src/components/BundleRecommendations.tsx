import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  domainStore,
  PLAN_TIER_LABELS,
  PRODUCT_SKUS,
  type BundleAudienceId,
  type BundleRecommendation,
  type Household,
  type NutritionBundle,
} from '../domain';
import { useDomainState } from '../hooks/useDomain';
import { useToast } from './ToastProvider';
import { ConnectedPillButton } from './ConnectedPillButton';
import { SegmentedGlass } from './SegmentedGlass';
import { SPRING_SHEET, SPRING_TACTILE } from '../styles/motion';

type MatchFilter = 'auto' | BundleAudienceId;

const MATCH_OPTIONS: Array<{ value: MatchFilter; label: string }> = [
  { value: 'auto', label: '智能推荐' },
  { value: 'family_all', label: '三口多代' },
  { value: 'kids_growth', label: '有成长儿童' },
  { value: 'adult_light', label: '1-2人轻养' },
  { value: 'senior_care', label: '照顾父母长辈' },
];

interface BundleRecommendationsProps {
  variant: 'strip' | 'full';
  household: Household;
  onGoToRhythm?: () => void;
  onOpenParentsSetup?: (bundle: NutritionBundle) => void;
  onApplied?: (bundle: NutritionBundle) => void;
}

export function BundleRecommendations({
  variant,
  household,
  onGoToRhythm,
  onOpenParentsSetup,
  onApplied,
}: BundleRecommendationsProps) {
  useDomainState();
  const { pushToast } = useToast();
  const [matchFilter, setMatchFilter] = useState<MatchFilter>('auto');
  const [activeRec, setActiveRec] = useState<BundleRecommendation | null>(null);

  const preferAudience: BundleAudienceId | undefined = matchFilter === 'auto' ? undefined : matchFilter;
  const recommendations = domainStore.getBundleRecommendations(household.id, preferAudience);
  const households = domainStore.getMemberHouseholds();
  const parentsHousehold = households.find((h) => h.roleTag === 'parents');

  const handleApply = (bundle: NutritionBundle, createOrder: boolean) => {
    const res = domainStore.applyBundleToHousehold(household.id, bundle.id, {
      enablePlan: true,
      createOrder,
    });
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) {
      setActiveRec(null);
      onApplied?.(bundle);
    }
  };

  const handleQuickParentsSetup = (bundle: NutritionBundle) => {
    if (parentsHousehold) {
      domainStore.selectHousehold(parentsHousehold.id);
      const res = domainStore.applyBundleToHousehold(parentsHousehold.id, bundle.id, {
        enablePlan: true,
        createOrder: false,
      });
      pushToast(
        res.ok ? `已为「${parentsHousehold.label}」配置${bundle.name}，并切换至该家庭档案` : res.message,
        res.ok ? 'success' : 'error',
      );
      if (res.ok) {
        setActiveRec(null);
        onApplied?.(bundle);
      }
      return;
    }

    setActiveRec(null);
    if (onOpenParentsSetup) {
      onOpenParentsSetup(bundle);
    } else if (onGoToRhythm) {
      pushToast('前往家庭补给页，一键为爸妈建立专属鲜蛋档案', 'info');
      onGoToRhythm();
    }
  };

  return (
    <>
      <section
        className="glass-card"
        data-tour={variant === 'full' ? 'c-rhythm-bundles' : undefined}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: variant === 'strip' ? 12 : 16,
          padding: variant === 'strip' ? '18px 20px' : '22px 24px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div className="card-kicker">
              {variant === 'strip'
                ? '4 套家庭人群营养方案 · 官方手册真实组合'
                : `为「${household.label}」精准匹配 · 告别选蛋纠结`}
            </div>
            <h2 className="card-title" style={{ marginTop: 2 }}>
              按家庭结构选对营养蛋
            </h2>
          </div>

          {variant === 'strip' && onGoToRhythm ? (
            <button
              type="button"
              className="btn-glass"
              style={{ padding: '7px 14px', fontSize: 12.5 }}
              onClick={onGoToRhythm}
            >
              去家庭补给精细配比 <ArrowRight size={13} />
            </button>
          ) : (
            <SegmentedGlass
              layoutId="bundle-match-filter"
              compact
              role="group"
              ariaLabel="按家庭情况快速匹配"
              value={matchFilter}
              onChange={setMatchFilter}
              options={MATCH_OPTIONS}
            />
          )}
        </div>

        {variant === 'full' && recommendations[0] && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 14,
              background: 'rgba(255, 106, 0, 0.08)',
              border: '1px solid rgba(255, 106, 0, 0.18)',
              fontSize: 13,
              color: 'var(--brand-orange-deep)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Sparkles size={15} style={{ flexShrink: 0 }} />
            <span>
              <strong>首选推荐 · {recommendations[0].bundle.name}：</strong>
              {recommendations[0].matchReason}
            </span>
          </div>
        )}

        <div className={`bundle-strip-grid ${variant === 'strip' ? 'strip-horizontal-mobile' : ''}`}>
          {recommendations.map((rec) => {
            const { bundle, isPrimaryMatch } = rec;
            const isAdopted = household.selectedBundleId === bundle.id;

            return (
              <motion.button
                key={bundle.id}
                type="button"
                layout
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                transition={SPRING_TACTILE}
                onClick={() => setActiveRec(rec)}
                className={`bundle-card ${isPrimaryMatch ? 'primary-match' : ''} ${isAdopted ? 'adopted' : ''}`}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, width: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {isAdopted ? (
                      <span className="chip chip-success" style={{ fontSize: 11 }}>
                        <CheckCircle2 size={11} /> 当前方案
                      </span>
                    ) : isPrimaryMatch ? (
                      <span className="chip chip-orange" style={{ fontSize: 11 }}>
                        <Sparkles size={11} /> 最适合「{household.label}」
                      </span>
                    ) : (
                      <span className="chip chip-silent" style={{ fontSize: 11 }}>
                        {bundle.shortLabel}
                      </span>
                    )}
                    <span className="tabular" style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-primary)' }}>
                      ¥{bundle.referencePrice}
                    </span>
                  </div>

                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-primary)' }}>
                      {bundle.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {bundle.audienceTag}
                    </div>
                  </div>

                  {variant === 'full' && (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                      {bundle.tagline}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    width: '100%',
                    paddingTop: 8,
                    borderTop: '1px solid var(--glass-border-hairline)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span className="tabular">
                    共 {bundle.totalEggs} 枚 · 每 {bundle.recommendedCadenceDays} 天
                  </span>
                  <span style={{ color: 'var(--brand-orange-deep)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    看配比 <ArrowRight size={12} />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Warm Frosted Glass Bundle Detail Modal */}
      <AnimatePresence>
        {activeRec && (
          <motion.div
            key="bundle-modal-backdrop"
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setActiveRec(null)}
          >
            <motion.div
              key="bundle-modal-panel"
              className="modal-panel"
              style={{ maxWidth: 540 }}
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={`${activeRec.bundle.name}方案详情`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="chip chip-orange">{activeRec.bundle.audienceTag}</span>
                    {household.selectedBundleId === activeRec.bundle.id && (
                      <span className="chip chip-success">
                        <CheckCircle2 size={11} /> 当前已采纳
                      </span>
                    )}
                  </div>
                  <h3 className="card-title" style={{ marginTop: 8, fontSize: 21 }}>
                    {activeRec.bundle.name}
                  </h3>
                  <div className="tabular" style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 3 }}>
                    组合共 {activeRec.bundle.totalEggs} 枚 · 参考价 ¥{activeRec.bundle.referencePrice} · 推荐{PLAN_TIER_LABELS[activeRec.bundle.recommendedTier]}（每 {activeRec.bundle.recommendedCadenceDays} 天）
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRec(null)}
                  aria-label="关闭套餐详情"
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

              {/* Composition Items */}
              <div className="glass-subcard" style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-secondary)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Users size={13} /> 官方产品真实组合
                </div>
                {activeRec.bundle.items.map((item) => {
                  const sku = PRODUCT_SKUS.find((s) => s.id === item.skuId);
                  const spec = sku?.specs.find((sp) => sp.quantityEggs === item.quantityEggs);
                  return (
                    <div
                      key={`${item.skuId}-${item.quantityEggs}`}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 13.5 }}
                    >
                      <div>
                        <span style={{ fontWeight: 600 }}>{sku?.shortName ?? item.skuId}</span>
                        <span className="muted"> · {spec?.label ?? `${item.quantityEggs} 枚`}</span>
                        <span className="chip chip-silent" style={{ marginLeft: 6, fontSize: 11 }}>{item.roleLabel}</span>
                      </div>
                      <strong className="tabular">¥{spec?.price ?? '—'}</strong>
                    </div>
                  );
                })}
              </div>

              {/* Official Verified Facts */}
              <div className="glass-subcard" style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--status-success)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <ShieldCheck size={14} /> 官方核验产品参数
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                  {activeRec.bundle.officialFacts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </div>

              {/* Scenario Recommendation Copy (Clearly Separated) */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 16,
                  background: 'rgba(255, 106, 0, 0.08)',
                  border: '1px solid rgba(255, 106, 0, 0.16)',
                  fontSize: 13,
                  lineHeight: 1.6,
                  color: 'var(--ink-primary)',
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--brand-orange-deep)', marginBottom: 3 }}>
                  场景搭配建议（{activeRec.matchReason}）
                </div>
                {activeRec.bundle.scenarioCopy}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-glass accent"
                    style={{ padding: '10px 16px' }}
                    onClick={() => handleApply(activeRec.bundle, true)}
                  >
                    <ShoppingBag size={15} /> 应用并立即下单（¥{activeRec.bundle.referencePrice}）
                  </button>
                  <ConnectedPillButton
                    label={`应用到「${household.label}」补给`}
                    size="sm"
                    onClick={() => handleApply(activeRec.bundle, false)}
                  />
                </div>

                {activeRec.bundle.supportsParentsQuickSetup && household.roleTag !== 'parents' && (
                  <button
                    type="button"
                    className="btn-glass"
                    style={{ width: '100%', padding: '10px 14px', borderColor: 'rgba(255, 106, 0, 0.28)' }}
                    onClick={() => handleQuickParentsSetup(activeRec.bundle)}
                  >
                    <Heart size={14} color="var(--brand-orange-deep)" />
                    <span>
                      {parentsHousehold
                        ? `一键配置给「${parentsHousehold.label}」`
                        : '一键配置给「爸妈的家」（自动建档并解锁关爱礼）'}
                    </span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
