import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  Heart,
  Home,
  SlidersHorizontal,
  ShieldCheck,
  PauseCircle,
  PlayCircle,
  SkipForward,
  Clock,
  X,
} from 'lucide-react';
import {
  BUNDLE_LABELS,
  DELIVERY_PREFERENCE_LABELS,
  domainStore,
  formatShortDay,
  LOWER_CHOLESTEROL_SKU_ID,
  OMEGA_SKU_ID,
  PLAN_TIER_LABELS,
  PRODUCT_SKUS,
  type BundleAudienceId,
  type Household,
  type NutritionBundle,
  type RhythmPlan,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { ConnectedPillButton } from '../../components/ConnectedPillButton';
import { SegmentedGlass } from '../../components/SegmentedGlass';
import { BundleRecommendations } from '../../components/BundleRecommendations';
import { SPRING_SHEET } from '../../styles/motion';

const TIER_CARDS: Array<{
  tier: Exclude<RhythmPlan['tier'], 'none'>;
  en: string;
  desc: string;
}> = [
  { tier: 'reminder', en: 'Reminder', desc: '快吃完前轻问一句，无任何订单绑定，随时可停。' },
  { tier: 'reorder', en: 'Reorder', desc: '记住常购规格与地址，一点直达确认补给。' },
  { tier: 'flex_plan', en: 'Plan', desc: '自定 7/10/14/21 天节奏，每期由您确认后发货，绝不自动扣款。' },
  { tier: 'family_care', en: 'Care', desc: '专为父母/亲友定制，发货与签收状态同步告知您。' },
];

interface RhythmPageProps {
  pendingParentsSetupBundleId?: BundleAudienceId | null;
  onConsumePendingParentsSetup?: () => void;
}

export function RhythmPage({
  pendingParentsSetupBundleId,
  onConsumePendingParentsSetup,
}: RhythmPageProps = {}) {
  useDomainState();
  const { pushToast } = useToast();

  const households = domainStore.getMemberHouseholds();
  const household = domainStore.getCurrentHousehold();
  const plan = domainStore.getRhythmPlan(household.id);
  const forecast = domainStore.getInventoryForecast(household.id)!;
  const profile = domainStore.getHouseholdProfile(household.id);

  const [purchaseMode, setPurchaseMode] = useState<'single' | 'plan'>('single');
  const [selectedSkuId, setSelectedSkuId] = useState(household.preferredSkuId);
  const [selectedQty, setSelectedQty] = useState<number>(
    (PRODUCT_SKUS.find((s) => s.id === household.preferredSkuId)?.specs ?? PRODUCT_SKUS[0].specs).slice(-1)[0].quantityEggs,
  );
  const [cadenceDays, setCadenceDays] = useState(plan?.cadenceDays ?? 14);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pendingParentsBundleId, setPendingParentsBundleId] = useState<BundleAudienceId | null>(null);

  const [newLabel, setNewLabel] = useState('爸妈的家');
  const [newRole, setNewRole] = useState<Household['roleTag']>('parents');
  const [newRecipient, setNewRecipient] = useState('陈建国');
  const [newAddress, setNewAddress] = useState('成都市青羊区 · 浣花溪畔');
  const [newPeople, setNewPeople] = useState(2);

  useEffect(() => {
    if (!pendingParentsSetupBundleId) return;
    setNewRole('parents');
    setNewLabel('爸妈的家');
    setNewPeople(2);
    setPendingParentsBundleId(pendingParentsSetupBundleId);
    setAddModalOpen(true);
    onConsumePendingParentsSetup?.();
  }, [pendingParentsSetupBundleId, onConsumePendingParentsSetup]);

  // Sync right quick-order card when active household or its preferred SKU changes
  useEffect(() => {
    setSelectedSkuId(household.preferredSkuId);
    const sku = PRODUCT_SKUS.find((s) => s.id === household.preferredSkuId) ?? PRODUCT_SKUS[0];
    setSelectedQty(
      plan && sku.specs.some((s) => s.quantityEggs === plan.quantityPerPeriod)
        ? plan.quantityPerPeriod
        : sku.specs[sku.specs.length - 1].quantityEggs,
    );
    if (plan) setCadenceDays(plan.cadenceDays);
  }, [household.id, household.preferredSkuId, plan?.quantityPerPeriod, plan?.cadenceDays]);

  const currentSku = PRODUCT_SKUS.find((s) => s.id === selectedSkuId) ?? PRODUCT_SKUS[0];
  const validSpec = currentSku.specs.find((s) => s.quantityEggs === selectedQty) ?? currentSku.specs[currentSku.specs.length - 1];

  const handleSelectHousehold = (hh: Household) => {
    domainStore.selectHousehold(hh.id);
  };

  const handleSelectTier = (tier: Exclude<RhythmPlan['tier'], 'none'>) => {
    const res = domainStore.updateRhythmPlan(household.id, {
      tier,
      status: 'active',
      skuId: currentSku.id,
      quantityPerPeriod: validSpec.quantityEggs,
      cadenceDays,
      scheduleMode: tier === 'flex_plan' ? 'regular_confirm' : 'on_demand',
    });
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  const handleStep = (step: 'defer_3d' | 'skip' | 'pause' | 'resume') => {
    const res = domainStore.stepRhythmPlan(household.id, step);
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  const handleConfirmPurchase = () => {
    if (purchaseMode === 'plan') {
      const planRes = domainStore.updateRhythmPlan(household.id, {
        tier: household.roleTag === 'parents' ? 'family_care' : 'flex_plan',
        status: 'active',
        skuId: currentSku.id,
        quantityPerPeriod: validSpec.quantityEggs,
        cadenceDays,
        scheduleMode: 'regular_confirm',
      });
      if (!planRes.ok) {
        pushToast(planRes.message, 'error');
        return;
      }
      const orderRes = domainStore.createQuickOrder(household.id, currentSku.id, validSpec.quantityEggs, 'rhythm_plan');
      pushToast(orderRes.message, orderRes.ok ? 'success' : 'error');
    } else {
      const res = domainStore.createQuickOrder(household.id, currentSku.id, validSpec.quantityEggs, 'rhythm_reorder');
      pushToast(res.message, res.ok ? 'success' : 'error');
    }
  };

  const handleOpenParentsSetup = (bundle: NutritionBundle) => {
    setNewRole('parents');
    setNewLabel('爸妈的家');
    setNewPeople(2);
    setPendingParentsBundleId(bundle.id);
    setAddModalOpen(true);
  };

  const handleAddHousehold = (e: React.FormEvent) => {
    e.preventDefault();
    const res = domainStore.addHousehold({
      label: newLabel,
      roleTag: newRole,
      recipientName: newRecipient,
      address: newAddress,
      peopleCount: newPeople,
      dailyConsumption: newRole === 'parents' ? 1.5 : 2,
      preferredSkuId: newRole === 'parents' ? LOWER_CHOLESTEROL_SKU_ID : OMEGA_SKU_ID,
      replenishmentAuth: true,
    });
    if (res.ok) {
      setAddModalOpen(false);
      if (pendingParentsBundleId) {
        const applyRes = domainStore.applyBundleToHousehold(res.data.id, pendingParentsBundleId, {
          enablePlan: true,
          createOrder: false,
        });
        setPendingParentsBundleId(null);
        pushToast(
          applyRes.ok
            ? `已新建「${res.data.label}」并配置${BUNDLE_LABELS[pendingParentsBundleId]}，家庭关爱礼已解锁`
            : res.message,
          'success',
        );
      } else {
        pushToast(res.message, 'success');
      }
    } else {
      pushToast(res.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">家庭补给 · Rhythm</h1>
          <p className="page-subtitle">关爱不止一个家，每个家各自独立管理库存节奏、鲜蛋口味与提醒许可。</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {households.map((hh) => {
            const active = hh.id === household.id;
            return (
              <button
                key={hh.id}
                type="button"
                className={`btn-glass ${active ? 'active' : ''}`}
                onClick={() => handleSelectHousehold(hh)}
              >
                {hh.roleTag === 'parents' ? <Heart size={14} /> : <Home size={14} />}
                <span>{hh.label}</span>
                <span style={{ opacity: 0.78, fontSize: 12 }}>({hh.peopleCount}人)</span>
              </button>
            );
          })}
          <button
            type="button"
            className="btn-glass accent"
            onClick={() => {
              setPendingParentsBundleId(null);
              setAddModalOpen(true);
            }}
          >
            <Plus size={14} /> 添加家人的家
          </button>
        </div>
      </div>

      {/* V2 Full Audience Nutrition Bundle Matching Stage */}
      <div style={{ marginBottom: 20 }}>
        <BundleRecommendations
          variant="full"
          household={household}
          onOpenParentsSetup={handleOpenParentsSetup}
        />
      </div>

      <div className="grid-split-60-40" style={{ alignItems: 'start' }}>
        <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div className="card-kicker">{household.recipientName} · {household.address}</div>
              <h2 className="card-title" style={{ marginTop: 3 }}>
                {household.label} · 鲜蛋节奏档案
              </h2>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {household.selectedBundleId && (
                <span className="chip chip-orange">{BUNDLE_LABELS[household.selectedBundleId]}</span>
              )}
              {household.roleTag === 'parents' && (
                <span className="chip chip-orange">长辈关怀 · 推荐减胆固醇蛋</span>
              )}
              <span className={`chip ${plan?.status === 'paused' ? 'chip-silent' : 'chip-success'}`}>
                {plan ? `${PLAN_TIER_LABELS[plan.tier]} · ${plan.status === 'active' ? '进行中' : plan.status === 'paused' ? '已暂停' : '已取消'}` : '按需补给'}
              </span>
            </div>
          </div>

          <div className="grid-3" style={{ gap: 12 }}>
            <div className="glass-subcard">
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>当前估算余量</div>
              <div className="tabular" style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>
                {forecast.estimatedRemaining === null ? '待校准' : `${Math.ceil(forecast.estimatedRemaining)} 枚`}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                {household.stockSource === 'delivery_verified' ? '来源：签收自动回补' : household.stockSource === 'user_reported' ? '来源：家庭自述校准' : '来源：待首次记录'}
              </div>
            </div>
            <div className="glass-subcard">
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>最近一次收货</div>
              <div className="tabular" style={{ fontSize: 20, fontWeight: 600, marginTop: 6 }}>
                {profile?.lastDeliveryDay !== null && profile?.lastDeliveryDay !== undefined
                  ? formatShortDay(profile.lastDeliveryDay)
                  : '暂无记录'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                {profile?.hasPendingOrder ? '有一笔鲜蛋正在冷链路上' : '冷链 48h 鲜达'}
              </div>
            </div>
            <div className="glass-subcard">
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>下次建议确认日</div>
              <div className="tabular" style={{ fontSize: 20, fontWeight: 600, marginTop: 6, color: forecast.inWindow ? 'var(--brand-orange-deep)' : 'var(--ink-primary)' }}>
                {plan?.nextConfirmDay !== null && plan?.nextConfirmDay !== undefined
                  ? formatShortDay(plan.nextConfirmDay)
                  : forecast.windowStartDay !== null
                    ? formatShortDay(forecast.windowStartDay)
                    : '随时开启'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                每期经您确认才发货
              </div>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 10 }}>选择适合这个家的服务深度（随时升降级）</div>
            <div className="grid-2" style={{ gap: 12 }}>
              {TIER_CARDS.map((item) => {
                const active = plan?.tier === item.tier && plan.status === 'active';
                return (
                  <button
                    key={item.tier}
                    type="button"
                    onClick={() => handleSelectTier(item.tier)}
                    style={{
                      textAlign: 'left',
                      padding: 16,
                      borderRadius: 20,
                      border: active ? '1.5px solid var(--brand-orange)' : '1px solid rgba(255,255,255,0.88)',
                      background: active ? '#FFFFFF' : 'rgba(255,255,255,0.58)',
                      boxShadow: active ? '0 10px 24px -14px rgba(255,106,0,0.28)' : 'none',
                      transition: 'all 220ms var(--ease-spring)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 14.5, fontWeight: 600 }}>{PLAN_TIER_LABELS[item.tier]}</span>
                      <span className={`chip ${active ? 'chip-orange' : 'chip-silent'}`} style={{ fontSize: 11 }}>
                        {item.en}
                      </span>
                    </div>
                    <p style={{ margin: '7px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn-glass" onClick={() => handleStep('defer_3d')} disabled={!plan || plan.status !== 'active' || plan.tier === 'none'}>
              <Clock size={14} /> 延后 3 天
            </button>
            <button type="button" className="btn-glass" onClick={() => handleStep('skip')} disabled={!plan || plan.status !== 'active' || plan.tier === 'none'}>
              <SkipForward size={14} /> 跳过本期
            </button>
            {plan?.status === 'paused' ? (
              <button type="button" className="btn-glass accent" onClick={() => handleStep('resume')}>
                <PlayCircle size={14} /> 恢复补给计划
              </button>
            ) : (
              <button type="button" className="btn-glass" onClick={() => handleStep('pause')} disabled={!plan || plan.status !== 'active' || plan.tier === 'none'}>
                <PauseCircle size={14} /> 暂停提醒
              </button>
            )}
          </div>

          <div
            className="glass-subcard"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              background: 'rgba(247, 243, 236, 0.72)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              <ShieldCheck size={16} color="#267353" />
              <span><strong>透明承诺：</strong>按期确认 · 绝不自动扣款 · 随时一键暂停</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12.5, fontWeight: 500 }}>接收本家庭补货提醒</span>
              <button
                type="button"
                role="switch"
                aria-checked={household.replenishmentAuth}
                aria-label={`开关${household.label}补货提醒`}
                className={`ios-switch ${household.replenishmentAuth ? 'on' : ''}`}
                onClick={() => {
                  const res = domainStore.togglePermission('household', !household.replenishmentAuth, household.id);
                  pushToast(res.message, res.ok ? 'success' : 'error');
                }}
              >
                <span className="ios-switch-thumb" />
              </button>
            </div>
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <div className="card-kicker">灵活下单方式</div>
                <h3 className="card-title" style={{ marginTop: 2 }}>快捷鲜蛋补给</h3>
              </div>
              <SegmentedGlass
                layoutId="rhythm-purchase-mode"
                compact
                role="group"
                ariaLabel="购买方式切换"
                value={purchaseMode}
                onChange={setPurchaseMode}
                options={[
                  { value: 'single', label: '单次鲜蛋补给' },
                  { value: 'plan', label: '弹性周期确认' },
                ]}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {PRODUCT_SKUS.map((sku) => {
                const active = sku.id === currentSku.id;
                const recommended = household.roleTag === 'parents' && sku.id === LOWER_CHOLESTEROL_SKU_ID;
                return (
                  <button
                    key={sku.id}
                    type="button"
                    onClick={() => {
                      setSelectedSkuId(sku.id);
                      setSelectedQty(sku.specs[sku.specs.length - 1].quantityEggs);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 16,
                      border: active ? '1.5px solid var(--brand-orange)' : '1px solid rgba(255,255,255,0.85)',
                      background: active ? '#FFFFFF' : 'rgba(255,255,255,0.56)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{sku.shortName}</span>
                      {recommended && <span className="chip chip-orange" style={{ fontSize: 11 }}>爸妈家推荐</span>}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      {sku.highlights[0]}
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${currentSku.specs.length}, minmax(0, 1fr))`, gap: 8 }}>
              {currentSku.specs.map((spec) => (
                <button
                  key={spec.quantityEggs}
                  type="button"
                  className={`btn-glass ${validSpec.quantityEggs === spec.quantityEggs ? 'active' : ''}`}
                  style={{ flexDirection: 'column', gap: 2, padding: '10px 8px', borderRadius: 16 }}
                  onClick={() => setSelectedQty(spec.quantityEggs)}
                >
                  <span style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{spec.label}</span>
                  <span className="tabular" style={{ fontSize: 13.5, fontWeight: 600 }}>¥{spec.price}</span>
                </button>
              ))}
            </div>

            {purchaseMode === 'plan' && (
              <div className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>选择每期提醒确认周期（不自动扣款）</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[7, 10, 14, 21].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`btn-glass ${cadenceDays === d ? 'active' : ''}`}
                      style={{ flex: 1, padding: '7px 8px', fontSize: 12.5 }}
                      onClick={() => setCadenceDays(d)}
                    >
                      每 {d} 天
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>本次应付</div>
                <div className="tabular" style={{ fontSize: 22, fontWeight: 600 }}>¥{validSpec.price}</div>
              </div>
              <ConnectedPillButton
                label={purchaseMode === 'plan' ? '开启周期并确认首期' : '确认本次补给'}
                onClick={handleConfirmPurchase}
              />
            </div>
          </section>

          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={16} color="var(--brand-orange-deep)" />
              <h3 className="card-title">家庭习惯校准</h3>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span className="muted">在家吃蛋人数</span>
                <strong className="tabular">{household.peopleCount} 人</strong>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={household.peopleCount}
                onChange={(e) => {
                  const peopleCount = Number(e.target.value);
                  domainStore.updateHouseholdHabits(household.id, {
                    peopleCount,
                    dailyConsumption: household.dailyConsumption,
                    deliveryPreference: household.deliveryPreference,
                  });
                }}
                className="warm-slider"
                aria-label="在家吃蛋人数"
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span className="muted">日均吃蛋量</span>
                <strong className="tabular">{household.dailyConsumption} 枚 / 天</strong>
              </div>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={household.dailyConsumption}
                onChange={(e) => {
                  const dailyConsumption = Number(e.target.value);
                  domainStore.updateHouseholdHabits(household.id, {
                    peopleCount: household.peopleCount,
                    dailyConsumption,
                    deliveryPreference: household.deliveryPreference,
                  });
                }}
                className="warm-slider"
                aria-label="日均吃蛋量"
              />
            </div>

            <div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginBottom: 8 }}>偏爱配送时段</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(Object.keys(DELIVERY_PREFERENCE_LABELS) as Array<Household['deliveryPreference']>).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    className={`btn-glass ${household.deliveryPreference === pref ? 'active' : ''}`}
                    style={{ padding: '7px 12px', fontSize: 12.5 }}
                    onClick={() => {
                      const res = domainStore.updateHouseholdHabits(household.id, {
                        peopleCount: household.peopleCount,
                        dailyConsumption: household.dailyConsumption,
                        deliveryPreference: pref,
                      });
                      pushToast(res.message, res.ok ? 'success' : 'error');
                    }}
                  >
                    {DELIVERY_PREFERENCE_LABELS[pref]}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Add Family Modal */}
      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            key="add-family-backdrop"
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setAddModalOpen(false)}
          >
            <motion.div
              key="add-family-panel"
              className="modal-panel"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="添加家人的家"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div className="card-kicker">Multi-Home 家庭关爱</div>
                  <h3 className="card-title" style={{ marginTop: 2 }}>新增家人的鲜蛋档案</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  aria-label="关闭弹窗"
                  style={{ border: 'none', background: 'rgba(28,25,23,0.06)', width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center' }}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleAddHousehold} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  {([
                    { role: 'parents', label: '爸妈的家' },
                    { role: 'relative', label: '亲友的家' },
                  ] as const).map((item) => (
                    <button
                      key={item.role}
                      type="button"
                      className={`btn-glass ${newRole === item.role ? 'active' : ''}`}
                      onClick={() => {
                        setNewRole(item.role);
                        setNewLabel(item.label);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                  <span className="muted">家庭称呼</span>
                  <input className="glass-input" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} required />
                </label>

                <div className="grid-2" style={{ gap: 10 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                    <span className="muted">收货人</span>
                    <input className="glass-input" value={newRecipient} onChange={(e) => setNewRecipient(e.target.value)} required />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                    <span className="muted">食用人数</span>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      className="glass-input tabular"
                      value={newPeople}
                      onChange={(e) => setNewPeople(Number(e.target.value))}
                      required
                    />
                  </label>
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                  <span className="muted">收货地址</span>
                  <input className="glass-input" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} required />
                </label>

                <div className="glass-subcard" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  {pendingParentsBundleId
                    ? `建档后将自动配置「${BUNDLE_LABELS[pendingParentsBundleId]}（减胆固醇营养蛋）」，并自动解锁「家庭关爱专属礼」。`
                    : newRole === 'parents'
                      ? '将为爸妈默认配置「圣迪乐 减胆固醇营养蛋（胆固醇 339mg/100g，高蛋白 12.8g/100g，NSF 双认证）」，并自动解锁「家庭关爱专属礼」。'
                      : '将独立管理该家庭的收货地址、库存节奏与补货提醒授权。'}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                  <ConnectedPillButton type="submit" label="创建家庭档案" size="sm" />
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
