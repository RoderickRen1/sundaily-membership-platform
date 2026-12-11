import React from 'react';
import { motion } from 'framer-motion';
import { formatShortDay, type InventoryForecast } from '../domain';
import { AnimatedNumber } from './AnimatedNumber';

interface ConsumptionRingProps {
  forecast: InventoryForecast;
  capacity?: number;
  householdLabel: string;
  peopleCount: number;
  dailyConsumption: number;
  skuShortName: string;
}

const RING_SPRING = { type: 'spring' as const, stiffness: 180, damping: 24, mass: 0.9 };

export function ConsumptionRing({
  forecast,
  capacity = 30,
  householdLabel,
  peopleCount,
  dailyConsumption,
  skuShortName,
}: ConsumptionRingProps) {
  const remaining = forecast.estimatedRemaining;
  const ratio = remaining === null ? 0.12 : Math.max(0.04, Math.min(1, remaining / capacity));
  const outerR = 82;
  const outerC = 2 * Math.PI * outerR;
  const outerOffset = outerC * (1 - ratio);

  const innerR = 67;
  const innerC = 2 * Math.PI * innerR;
  const windowRatio = forecast.inWindow
    ? 0.44
    : forecast.daysUntilEmpty !== null
      ? Math.max(0.14, 1 - Math.min(1, forecast.daysUntilEmpty / 12))
      : 0.12;
  const innerOffset = innerC * (1 - windowRatio);

  const windowText =
    forecast.windowStartDay !== null && forecast.windowEndDay !== null
      ? `${formatShortDay(forecast.windowStartDay)}–${formatShortDay(forecast.windowEndDay)}`
      : '待校准库存';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: 184, height: 184, flexShrink: 0, margin: '0 auto' }}>
        <div
          style={{
            position: 'absolute',
            inset: 30,
            borderRadius: '50%',
            overflow: 'hidden',
            opacity: 0.24,
            pointerEvents: 'none',
          }}
        >
          <img
            src="./assets/hero-egg.webp"
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>

        <svg width="184" height="184" viewBox="0 0 184 184" style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <linearGradient id="eggRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFA33C" />
              <stop offset="100%" stopColor="#FF6A00" />
            </linearGradient>
          </defs>
          <circle
            cx="92"
            cy="92"
            r={outerR}
            fill="none"
            stroke="rgba(28, 25, 23, 0.08)"
            strokeWidth="10"
          />
          <motion.circle
            cx="92"
            cy="92"
            r={outerR}
            fill="none"
            stroke="url(#eggRingGrad)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={outerC}
            initial={false}
            animate={{ strokeDashoffset: outerOffset }}
            transition={RING_SPRING}
          />
          <circle
            cx="92"
            cy="92"
            r={innerR}
            fill="none"
            stroke="rgba(28, 25, 23, 0.06)"
            strokeWidth="5"
          />
          <motion.circle
            cx="92"
            cy="92"
            r={innerR}
            fill="none"
            stroke={forecast.inWindow ? '#18181A' : '#8A8177'}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={innerC}
            initial={false}
            animate={{ strokeDashoffset: innerOffset }}
            transition={RING_SPRING}
          />
        </svg>

        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 16,
          }}
        >
          <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', fontWeight: 500 }}>
            {householdLabel} · 约剩
          </div>
          <div
            className="tabular"
            style={{
              fontSize: 36,
              fontWeight: 600,
              letterSpacing: '-0.03em',
              lineHeight: 1.1,
              color: 'var(--ink-primary)',
              margin: '2px 0',
            }}
          >
            {remaining === null ? '—' : <AnimatedNumber value={Math.ceil(remaining)} />}
            <span style={{ fontSize: 13.5, fontWeight: 500, marginLeft: 3, color: 'var(--ink-secondary)' }}>枚</span>
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: forecast.inWindow ? 'var(--brand-orange-deep)' : 'var(--ink-secondary)',
              fontWeight: 600,
            }}
          >
            {forecast.inWindow
              ? '进入建议补货窗'
              : forecast.daysUntilEmpty !== null
                ? `约 ${forecast.daysUntilEmpty} 天吃完`
                : '点下方快速校准'}
          </div>
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 160, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>预计补货窗口</div>
          <div className="tabular" style={{ fontSize: 18, fontWeight: 600, marginTop: 2 }}>
            {windowText}
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
          <div>{capacity} 枚装 {skuShortName}</div>
          <div>{peopleCount} 人家庭 · 日均约 {dailyConsumption} 枚</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, color: 'var(--ink-secondary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--brand-orange)', flexShrink: 0 }} />
            <span>外环：剩余鲜蛋余量</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#18181A', flexShrink: 0 }} />
            <span>内环：建议补货节奏</span>
          </div>
        </div>
      </div>
    </div>
  );
}
