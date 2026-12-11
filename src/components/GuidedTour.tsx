import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Compass, Hand, Sparkles } from 'lucide-react';
import type { Side, TourSideState, TourStepStatus } from '../domain';
import type { AppRoute } from './Topbar';
import { SPRING_SHEET } from '../styles/motion';

export const CONSUMER_TOUR_DONE_KEY = 'sundaily_v32_c_tour_done';
export const ADMIN_TOUR_DONE_KEY = 'sundaily_v32_b_tour_done';

export type TourStatus = TourStepStatus;
export type TourPersistence = TourSideState;

function parseTourStatus(raw: string | null): TourStatus {
  if (raw === 'completed' || raw === 'skipped') return raw;
  if (raw === '1' || raw === 'true') return 'completed';
  return 'pending';
}

export function readTourPersistence(): TourPersistence {
  try {
    return {
      consumer: parseTourStatus(window.localStorage.getItem(CONSUMER_TOUR_DONE_KEY)),
      admin: parseTourStatus(window.localStorage.getItem(ADMIN_TOUR_DONE_KEY)),
    };
  } catch {
    return { consumer: 'pending', admin: 'pending' };
  }
}

export function writeTourPersistence(next: TourPersistence): void {
  try {
    if (next.consumer === 'pending') {
      window.localStorage.removeItem(CONSUMER_TOUR_DONE_KEY);
    } else {
      window.localStorage.setItem(CONSUMER_TOUR_DONE_KEY, next.consumer);
    }
    if (next.admin === 'pending') {
      window.localStorage.removeItem(ADMIN_TOUR_DONE_KEY);
    } else {
      window.localStorage.setItem(ADMIN_TOUR_DONE_KEY, next.admin);
    }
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
  whatFor: string;
  howToUse: string;
  cta: string;
}

const CONSUMER_STEPS: TourStep[] = [
  {
    id: 'c1',
    route: '/c/home',
    anchor: 'c-home-predict',
    title: '首页 · 会员总览与余量预测',
    whatFor: '一眼看清家里还剩几枚蛋、大概何时该补货，不用自己记日子。',
    howToUse: '点右侧「正好需要 / 还有库存」一键校准节奏，或点「立即预约鲜蛋」快速补给。',
    cta: '下一步',
  },
  {
    id: 'c2',
    route: '/c/rhythm',
    anchor: 'c-rhythm-tray',
    title: '家庭补给 · 互动鲜蛋托与自由选蛋',
    whatFor: '直观记录家里和爸妈家的鲜蛋余量，挑最省心的补货方式。',
    howToUse: '点蛋托里的鸡蛋、拖滑杆或点「早餐吃了 2 枚」更新余量；下面选「轻问一句 / 定期鲜达」和未来 30 天送蛋日，右侧选蛋下单。',
    cta: '下一步',
  },
  {
    id: 'c3',
    route: '/c/card',
    anchor: 'c-card-sundial',
    title: '日晷蛋卡 · 12 期年卡管理与礼赠',
    whatFor: '集中查看实体/电子年卡的 12 期兑换进度、有效期与礼赠状态。',
    howToUse: '随时预约本期冷链发蛋，也可体验「轻揭易撕贴绑新卡」或给亲友送一份鲜蛋祝福。',
    cta: '下一步',
  },
  {
    id: 'c4',
    route: '/c/trace',
    anchor: 'c-trace-panel',
    title: '品质溯源 · 每枚鲜蛋的安心档案',
    whatFor: '查产地牧场、蛋鸡日龄、48h 冷链温控与 NSF 可生食 / 无抗双认证。',
    howToUse: '点选上方近期批次或输入蛋壳喷码看 5 步全链路质检，顶部还可切到「完美煮蛋时间尺」。',
    cta: '下一步',
  },
  {
    id: 'c5',
    route: '/c/account',
    anchor: 'c-account-overview',
    title: '我的与售后客服 · 礼遇与破损兜底',
    whatFor: '查全渠道订单、阳光值与会员礼遇，提供山姆式破损极速兜底。',
    howToUse: '入会礼积分可直接抵扣买下一盒蛋；遇破损或超期订单，点「售后中心」或右上角耳机图标直连鲜蛋云管家。',
    cta: '下一步',
  },
  {
    id: 'c6',
    route: '/c/home',
    anchor: 'topbar-side-switch',
    title: '运营台联动 · 一键切换 C/B 双端',
    whatFor: '随时切换消费者端与内部运营台，直观体验全域实时数据联动。',
    howToUse: '点右上角「运营台」即可切到 B 端，你在 C 端刚领的礼、下的单、提的售后都会实时同步展示。',
    cta: '开始体验',
  },
];

const ADMIN_STEPS: TourStep[] = [
  {
    id: 'b1',
    route: '/b/overview',
    anchor: 'b-overview-queue',
    title: '经营概览 · P0 售后永远置顶',
    whatFor: '运营台已按优先级排好今日待办，破损售后永远排在 P0 第一位。',
    howToUse: '直接点右侧按钮处理破损理赔、冷链发出、补货提醒与续卡礼遇，右侧实时流同步 C 端动态。',
    cta: '下一步',
  },
  {
    id: 'b2',
    route: '/b/households',
    anchor: 'b-households-profile',
    title: '家庭档案 · OneID 360° 全貌',
    whatFor: '把同一家庭跨平台订单与「我的家 / 爸妈的家」消耗曲线合并在一处查看。',
    howToUse: '左侧切换不同家庭，查看人群营养套餐标签、历史订单与实时消耗预测。',
    cta: '下一步',
  },
  {
    id: 'b3',
    route: '/b/decisions',
    anchor: 'b-decisions-guardrails',
    title: '智能触达 · 6 步信任护栏',
    whatFor: '该问才问、绝不打扰——有在办售后、未授权或频控内会自动锁定发送。',
    howToUse: '查看 6 项护栏判定结果，全部放行后点一下即可向 C 端发送温和补货询问。',
    cta: '下一步',
  },
  {
    id: 'b4',
    route: '/b/fulfillment',
    anchor: 'b-fulfillment-tabs',
    title: '履约工单 · 发货与理赔即时回写',
    whatFor: '集中处理鲜蛋冷链发货、送达签收、蛋卡续约与极速理赔工单。',
    howToUse: '点「冷链发出 / 确认送达」自动回补 C 端家庭库存，结案售后立即解禁触达静默。',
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
const CARD_W_DEFAULT = 392;
const CARD_H_DEFAULT = 310;
const SAFE_MARGIN = 16;
const GAP = 16;

function boxesOverlap(
  a: { left: number; top: number; right: number; bottom: number },
  b: { left: number; top: number; right: number; bottom: number },
): boolean {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

function computePlacement(
  rect: TargetRect,
  vw: number,
  vh: number,
  cardW: number,
  cardH: number,
  preferBottomFirst: boolean,
): CoachmarkPosition {
  if (vw <= 768) {
    return { placement: 'mobile', left: 12, top: Math.max(80, vh - cardH - 16) };
  }

  const effectiveW = Math.min(cardW, vw - SAFE_MARGIN * 2);
  const effectiveH = Math.min(cardH, vh - SAFE_MARGIN * 2);

  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const clampX = (x: number) => Math.max(SAFE_MARGIN, Math.min(vw - effectiveW - SAFE_MARGIN, x));
  const clampY = (y: number) => Math.max(SAFE_MARGIN, Math.min(vh - effectiveH - SAFE_MARGIN, y));

  const targetBox = {
    left: rect.x - 4,
    top: rect.y - 4,
    right: rect.x + rect.width + 4,
    bottom: rect.y + rect.height + 4,
  };

  const tryBottom = (): CoachmarkPosition | null => {
    const top = rect.y + rect.height + GAP;
    if (top + effectiveH > vh - SAFE_MARGIN) return null;
    const left = clampX(cx - effectiveW / 2);
    const arrowLeft = Math.max(24, Math.min(effectiveW - 36, cx - left - 6));
    return {
      placement: 'bottom',
      left,
      top,
      arrowStyle: { top: -6, left: arrowLeft, borderRight: 'none', borderBottom: 'none' },
    };
  };

  const tryTop = (): CoachmarkPosition | null => {
    const top = rect.y - GAP - effectiveH;
    if (top < SAFE_MARGIN) return null;
    const left = clampX(cx - effectiveW / 2);
    const arrowLeft = Math.max(24, Math.min(effectiveW - 36, cx - left - 6));
    return {
      placement: 'top',
      left,
      top,
      arrowStyle: { bottom: -6, left: arrowLeft, borderLeft: 'none', borderTop: 'none' },
    };
  };

  const tryRight = (): CoachmarkPosition | null => {
    const left = rect.x + rect.width + GAP;
    if (left + effectiveW > vw - SAFE_MARGIN) return null;
    const top = clampY(cy - effectiveH / 2);
    const arrowTop = Math.max(28, Math.min(effectiveH - 36, cy - top - 6));
    return {
      placement: 'right',
      left,
      top,
      arrowStyle: { left: -6, top: arrowTop, borderTop: 'none', borderRight: 'none' },
    };
  };

  const tryLeft = (): CoachmarkPosition | null => {
    const left = rect.x - GAP - effectiveW;
    if (left < SAFE_MARGIN) return null;
    const top = clampY(cy - effectiveH / 2);
    const arrowTop = Math.max(28, Math.min(effectiveH - 36, cy - top - 6));
    return {
      placement: 'left',
      left,
      top,
      arrowStyle: { right: -6, top: arrowTop, borderBottom: 'none', borderLeft: 'none' },
    };
  };

  const attempts = preferBottomFirst
    ? [tryBottom, tryLeft, tryRight, tryTop]
    : [tryLeft, tryRight, tryBottom, tryTop];

  for (const fn of attempts) {
    const candidate = fn();
    if (!candidate) continue;
    const cardBox = {
      left: candidate.left,
      top: candidate.top,
      right: candidate.left + effectiveW,
      bottom: candidate.top + effectiveH,
    };
    if (!boxesOverlap(cardBox, targetBox)) {
      return candidate;
    }
  }

  // Fallback: dock bottom-right or bottom-left away from target center
  const dockLeft = cx > vw * 0.55 ? SAFE_MARGIN + 8 : Math.max(SAFE_MARGIN, vw - effectiveW - 24);
  return {
    placement: 'dock-br',
    left: dockLeft,
    top: Math.max(SAFE_MARGIN, vh - effectiveH - 24),
  };
}

export function GuidedTour({ open, side, route, onNavigate, onFinish }: GuidedTourProps) {
  const steps = side === 'consumer' ? CONSUMER_STEPS : ADMIN_STEPS;
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [cardSize, setCardSize] = useState({ w: CARD_W_DEFAULT, h: CARD_H_DEFAULT });
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const coachmarkRef = useRef<HTMLDivElement | null>(null);

  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];

  // Reset to step 0 whenever tour opens or side changes
  useEffect(() => {
    if (open) {
      setStepIndex(0);
      setRect(null);
    }
  }, [open, side]);

  // Navigate to step's route if needed
  useEffect(() => {
    if (!open || !currentStep) return;
    if (route !== currentStep.route) {
      setRect(null);
      onNavigate(currentStep.route);
    }
  }, [open, currentStep, route, onNavigate]);

  // Measure coachmark card size dynamically so clamping never clips buttons
  useLayoutEffect(() => {
    if (!open || !coachmarkRef.current) return;
    const el = coachmarkRef.current;
    const measureCard = () => {
      const w = el.offsetWidth || CARD_W_DEFAULT;
      const h = el.offsetHeight || CARD_H_DEFAULT;
      setCardSize((prev) => (Math.abs(prev.w - w) > 2 || Math.abs(prev.h - h) > 2 ? { w, h } : prev));
    };
    measureCard();
    const raf = window.requestAnimationFrame(measureCard);
    return () => window.cancelAnimationFrame(raf);
  }, [open, stepIndex, side, viewport.w]);

  const measureAnchor = useCallback(
    (shouldScroll: boolean): boolean => {
      if (!open || !currentStep) return false;
      if (route !== currentStep.route) return false;

      const el = document.querySelector<HTMLElement>(`[data-tour="${currentStep.anchor}"]`);
      if (!el) return false;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      const initialBox = el.getBoundingClientRect();
      if (initialBox.width < 10 || initialBox.height < 10) return false;

      const isTopbar = currentStep.anchor.startsWith('topbar-');
      if (shouldScroll && !isTopbar) {
        if (vw <= 768) {
          const targetY = Math.max(0, window.scrollY + initialBox.top - 76);
          window.scrollTo({ top: targetY, behavior: 'auto' });
        } else {
          const needsScroll = initialBox.top < 88 || initialBox.bottom > vh - 40;
          if (needsScroll) {
            const targetY = Math.max(0, window.scrollY + initialBox.top - 104);
            window.scrollTo({ top: targetY, behavior: 'auto' });
          }
        }
      }

      const b = el.getBoundingClientRect();
      const maxH = vw <= 768 ? Math.min(b.height, vh * 0.34) : Math.min(b.height, vh - 120);
      const clampedTop = Math.max(6, b.top - PAD);
      const maxVisibleH = Math.max(40, Math.min(maxH + PAD * 2, vh - clampedTop - 12));

      setRect({
        x: Math.max(4, b.left - PAD),
        y: clampedTop,
        width: Math.min(vw - 8, b.width + PAD * 2),
        height: maxVisibleH,
      });
      return true;
    },
    [open, currentStep, route],
  );

  // Wait for new route DOM + Framer Motion settle, then measure accurately
  useEffect(() => {
    if (!open || !currentStep) return;
    if (route !== currentStep.route) {
      setRect(null);
      return;
    }

    let scrolled = false;
    let settledCount = 0;

    const tryMeasure = () => {
      const ok = measureAnchor(!scrolled);
      if (ok) {
        scrolled = true;
        settledCount += 1;
      }
    };

    tryMeasure();
    const poll = window.setInterval(() => {
      tryMeasure();
      if (settledCount >= 6) {
        window.clearInterval(poll);
      }
    }, 80);

    const tLate = window.setTimeout(() => measureAnchor(false), 420);
    const tFinal = window.setTimeout(() => measureAnchor(false), 760);

    return () => {
      window.clearInterval(poll);
      window.clearTimeout(tLate);
      window.clearTimeout(tFinal);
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
      setRect(null);
      setStepIndex((i) => i + 1);
    } else {
      if (side === 'consumer') onNavigate('/c/home');
      if (side === 'admin') onNavigate('/b/overview');
      onFinish('completed');
    }
  }, [stepIndex, steps.length, side, onNavigate, onFinish]);

  const handlePrev = useCallback(() => {
    if (stepIndex > 0) {
      setRect(null);
      setStepIndex((i) => i - 1);
    }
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

  const preferBottom = currentStep ? currentStep.anchor.startsWith('topbar-') || currentStep.anchor === 'c-trace-panel' : false;

  const pos: CoachmarkPosition = rect
    ? computePlacement(rect, viewport.w, viewport.h, cardSize.w, cardSize.h, preferBottom)
    : {
        placement: viewport.w <= 768 ? 'mobile' : 'dock-br',
        left: Math.max(SAFE_MARGIN, viewport.w - cardSize.w - 24),
        top: Math.max(90, viewport.h - cardSize.h - 24),
      };

  const isMobile = pos.placement === 'mobile';
  const progressPct = Math.round(((stepIndex + 1) / steps.length) * 100);

  return (
    <AnimatePresence>
      {open && currentStep && (
        <motion.div
          key="guided-tour-root"
          className="tour-overlay-root"
          data-testid="guided-tour-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          aria-modal="true"
          role="dialog"
          aria-label={side === 'consumer' ? '消费者端 6 步操作引导' : '运营台操作引导'}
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

          {/* Clickable Backdrop Outside Highlight */}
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
            ref={coachmarkRef}
            key={`${side}-${currentStep.id}`}
            className={`tour-coachmark ${isMobile ? 'mobile-sheet' : ''}`}
            data-testid="guided-tour-card"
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

            {/* Header: Step Counter + Skip */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span className="chip chip-orange tabular" style={{ fontSize: 12, fontWeight: 600 }}>
                <Sparkles size={12} />
                第 {stepIndex + 1} / {steps.length} 步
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

            {/* Progress Bar + Dots */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="tour-progress-track" aria-hidden="true">
                <div className="tour-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <div className="tour-dots" aria-hidden="true">
                {steps.map((s, idx) => (
                  <span
                    key={s.id}
                    className={`tour-dot ${idx === stepIndex ? 'active' : idx < stepIndex ? 'done' : ''}`}
                  />
                ))}
              </div>
            </div>

            {/* Page Title */}
            <h3
              style={{
                margin: 0,
                fontSize: 17.5,
                fontWeight: 600,
                letterSpacing: '-0.01em',
                color: 'var(--ink-primary)',
                lineHeight: 1.3,
              }}
            >
              {currentStep.title}
            </h3>

            {/* Two Clear Plain-Language Guidance Blocks */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="tour-field-card">
                <div className="tour-field-label">
                  <Compass size={12} /> 这一页是干嘛的
                </div>
                <p className="tour-field-text">{currentStep.whatFor}</p>
              </div>

              <div className="tour-field-card action">
                <div className="tour-field-label action">
                  <Hand size={12} /> 你可以怎么点
                </div>
                <p className="tour-field-text">{currentStep.howToUse}</p>
              </div>
            </div>

            {/* Navigation Footer */}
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
