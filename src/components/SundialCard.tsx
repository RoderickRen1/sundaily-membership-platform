import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Eye } from 'lucide-react';
import type { EggCard } from '../domain';
import { SPRING_SHEET } from '../styles/motion';
import { SegmentedGlass } from './SegmentedGlass';

interface SundialCardProps {
  card: EggCard;
  compact?: boolean;
}

export function SundialCard({ card, compact = false }: SundialCardProps) {
  const [viewMode, setViewMode] = useState<'interactive' | 'fridge' | 'detail'>('interactive');
  const total = card.totalPeriods;
  const redeemed = Math.min(card.redeemedPeriods, total);
  const nextPeriod = redeemed < total ? redeemed + 1 : total;

  const size = compact ? 132 : 210;
  const center = size / 2;
  const radius = compact ? 48 : 78;

  const points = Array.from({ length: total }, (_, idx) => {
    const period = idx + 1;
    const angle = ((idx / total) * 360 - 90) * (Math.PI / 180);
    return {
      period,
      x: center + radius * Math.cos(angle),
      y: center + radius * Math.sin(angle),
      isDone: period <= redeemed,
      isNext: period === nextPeriod && redeemed < total,
    };
  });

  const activePoint = points[Math.max(0, redeemed > 0 ? redeemed - 1 : 0)];

  if (compact) {
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`已兑 ${redeemed}/${total} 期`}>
        <circle cx={center} cy={center} r={radius + 10} fill="rgba(247, 243, 236, 0.72)" stroke="#DFC9A4" strokeWidth="1" />
        <circle cx={center} cy={center} r={radius} fill="none" stroke="rgba(197, 160, 101, 0.35)" strokeWidth="1.2" strokeDasharray="3 4" />
        {points.map((pt) => (
          <circle
            key={pt.period}
            cx={pt.x}
            cy={pt.y}
            r={pt.isDone ? 4.5 : 3}
            fill={pt.isDone ? '#FF7A1A' : pt.isNext ? '#C5A065' : 'rgba(197, 160, 101, 0.35)'}
          />
        ))}
        <text x={center} y={center - 2} textAnchor="middle" fontSize="22" fontWeight="600" fill="#18181A" className="tabular">
          {redeemed}/{total}
        </text>
        <text x={center} y={center + 15} textAnchor="middle" fontSize="10.5" fill="#7E7871">
          期已兑
        </text>
      </svg>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <SegmentedGlass
          layoutId="sundial-view-mode"
          compact
          role="group"
          ariaLabel="日晷蛋卡视图切换"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: 'interactive', label: '陶瓷日晷互动面', icon: <Sparkles size={13} /> },
            { value: 'fridge', label: '冰箱 NFC 场景', icon: <Eye size={13} /> },
            { value: 'detail', label: '实体正反精修' },
          ]}
        />
        <span className="chip chip-orange tabular">
          已兑 {redeemed} / {total} 期
        </span>
      </div>

      {viewMode === 'interactive' ? (
        <div
          style={{
            borderRadius: 26,
            background: 'linear-gradient(145deg, #FCF9F4 0%, #F2E9DC 100%)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: 'inset 0 2px 6px rgba(255,255,255,0.9), 0 22px 44px -22px rgba(56,40,20,0.22)',
            padding: '24px 26px',
            display: 'grid',
            gridTemplateColumns: '1fr auto',
            alignItems: 'center',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: 'var(--brand-yolk-gradient)',
                  boxShadow: '0 0 10px rgba(255, 106, 0, 0.45)',
                }}
              />
              <span style={{ fontSize: 11.5, letterSpacing: '0.12em', color: '#9D7B46', fontWeight: 600 }}>
                SUNDAILY · CERAMIC SUNDIAL
              </span>
            </div>
            <div>
              <div style={{ fontSize: 19, fontWeight: 600, color: '#18181A', lineHeight: 1.3 }}>
                {card.title}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                365 天日晷陶瓷磁吸卡 · 轻贴冰箱随时记录鲜蛋节奏
              </div>
            </div>
            <div style={{ marginTop: 8, paddingTop: 12, borderTop: '1px solid rgba(197, 160, 101, 0.28)' }}>
              <div style={{ fontSize: 11, color: '#9D7B46', letterSpacing: '0.08em' }}>CARD NO.</div>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 600, letterSpacing: '0.08em', marginTop: 2 }}>
                SDL-{card.cardNumber.replace(/\s+/g, '-')}
              </div>
              <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 4 }}>
                每期 {card.eggsPerPeriod} 枚 · 有效期至 {card.expiresAt}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', placeItems: 'center' }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`日晷进度 ${redeemed} / ${total} 期`}>
              <defs>
                <radialGradient id="amberYolk" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFB85C" />
                  <stop offset="60%" stopColor="#FF6A00" />
                  <stop offset="100%" stopColor="#D64900" />
                </radialGradient>
              </defs>
              <circle cx={center} cy={center} r={radius + 18} fill="rgba(255,255,255,0.68)" stroke="rgba(197,160,101,0.45)" strokeWidth="1.2" />
              <circle cx={center} cy={center} r={radius} fill="none" stroke="rgba(197,160,101,0.42)" strokeWidth="1.4" strokeDasharray="3 5" />

              {points.map((pt) => (
                <g key={pt.period}>
                  {pt.isNext && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={13}
                      fill="rgba(255, 106, 0, 0.16)"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={pt.isDone ? 7 : pt.isNext ? 6.5 : 4.5}
                    fill={pt.isDone ? '#E8A44A' : pt.isNext ? '#FFFFFF' : 'rgba(197,160,101,0.34)'}
                    stroke={pt.isNext ? '#FF6A00' : pt.isDone ? '#FFFDF9' : 'none'}
                    strokeWidth={pt.isNext ? 2 : 1.2}
                  />
                  <text
                    x={center + (radius - 19) * Math.cos((((pt.period - 1) / total) * 360 - 90) * (Math.PI / 180))}
                    y={center + (radius - 19) * Math.sin((((pt.period - 1) / total) * 360 - 90) * (Math.PI / 180)) + 3.5}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight={pt.isNext || pt.isDone ? '600' : '400'}
                    fill={pt.isNext ? '#D95400' : '#8F7B5C'}
                    className="tabular"
                  >
                    {pt.period}
                  </text>
                </g>
              ))}

              {/* Smooth Spring Sliding Amber Yolk Magnet */}
              {redeemed > 0 && (
                <motion.g
                  initial={false}
                  animate={{ x: activePoint.x, y: activePoint.y }}
                  transition={SPRING_SHEET}
                >
                  <motion.circle
                    key={`ripple-${card.id}-${redeemed}`}
                    cx={0}
                    cy={0}
                    r={10.5}
                    fill="none"
                    stroke="#FF6A00"
                    strokeWidth={2}
                    initial={{ scale: 0.9, opacity: 0.72 }}
                    animate={{ scale: 2.1, opacity: 0 }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={10.5}
                    fill="url(#amberYolk)"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </motion.g>
              )}

              <text x={center} y={center - 6} textAnchor="middle" fontSize="11" fill="#8F7B5C">
                {redeemed < total ? `下期可约第 ${nextPeriod} 期` : '本期年卡已兑完'}
              </text>
              <text x={center} y={center + 18} textAnchor="middle" fontSize="24" fontWeight="600" fill="#18181A" className="tabular">
                {redeemed}/{total}
              </text>
            </svg>
          </div>
        </div>
      ) : (
        <div
          style={{
            borderRadius: 24,
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.9)',
            background: '#FFFFFF',
            boxShadow: '0 18px 36px -20px rgba(42,32,20,0.2)',
          }}
        >
          <img
            src={viewMode === 'fridge' ? './assets/card-sundial-fridge.webp' : './assets/card-sundial-pair.webp'}
            alt={viewMode === 'fridge' ? '日晷陶瓷磁吸卡冰箱 NFC 场景' : '日晷陶瓷磁吸卡正反面精修'}
            style={{ width: '100%', height: 268, objectFit: 'cover', display: 'block' }}
          />
          <div style={{ padding: '12px 16px', fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span>
              {viewMode === 'fridge'
                ? '日常磁吸在冰箱门上，手机轻碰 NFC 即可预约本月鲜蛋'
                : '羊脂白陶瓷触感 + 12 点香槟金日晷刻度 + 琥珀釉面蛋黄磁贴'}
            </span>
            <span style={{ color: 'var(--brand-orange-deep)', fontWeight: 500 }}>实拍设计图</span>
          </div>
        </div>
      )}
    </div>
  );
}
