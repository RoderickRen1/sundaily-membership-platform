import React, { useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import { GIFT_BLESSINGS, type EggCard } from '../domain';
import { ConnectedPillButton } from './ConnectedPillButton';

interface SunriseGiftBoxProps {
  cards: EggCard[];
  defaultFromName: string;
  onTransfer: (cardId: string, input: { toName: string; fromName: string; blessing: string }) => void;
}

export function SunriseGiftBox({ cards, defaultFromName, onTransfer }: SunriseGiftBoxProps) {
  const activeCards = cards.filter((c) => c.status === 'active');
  const [selectedCardId, setSelectedCardId] = useState(activeCards[0]?.id ?? '');
  const [pullPercent, setPullPercent] = useState(65);
  const [toName, setToName] = useState('亲爱的爸妈');
  const [fromName, setFromName] = useState(defaultFromName);
  const [blessing, setBlessing] = useState(GIFT_BLESSINGS[0].text);
  const [showPhoto, setShowPhoto] = useState(false);

  const targetCardId = activeCards.some((c) => c.id === selectedCardId)
    ? selectedCardId
    : activeCards[0]?.id ?? '';

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <div className="card-kicker">日出破壳 · 仪式感礼赠</div>
            <h3 className="card-title" style={{ marginTop: 2 }}>抽拉日出心意礼盒</h3>
          </div>
          <button type="button" className="btn-glass" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setShowPhoto((v) => !v)}>
            {showPhoto ? '回到互动礼盒' : '查看餐桌开箱实拍'}
          </button>
        </div>

        {showPhoto ? (
          <div style={{ borderRadius: 20, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.9)' }}>
            <img
              src="./assets/card-sunrise-unbox.webp"
              alt="抽拉日出卡套餐桌开箱实拍"
              style={{ width: '100%', height: 280, objectFit: 'cover', display: 'block' }}
            />
          </div>
        ) : (
          <div
            style={{
              position: 'relative',
              borderRadius: 24,
              background: 'linear-gradient(155deg, #FBF6EE 0%, #EFE4D4 100%)',
              border: '1px solid rgba(255,255,255,0.9)',
              padding: 22,
              overflow: 'hidden',
              minHeight: 278,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Inner Sunrise Card Layer */}
            <div
              style={{
                borderRadius: 20,
                background: '#FFFFFF',
                border: '1px solid rgba(255, 106, 0, 0.16)',
                padding: '20px 22px',
                position: 'relative',
                overflow: 'hidden',
                minHeight: 196,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              {/* Rising Orange Yolk */}
              <div
                style={{
                  position: 'absolute',
                  right: -18,
                  bottom: -24 + pullPercent * 0.42,
                  width: 132,
                  height: 132,
                  borderRadius: '50%',
                  background: 'var(--brand-yolk-gradient)',
                  boxShadow: '0 14px 36px rgba(255, 106, 0, 0.34)',
                  transition: 'bottom 280ms var(--ease-spring)',
                }}
              />
              <div style={{ position: 'relative', zIndex: 2, maxWidth: '72%' }}>
                <div style={{ fontSize: 11.5, letterSpacing: '0.1em', color: 'var(--brand-orange-deep)', fontWeight: 600 }}>
                  OMEGA-3 · SUNRISE GIFT
                </div>
                <div style={{ fontSize: 16, fontWeight: 600, marginTop: 8 }}>
                  To：{toName || '亲爱的家人'}
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
                  “{blessing || '愿你每天都有一桌热乎从容的鲜蛋早餐。'}”
                </p>
              </div>
              <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 14 }}>
                <span style={{ fontSize: 11.5, color: '#9D7B46', fontStyle: 'italic', opacity: pullPercent > 45 ? 1 : 0.25, transition: 'opacity 240ms ease' }}>
                  每一枚都认真，每一天都值得
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#FFFFFF', background: 'rgba(24,24,26,0.72)', padding: '3px 10px', borderRadius: 999 }}>
                  From：{fromName || defaultFromName}
                </span>
              </div>

              {/* Sliding White Sleeve */}
              <div
                onClick={() => setPullPercent((p) => (p >= 85 ? 15 : 100))}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPullPercent((p) => (p >= 85 ? 15 : 100)); }}
                aria-label="点击抽拉日出礼盒卡套"
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 3,
                  background: 'rgba(255, 253, 249, 0.94)',
                  backdropFilter: 'blur(12px)',
                  borderRight: '1px solid rgba(28,25,23,0.08)',
                  transform: `translateX(-${pullPercent}%)`,
                  transition: 'transform 360ms var(--ease-spring)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  paddingRight: 18,
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    writingMode: 'vertical-rl',
                    background: 'var(--brand-orange)',
                    color: '#FFFFFF',
                    padding: '14px 7px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: '0.1em',
                    boxShadow: '0 8px 18px -6px rgba(255,106,0,0.5)',
                  }}
                >
                  抽拉丝带
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>抽拉看日出</span>
              <input
                type="range"
                min={0}
                max={100}
                value={pullPercent}
                onChange={(e) => setPullPercent(Number(e.target.value))}
                className="warm-slider"
                aria-label="调节礼盒抽拉进度"
              />
            </div>
          </div>
        )}
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <div className="card-kicker">定制心意转赠</div>
          <h3 className="card-title" style={{ marginTop: 2 }}>写给亲友的晨光祝福</h3>
        </div>

        {activeCards.length === 0 ? (
          <div className="glass-subcard" style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            当前没有可转赠的有效蛋卡。您可以先在「轻揭激活新卡」绑定新卡后再转赠。
          </div>
        ) : (
          <>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
              <span style={{ color: 'var(--ink-secondary)' }}>选择转赠蛋卡</span>
              <select
                className="glass-select"
                value={targetCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
              >
                {activeCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}（卡号 {c.cardNumber} · 剩 {c.totalPeriods - c.redeemedPeriods} 期）
                  </option>
                ))}
              </select>
            </label>

            <div className="grid-2" style={{ gap: 12 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <span style={{ color: 'var(--ink-secondary)' }}>To 收礼人</span>
                <input className="glass-input" value={toName} onChange={(e) => setToName(e.target.value)} placeholder="如：亲爱的爸妈" />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <span style={{ color: 'var(--ink-secondary)' }}>From 赠礼人</span>
                <input className="glass-input" value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="您的署名" />
              </label>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {GIFT_BLESSINGS.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  className={`btn-glass ${blessing === tpl.text ? 'active' : ''}`}
                  style={{ padding: '6px 12px', fontSize: 12 }}
                  onClick={() => setBlessing(tpl.text)}
                >
                  <Sparkles size={12} /> {tpl.label}
                </button>
              ))}
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
              <span style={{ color: 'var(--ink-secondary)' }}>心意祝福语</span>
              <textarea
                rows={3}
                className="glass-textarea"
                value={blessing}
                onChange={(e) => setBlessing(e.target.value)}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
              <ConnectedPillButton
                label="生成心意礼卡并转赠"
                icon={<Gift size={16} />}
                onClick={() => onTransfer(targetCardId, { toName, fromName, blessing })}
                disabled={!targetCardId || !toName.trim() || !fromName.trim() || !blessing.trim()}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
