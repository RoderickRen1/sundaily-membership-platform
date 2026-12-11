import React, { useState } from 'react';
import { ScanLine, Sparkles, Check } from 'lucide-react';
import { ConnectedPillButton } from './ConnectedPillButton';

interface PeelStickerCardProps {
  onActivate: (cardNumber: string, pin: string) => void;
  alreadyActivated: boolean;
}

export function PeelStickerCard({ onActivate, alreadyActivated }: PeelStickerCardProps) {
  const [peelProgress, setPeelProgress] = useState(0);
  const [cardNumber, setCardNumber] = useState('');
  const [pin, setPin] = useState('');

  const peeled = peelProgress >= 75;

  const handleQuickPeel = () => {
    setPeelProgress(100);
  };

  const handleOcrFill = () => {
    setPeelProgress(100);
    setCardNumber('8809 5518');
    setPin('6492 18');
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="card-kicker">无刮灰 · 不伤美甲</div>
            <h3 className="card-title" style={{ marginTop: 2 }}>哑光易撕遮蔽贴 · 互动轻揭</h3>
          </div>
          <span className={`chip ${peeled ? 'chip-success' : 'chip-orange'}`}>
            {peeled ? '卡密已清晰显露' : '拖动或轻点拉角'}
          </span>
        </div>

        <div
          style={{
            position: 'relative',
            borderRadius: 22,
            overflow: 'hidden',
            background: '#FBF7F0',
            border: '1px solid rgba(255,255,255,0.9)',
            padding: 20,
          }}
        >
          <img
            src="./assets/card-peel-sticker.webp"
            alt="哑光易撕遮蔽贴实体参考"
            style={{ width: '100%', height: 170, objectFit: 'cover', borderRadius: 16, display: 'block', marginBottom: 16 }}
          />

          <div
            style={{
              position: 'relative',
              borderRadius: 16,
              background: '#FFFFFF',
              border: '1px solid rgba(28, 25, 23, 0.08)',
              padding: '16px 18px',
              overflow: 'hidden',
              minHeight: 82,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)', letterSpacing: '0.06em' }}>CARD NO.</div>
              <div className="tabular" style={{ fontSize: 20, fontWeight: 600, letterSpacing: '0.08em' }}>
                8809 5518
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)', letterSpacing: '0.06em' }}>PIN</div>
              <div className="tabular" style={{ fontSize: 20, fontWeight: 600, letterSpacing: '0.1em', color: 'var(--brand-orange-deep)' }}>
                6492 18
              </div>
            </div>

            {/* Matte Peel-Off Cover */}
            <button
              type="button"
              onClick={handleQuickPeel}
              aria-label="轻揭开启鲜蛋礼遇"
              style={{
                position: 'absolute',
                inset: 0,
                border: 'none',
                borderRadius: 16,
                background: 'linear-gradient(135deg, #ECE3D7 0%, #DFD3C3 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 18px',
                transform: `translateX(${peelProgress}%) skewX(${-peelProgress * 0.08}deg)`,
                opacity: Math.max(0, 1 - peelProgress / 115),
                pointerEvents: peeled ? 'none' : 'auto',
                transition: 'transform 340ms var(--ease-spring), opacity 280ms ease',
              }}
            >
              <span style={{ fontSize: 13.5, fontWeight: 600, color: '#5C5145' }}>
                轻揭开启鲜蛋礼遇（无黑灰渣）
              </span>
              <span
                style={{
                  background: 'var(--brand-orange)',
                  color: '#FFFFFF',
                  fontSize: 12,
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: 999,
                  boxShadow: '0 6px 14px -4px rgba(255,106,0,0.45)',
                }}
              >
                轻揭拉角 →
              </span>
            </button>
          </div>

          <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>向右轻揭</span>
            <input
              type="range"
              min={0}
              max={100}
              value={peelProgress}
              onChange={(e) => setPeelProgress(Number(e.target.value))}
              className="warm-slider"
              aria-label="向右滑动揭开易撕遮蔽贴"
            />
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div className="card-kicker">零摩擦绑定</div>
          <h3 className="card-title" style={{ marginTop: 2 }}>绑定新日晷蛋卡至账户</h3>
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            揭开易撕贴后可直接拍照识别回填，或扫码一卡直绑，立刻开通 6 期鲜蛋预约权益。
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn-glass accent" onClick={handleOcrFill}>
            <ScanLine size={15} /> 拍照识别免手输（一键回填）
          </button>
          <button
            type="button"
            className="btn-glass"
            onClick={() => {
              setPeelProgress(100);
              setCardNumber('8809 3210');
              setPin('2026');
            }}
          >
            <Sparkles size={15} /> 一卡一码扫码直填
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
            <span style={{ color: 'var(--ink-secondary)' }}>蛋卡卡号</span>
            <input
              type="text"
              className="glass-input tabular"
              placeholder="揭开后自动识别或输入，如 8809 5518"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
            <span style={{ color: 'var(--ink-secondary)' }}>安全密码</span>
            <input
              type="text"
              className="glass-input tabular"
              placeholder="输入 4–6 位密码，如 6492 18"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
            />
          </label>
        </div>

        {alreadyActivated ? (
          <div className="glass-subcard" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-success)', fontSize: 13.5, fontWeight: 500 }}>
            <Check size={16} /> 该体验礼遇蛋卡已成功绑定至当前账户，请切换到「我的蛋卡」预约鲜蛋。
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
            <ConnectedPillButton
              label="确认绑定到我的账户"
              onClick={() => onActivate(cardNumber, pin)}
              disabled={!cardNumber.trim() || !pin.trim()}
            />
          </div>
        )}
      </div>
    </div>
  );
}
