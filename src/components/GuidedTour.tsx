import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { TOUR_STORAGE_KEY, type Side, type TourSideState, type TourStepStatus } from '../domain';
import type { AppRoute } from './Topbar';
import { SPRING_SHEET } from '../styles/motion';

export const TOUR_KEY = TOUR_STORAGE_KEY;

export type TourStatus = TourStepStatus;
export type TourPersistence = TourSideState;

export function readTourPersistence(): TourPersistence {
  try {
    const raw = window.localStorage.getItem(TOUR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TourPersistence>;
      const valid = (v: unknown): v is TourStatus => v === 'pending' || v === 'completed' || v === 'skipped';
      return {
        consumer: valid(parsed.consumer) ? parsed.consumer : 'pending',
        admin: valid(parsed.admin) ? parsed.admin : 'pending',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { consumer: 'pending', admin: 'pending' };
}

export function writeTourPersistence(next: TourPersistence): void {
  try {
    window.localStorage.setItem(TOUR_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function resetTourPersistence(): TourPersistence {
  const initial: TourPersistence = { consumer: 'pending', admin: 'pending' };
  writeTourPersistence(initial);
  return initial;
}

interface TourStep {
  id: string;
  route: AppRoute;
  anchor: string;
  title: string;
  body: string;
  cta: string;
}

const CONSUMER_STEPS: TourStep[] = [
  {
    id: 'c1',
    route: '/c/home',
    anchor: 'c-home-predict',
    title: '一眼看懂家里还剩多少蛋',
    body: '这里会按你家人数自动估算余量与补货窗口。点一下「正好需要」或「还有库存」，系统立刻重新校准，绝不盲目催单。',
    cta: '下一步',
  },
  {
    id: 'c2',
    route: '/c/rhythm',
    anchor: 'c-rhythm-bundles',
    title: '按家庭结构，一眼选对营养蛋',
    body: '不确定买哪款？这里按「全家福、儿童、成人、青老年」配好了组合。点开即可一键应用到补给计划，还能直接给「爸妈的家」配好减胆固醇蛋。',
    cta: '下一步',
  },
  {
    id: 'c3',
    route: '/c/card',
    anchor: 'c-card-sundial',
    title: '日晷蛋卡：约蛋、绑卡、送亲友',
    body: '点一下即可预约本期鲜蛋，小蛋黄磁贴会滑向下一期；上方还能体验「轻揭易撕贴绑新卡」和「日出破壳心意转赠」。',
    cta: '下一步',
  },
  {
    id: 'c4',
    route: '/c/home',
    anchor: 'topbar-side-switch',
    title: '随时切到运营台，看实时联动',
    body: '你在消费者端的每一次选套餐、约蛋或反馈，都会毫秒级同步到内部运营台。点这里随时切换视角，旁边的「?」可随时重温引导。',
    cta: '开始体验',
  },
];

const ADMIN_STEPS: TourStep[] = [
  {
    id: 'b1',
    route: '/b/overview',
    anchor: 'b-overview-queue',
    title: '每天先看这：P0 售后永远置顶',
    body: '运营台已按优先级自动排好今日待办——破损售后永远排在 P0 第一位，其次是待发鲜蛋、补货窗家庭与续卡提醒，点按钮就能直接处理。',
    cta: '下一步',
  },
  {
    id: 'b2',
    route: '/b/households',
    anchor: 'b-households-profile',
    title: '看清一个家庭的 360° 全貌',
    body: '同一家庭跨平台的记录合并在 OneID 档案里；「我的家 / 爸妈的家」各自独立看消耗曲线，C 端刚选的人群套餐标签也会实时亮在这里。',
    cta: '下一步',
  },
  {
    id: 'b3',
    route: '/b/decisions',
    anchor: 'b-decisions-guardrails',
    title: '6 步信任护栏：该问才问，绝不打扰',
    body: '只要有在办售后、未授权、在途订单或仍在频控内，发送按钮会被系统自动锁定；全部通过才会放行，点一下就能向 C 端发送温和询问。',
    cta: '下一步',
  },
  {
    id: 'b4',
    route: '/b/fulfillment',
    anchor: 'b-fulfillment-tabs',
    title: '发货与理赔，一步实时回写 C 端',
    body: '在这里处理冷链发出、送达签收、续卡礼与售后理赔：签收会自动给 C 端家庭回补库存，售后结案后触达静默也会自动解禁。',
    cta: '开始今日运营',
  },
];

interface TargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Placement = 'bottom' | 'top' | 'right' | 'left' | 'dock-br' | 'mobile';

interface CoachmarkPosition {
  placement: Placement;
  left: number;
  top: number;
  arrowStyle?: React.CSSProperties;
}

interface GuidedTourProps {
  open: boolean;
  side: Side;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onFinish: (status: 'completed' | 'skipped') => void;
}

const PAD = 8;
const CARD_W = 360;
const CARD_H_EST = 228;
const SAFE_MARGIN = 16;

function computePlacement(rect: TargetRect, vw: number, vh: number): CoachmarkPosition {
  if (vw <= 768) {
    return { placement: 'mobile', left: 12, top: Math.max(80, vh - 260) };
  }

  // Tall element (>62% viewport height) -> dock neatly bottom-right without obstructing
  if (rect.height > vh * 0.62) {
    return {
      placement: 'dock-br',
      left: Math.max(SAFE_MARGIN, vw - CARD_W - 24),
      top: Math.max(SAFE_MARGIN, vh - CARD_H_EST - 24),
    };
  }

  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const clampX = (x: number) => Math.max(SAFE_MARGIN, Math.min(vw - CARD_W - SAFE_MARGIN, x));
  const clampY = (y: number) => Math.max(SAFE_MARGIN, Math.min(vh - CARD_H_EST - SAFE_MARGIN, y));

  // 1. Bottom
  if (rect.y + rect.height + 16 + CARD_H_EST <= vh - SAFE_MARGIN) {
    const left = clampX(cx - CARD_W / 2);
    const arrowLeft = Math.max(24, Math.min(CARD_W - 36, cx - left - 6));
    return {
      placement: 'bottom',
      left,
      top: rect.y + rect.height + 14,
      arrowStyle: { top: -6, left: arrowLeft, borderRight: 'none', borderBottom: 'none' },
    };
  }

  // 2. Top
  if (rect.y - 16 - CARD_H_EST >= SAFE_MARGIN) {
    const left = clampX(cx - CARD_W / 2);
    const arrowLeft = Math.max(24, Math.min(CARD_W - 36, cx - left - 6));
    return {
      placement: 'top',
      left,
      top: rect.y - CARD_H_EST - 14,
      arrowStyle: { bottom: -6, left: arrowLeft, borderLeft: 'none', borderTop: 'none' },
    };
  }

  // 3. Right
  if (rect.x + rect.width + 16 + CARD_W <= vw - SAFE_MARGIN) {
    const top = clampY(cy - CARD_H_EST / 2);
    const arrowTop = Math.max(24, Math.min(CARD_H_EST - 36, cy - top - 6));
    return {
      placement: 'right',
      left: rect.x + rect.width + 14,
      top,
      arrowStyle: { left: -6, top: arrowTop, borderTop: 'none', borderRight: 'none' },
    };
  }

  // 4. Left
  if (rect.x - 16 - CARD_W >= SAFE_MARGIN) {
    const top = clampY(cy - CARD_H_EST / 2);
    const arrowTop = Math.max(24, Math.min(CARD_H_EST - 36, cy - top - 6));
    return {
      placement: 'left',
      left: rect.x - CARD_W - 14,
      top,
      arrowStyle: { right: -6, top: arrowTop, borderBottom: 'none', borderLeft: 'none' },
    };
  }

  // Fallback dock bottom-right
  return {
    placement: 'dock-br',
    left: Math.max(SAFE_MARGIN, vw - CARD_W - 24),
    top: Math.max(SAFE_MARGIN, vh - CARD_H_EST - 24),
  };
}

export function GuidedTour({ open, side, route, onNavigate, onFinish }: GuidedTourProps) {
  const steps = side === 'consumer' ? CONSUMER_STEPS : ADMIN_STEPS;
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];

  // Reset step index when tour opens or side changes
  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open, side]);

  // Navigate to step's route if needed
  useEffect(() => {
    if (!open || !currentStep) return;
    if (route !== currentStep.route) {
      onNavigate(currentStep.route);
    }
  }, [open, currentStep, route, onNavigate]);

  const measureAnchor = useCallback(
    (shouldScroll: boolean) => {
      if (!open || !currentStep) return;
      const el = document.querySelector<HTMLElement>(`[data-tour="${currentStep.anchor}"]`);
      if (!el) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      if (shouldScroll) {
        const rawRect = el.getBoundingClientRect();
        const isTopbar = currentStep.anchor.startsWith('topbar-');
        if (!isTopbar) {
          if (vw <= 768) {
            // Mobile: position target comfortably in upper viewport below topbar
            const targetY = Math.max(0, window.scrollY + rawRect.top - 78);
            window.scrollTo({ top: targetY, behavior: 'smooth' });
          } else if (rawRect.top < 86 || rawRect.bottom > vh - 40) {
            const targetY = Math.max(0, window.scrollY + rawRect.top - 96);
            window.scrollTo({ top: targetY, behavior: 'smooth' });
          }
        }
      }

      const b = el.getBoundingClientRect();
      const clampedHeight = vw <= 768 ? Math.min(b.height, vh * 0.44) : Math.min(b.height, vh - 108);
      setRect({
        x: Math.max(4, b.left - PAD),
        y: Math.max(4, b.top - PAD),
        width: Math.min(vw - 8, b.width + PAD * 2),
        height: Math.max(40, clampedHeight + PAD * 2),
      });
    },
    [open, currentStep],
  );

  // Measure after route transition settles
  useLayoutEffect(() => {
    if (!open || !currentStep) return;
    const t1 = window.setTimeout(() => measureAnchor(true), 260);
    const t2 = window.setTimeout(() => measureAnchor(false), 560);
    const t3 = window.setTimeout(() => measureAnchor(false), 820);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [open, currentStep, route, measureAnchor]);

  // Keep spotlight synced on resize & scroll via rAF
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const onSync = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        measureAnchor(false);
      });
    };
    window.addEventListener('resize', onSync, { passive: true });
    window.addEventListener('scroll', onSync, { passive: true });
    return () => {
      window.removeEventListener('resize', onSync);
      window.removeEventListener('scroll', onSync);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [open, measureAnchor]);

  const handleNext = useCallback(() => {
    if (stepIndex < steps.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      if (side === 'admin') onNavigate('/b/overview');
      onFinish('completed');
    }
  }, [stepIndex, steps.length, side, onNavigate, onFinish]);

  const handlePrev = useCallback(() => {
    if (stepIndex > 0) setStepIndex((i) => i - 1);
  }, [stepIndex]);

  const handleSkip = useCallback(() => {
    onFinish('skipped');
  }, [onFinish]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleNext, handlePrev, handleSkip]);

  const pos: CoachmarkPosition = rect
    ? computePlacement(rect, viewport.w, viewport.h)
    : { placement: viewport.w <= 768 ? 'mobile' : 'dock-br', left: Math.max(16, viewport.w - CARD_W - 24), top: Math.max(90, viewport.h - CARD_H_EST - 24) };

  const isMobile = pos.placement === 'mobile';

  return (
    <AnimatePresence>
      {open && currentStep && (
        <motion.div
          key="guided-tour-root"
          className="tour-overlay-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          aria-modal="true"
          role="dialog"
          aria-label={side === 'consumer' ? '消费者端首次使用引导' : '运营台首次使用引导'}
        >
          {/* Warm Deep Coffee Semi-Transparent SVG Spotlight Mask */}
          <svg className="tour-mask-svg" aria-hidden="true">
            <defs>
              <mask id="sundaily-tour-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {rect && (
                  <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={22}
                    ry={22}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(28, 23, 18, 0.44)"
              mask="url(#sundaily-tour-mask)"
            />
          </svg>

          {/* Clickable Backdrop Outside Highlight (does not swallow coachmark clicks) */}
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 85 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) handleSkip();
            }}
          />

          {/* Smooth Spring Warm-Orange Highlight Ring */}
          {rect && (
            <motion.div
              className="tour-highlight-ring"
              initial={false}
              animate={{
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height,
              }}
              transition={SPRING_SHEET}
              aria-hidden="true"
            />
          )}

          {/* Warm Frosted Glass Coachmark Card */}
          <motion.div
            key={`${side}-${currentStep.id}`}
            className={`tour-coachmark ${isMobile ? 'mobile-sheet' : ''}`}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              ...(isMobile ? {} : { left: pos.left, top: pos.top }),
            }}
            exit={{ opacity: 0, scale: 0.96, y: 6, transition: { duration: 0.16 } }}
            transition={SPRING_SHEET}
            style={isMobile ? undefined : { left: pos.left, top: pos.top }}
          >
            {!isMobile && pos.arrowStyle && (
              <span className="tour-coachmark-arrow" style={pos.arrowStyle} aria-hidden="true" />
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span className="chip chip-orange tabular" style={{ fontSize: 11.5 }}>
                <Sparkles size={12} />
                {side === 'consumer' ? '消费者端引导' : '运营台上手'} · {stepIndex + 1} / {steps.length}
              </span>
              <button
                type="button"
                onClick={handleSkip}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: 12.5,
                  color: 'var(--ink-secondary)',
                  padding: '4px 6px',
                }}
              >
                跳过引导
              </button>
            </div>

            <div className="tour-dots" aria-hidden="true">
              {steps.map((s, idx) => (
                <span
                  key={s.id}
                  className={`tour-dot ${idx === stepIndex ? 'active' : idx < stepIndex ? 'done' : ''}`}
                />
              ))}
            </div>

            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--ink-primary)' }}>
                {currentStep.title}
              </h3>
              <p style={{ margin: '7px 0 0', fontSize: 13.5, lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
                {currentStep.body}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 2 }}>
              {stepIndex > 0 ? (
                <button
                  type="button"
                  className="btn-glass"
                  style={{ padding: '7px 14px', fontSize: 13 }}
                  onClick={handlePrev}
                >
                  <ArrowLeft size={14} /> 上一步
                </button>
              ) : (
                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>支持键盘 ← / → / Esc</span>
              )}

              <button
                type="button"
                className="btn-glass active"
                style={{ padding: '8px 18px', fontSize: 13 }}
                onClick={handleNext}
              >
                <span>{currentStep.cta}</span>
                {stepIndex < steps.length - 1 && <ArrowRight size={14} />}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
