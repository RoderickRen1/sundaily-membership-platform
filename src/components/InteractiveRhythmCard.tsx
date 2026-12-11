import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {
  BUNDLE_LABELS,
  dateForDay,
  domainStore,
  formatShortDay,
  PRODUCT_SKUS,
  type Household,
  type InventoryForecast,
  type RhythmPlan,
} from '../domain';
import { useDomainState } from '../hooks/useDomain';
import { useToast } from './ToastProvider';
import { AnimatedNumber } from './AnimatedNumber';
import { SegmentedGlass } from './SegmentedGlass';
import { BrandLogo } from './BrandLogo';
import { EASE_IOS, SPRING_SHEET, SPRING_TACTILE } from '../styles/motion';

type CareMode = Exclude<RhythmPlan['tier'], 'none'>;

const CARE_MODES: Array<{ value: CareMode; label: string; sub: string }> = [
  { value: 'reminder', label: '轻问一句', sub: '快吃完时问一声' },
  { value: 'reorder', label: '一键常买', sub: '记住口味点一下就买' },
  { value: 'flex_plan', label: '定期鲜达', sub: '按天数提醒确认发货' },
  { value: 'family_care', label: '替爸妈操心', sub: '发货签收同步告诉你' },
];

const CARE_LABELS: Record<RhythmPlan['tier'], string> = {
  none: '按需体验',
  reminder: '轻问一句',
  reorder: '一键常买',
  flex_plan: '定期鲜达',
  family_care: '替爸妈操心',
};

interface InteractiveRhythmCardProps {
  household: Household;
  plan: RhythmPlan | null;
  forecast: InventoryForecast;
  lastDeliveryDay: number | null;
  cadenceDays: number;
  onChangeCadence: (days: number) => void;
}

export function InteractiveRhythmCard({
  household,
  plan,
  forecast,
  lastDeliveryDay,
  cadenceDays,
  onChangeCadence,
}: InteractiveRhythmCardProps) {
  const state = useDomainState();
  const { pushToast } = useToast();

  const currentRemaining = forecast.estimatedRemaining === null ? 0 : Math.max(0, Math.round(forecast.estimatedRemaining));
  const [sliderEggs, setSliderEggs] = useState(Math.min(30, currentRemaining));
  const [showLowFreq, setShowLowFreq] = useState(false);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    setSliderEggs(Math.min(30, currentRemaining));
  }, [household.id, currentRemaining]);

  const activeMode: CareMode = plan && plan.tier !== 'none' ? plan.tier : 'reorder';
  const sku = PRODUCT_SKUS.find((s) => s.id === household.preferredSkuId) ?? PRODUCT_SKUS[0];

  const commitStock = (nextEggs: number, note?: string, immediate = true) => {
    const clamped = Math.max(0, Math.min(60, Math.round(nextEggs)));
    setSliderEggs(Math.min(30, clamped));
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    const run = () => {
      const res = domainStore.adjustHouseholdRemainingEggs(household.id, clamped, note);
      if (immediate) pushToast(res.message, res.ok ? 'success' : 'error');
    };
    if (immediate) run();
    else debounceRef.current = window.setTimeout(run, 240);
  };

  const handleSelectMode = (mode: CareMode) => {
    const validQty = sku.specs[sku.specs.length - 1].quantityEggs;
    const res = domainStore.updateRhythmPlan(household.id, {
      tier: mode,
      status: 'active',
      skuId: sku.id,
      quantityPerPeriod: plan?.quantityPerPeriod ?? validQty,
      cadenceDays,
      scheduleMode: mode === 'flex_plan' ? 'regular_confirm' : 'on_demand',
    });
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  const handleCadencePick = (days: number) => {
    onChangeCadence(days);
    if (plan && plan.tier !== 'none') {
      domainStore.updateRhythmPlan(household.id, { cadenceDays: days });
    }
  };

  const handleStep = (step: 'defer_3d' | 'skip' | 'pause' | 'resume') => {
    const res = domainStore.stepRhythmPlan(household.id, step);
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  // Compute 30-day calendar nodes dynamically from live remaining stock, daily consumption, and cadenceDays
  const calendarDays = useMemo(() => {
    const daily = Math.max(0.5, household.dailyConsumption);
    const estDaysToEmpty = Math.max(0, Math.ceil(sliderEggs / daily));
    const emptyOffset = estDaysToEmpty;
    const firstDeliveryOffset = Math.max(1, Math.min(28, emptyOffset > 1 ? emptyOffset - 1 : 1));
    const deliveryOffsets = new Set<number>();
    for (let d = firstDeliveryOffset; d < 30; d += cadenceDays) {
      deliveryOffsets.add(d);
    }

    return Array.from({ length: 30 }, (_, idx) => {
      const dayNum = state.currentDay + idx;
      const iso = dateForDay(dayNum);
      const dayOfMonth = Number(iso.split('-')[2]);
      return {
        offset: idx,
        dayNum,
        label: idx === 0 ? '今' : String(dayOfMonth),
        shortDate: formatShortDay(dayNum),
        isToday: idx === 0,
        isEmptyDay: idx === emptyOffset && idx > 0 && idx < 30,
        isDelivery: deliveryOffsets.has(idx),
      };
    });
  }, [state.currentDay, sliderEggs, household.dailyConsumption, cadenceDays]);

  const previewCopy: Record<CareMode, string> = {
    reminder: `【圣迪乐轻提醒】按您家 ${household.peopleCount} 人吃蛋速度，约剩 ${Math.max(1, Math.min(4, sliderEggs))} 枚时会轻轻问您一声。需要再下单，不回复绝不打扰。`,
    reorder: `【常备已记住】${sku.shortName} · ${household.address}，下次点一下即可直接确认冷链发出，不用反复翻找。`,
    flex_plan: `【每 ${cadenceDays} 天轻确认】到点前 1 天发通知给您点头确认，您确认后才冷链发货，绝不自动扣款。`,
    family_care: `【家人签收同步】送往「${household.label}」的鲜蛋一旦冷链发出与签收，第一时间同步通知您，长辈不用操心操作。`,
  };

  const estDaysLeft = Math.ceil(sliderEggs / Math.max(0.5, household.dailyConsumption));
  const suggestedDay = state.currentDay + Math.max(1, estDaysLeft - 1);

  return (
    <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="card-kicker">
            {household.recipientName} · {lastDeliveryDay !== null ? `上次送达 ${formatShortDay(lastDeliveryDay)}` : '等待首次送达'}
          </div>
          <h2 className="card-title" style={{ marginTop: 3 }}>
            {household.label} · 鲜蛋小管家
          </h2>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {household.selectedBundleId && (
            <span className="chip chip-orange">{BUNDLE_LABELS[household.selectedBundleId]}</span>
          )}
          <span className={`chip ${plan?.status === 'paused' ? 'chip-silent' : 'chip-success'}`}>
            {plan ? `${CARE_LABELS[plan.tier]} · ${plan.status === 'active' ? '进行中' : plan.status === 'paused' ? '已暂停' : '已取消'}` : '一键常买'}
          </span>
        </div>
      </div>

      {/* Module 1: Interactive Egg Tray & Freshness Slider */}
      <div data-tour="c-rhythm-tray" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>家里还剩</span>
            <span className="tabular" style={{ fontSize: 30, fontWeight: 600, letterSpacing: '-0.03em' }}>
              <AnimatedNumber value={sliderEggs} />
            </span>
            <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>枚</span>
          </div>
          <div className="tabular" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--brand-orange-deep)' }}>
            {sliderEggs === 0
              ? '快见底啦 · 今天安排鲜蛋刚好接上'
              : `还能吃约 ${estDaysLeft} 天 · 建议 ${formatShortDay(suggestedDay)} 鲜蛋接上`}
          </div>
        </div>

        {/* 20-Slot Interactive Egg Tray */}
        <div className="egg-tray-grid" role="group" aria-label="互动鲜蛋托，点击蛋格设置剩余枚数">
          {Array.from({ length: 20 }, (_, i) => {
            const countVal = i + 1;
            const filled = countVal <= sliderEggs;
            return (
              <motion.button
                key={countVal}
                type="button"
                whileTap={{ scale: 0.9 }}
                transition={SPRING_TACTILE}
                className={`egg-slot-btn ${filled ? 'filled' : ''}`}
                aria-label={`设为还剩 ${countVal} 枚`}
                title={`点击设为还剩 ${countVal} 枚`}
                onClick={() => commitStock(countVal, `轻点蛋托校准余量至 ${countVal} 枚`, true)}
              />
            );
          })}
        </div>

        {/* Slider + 3 Everyday Life Micro-Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>拖动校准</span>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={sliderEggs}
              onChange={(e) => commitStock(Number(e.target.value), '滑轨校准家庭余量', false)}
              className="warm-slider"
              aria-label="拖动调整家里剩余鲜蛋枚数"
            />
            <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>
              {sliderEggs} / 30 枚
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-glass"
              style={{ padding: '7px 13px', fontSize: 12.5 }}
              onClick={() => commitStock(Math.max(0, sliderEggs - 2), '早餐吃了 2 枚', true)}
            >
              早餐吃了 2 枚 (-2)
            </button>
            <button
              type="button"
              className="btn-glass"
              style={{ padding: '7px 13px', fontSize: 12.5 }}
              onClick={() => commitStock(Math.max(0, sliderEggs - 4), '烘焙用了 4 枚', true)}
            >
              烘焙用了 4 枚 (-4)
            </button>
            <button
              type="button"
              className="btn-glass accent"
              style={{ padding: '7px 13px', fontSize: 12.5 }}
              onClick={() => commitStock(Math.min(30, sliderEggs + 20), '刚补了一盒鲜蛋', true)}
            >
              刚补了一盒 (+20)
            </button>
          </div>
        </div>
      </div>

      {/* Module 2: 4 Plain-Language Care Modes + Dynamic Preview Bubble */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11, paddingTop: 12, borderTop: '1px solid var(--glass-border-hairline)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>选一种你觉得最省心的照护方式</span>
          <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
            {CARE_MODES.find((m) => m.value === activeMode)?.sub}
          </span>
        </div>

        <SegmentedGlass
          layoutId="rhythm-care-mode"
          compact
          role="group"
          ariaLabel="家庭鲜蛋省心模式"
          value={activeMode}
          onChange={handleSelectMode}
          options={CARE_MODES.map((m) => ({ value: m.value, label: m.label }))}
        />

        <motion.div
          key={`${activeMode}-${cadenceDays}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_IOS }}
          style={{
            padding: '12px 14px',
            borderRadius: 18,
            background: 'rgba(255, 255, 255, 0.72)',
            border: '1px solid rgba(255, 106, 0, 0.16)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <BrandLogo variant="icon" height={30} style={{ borderRadius: '50%' }} />
          <div style={{ fontSize: 13, lineHeight: 1.58, color: 'var(--ink-primary)' }}>
            {previewCopy[activeMode]}
          </div>
        </motion.div>
      </div>

      {/* Future 30-Day Spring Rhythm Calendar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 12, borderTop: '1px solid var(--glass-border-hairline)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={14} color="var(--brand-orange-deep)" />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>未来 30 天鲜蛋节奏</span>
          </div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {[7, 10, 14, 21].map((d) => (
              <button
                key={d}
                type="button"
                className={`btn-glass ${cadenceDays === d ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => handleCadencePick(d)}
              >
                {d}天
              </button>
            ))}
          </div>
        </div>

        <div className="rhythm-cal-grid" aria-label="未来 30 天鲜蛋送蛋节奏日历">
          {calendarDays.map((cell) => (
            <div
              key={cell.dayNum}
              title={`${cell.shortDate}${cell.isDelivery ? ' · 建议送蛋日' : cell.isEmptyDay ? ' · 预计吃完日' : ''}`}
              className={`rhythm-cal-cell tabular ${cell.isToday ? 'today' : ''} ${cell.isEmptyDay ? 'empty-day' : ''} ${cell.isDelivery ? 'delivery-day' : ''}`}
            >
              <span>{cell.label}</span>
              {cell.isDelivery ? (
                <motion.span layout transition={SPRING_SHEET} className="rhythm-cal-dot" />
              ) : (
                <span style={{ height: 7 }} />
              )}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 11.5, color: 'var(--ink-secondary)' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span className="rhythm-cal-dot" /> 建议送蛋日
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', border: '1.5px dashed var(--status-warning)' }} /> 预计吃完日
            </span>
          </div>
          <span className="tabular">
            当前节奏：{household.peopleCount} 人 · 日均 {household.dailyConsumption} 枚
          </span>
        </div>
      </div>

      {/* Module 3: Collapsible Low-Frequency Controls + Minimal Promise Bar */}
      <div className="glass-subcard" style={{ background: 'rgba(247, 243, 236, 0.72)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
            <ShieldCheck size={16} color="#267353" />
            <span><strong>按期确认 · 绝不自动扣款 · 随时可停</strong></span>
          </div>

          <button
            type="button"
            onClick={() => setShowLowFreq((v) => !v)}
            aria-expanded={showLowFreq}
            style={{
              border: 'none',
              background: 'rgba(255,255,255,0.72)',
              borderRadius: 999,
              padding: '6px 12px',
              fontSize: 12,
              fontWeight: 500,
              color: 'var(--ink-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: household.replenishmentAuth && plan?.status !== 'paused' ? '#267353' : '#A8A199',
              }}
            />
            <span>需要临时调一下这次？</span>
            {showLowFreq ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {showLowFreq && (
            <motion.div
              key="low-freq-panel"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_IOS }}
              style={{ overflow: 'hidden' }}
            >
              <div style={{ paddingTop: 10, borderTop: '1px solid var(--glass-border-hairline)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn-glass" onClick={() => handleStep('defer_3d')} disabled={!plan || plan.status !== 'active' || plan.tier === 'none'}>
                    <Clock size={14} /> 延后 3 天
                  </button>
                  <button type="button" className="btn-glass" onClick={() => handleStep('skip')} disabled={!plan || plan.status !== 'active' || plan.tier === 'none'}>
                    <SkipForward size={14} /> 跳过本期
                  </button>
                  {plan?.status === 'paused' ? (
                    <button type="button" className="btn-glass accent" onClick={() => handleStep('resume')}>
                      <PlayCircle size={14} /> 恢复计划
                    </button>
                  ) : (
                    <button type="button" className="btn-glass" onClick={() => handleStep('pause')} disabled={!plan || plan.status !== 'active' || plan.tier === 'none'}>
                      <PauseCircle size={14} /> 暂停提醒
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 500 }}>接收「{household.label}」补货提醒</span>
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
