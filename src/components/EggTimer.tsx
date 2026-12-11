import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Flame, CheckCircle2 } from 'lucide-react';
import { COOKING_PRESETS } from '../domain';

export function EggTimer() {
  const [selectedMinutes, setSelectedMinutes] = useState<6 | 8 | 10>(6);
  const [fastPreview, setFastPreview] = useState(false);
  const totalSeconds = fastPreview ? 10 : selectedMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setRunning(false);
    setFinished(false);
    setSecondsLeft(fastPreview ? 10 : selectedMinutes * 60);
  }, [selectedMinutes, fastPreview]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setRunning(false);
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const preset = COOKING_PRESETS.find((p) => p.minutes === selectedMinutes) ?? COOKING_PRESETS[0];
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const r = 74;
  const c = 2 * Math.PI * r;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const yolkStyles: Record<6 | 8 | 10, { fill: string; inner: string; tag: string }> = {
    6: { fill: '#FF6A00', inner: '#FFA33C', tag: '琥珀流心 · 最锁 Omega-3' },
    8: { fill: '#F29924', inner: '#FFD07A', tag: '绵润凝心 · 亲子推荐' },
    10: { fill: '#E8B849', inner: '#F7D884', tag: '醇香全熟 · 便携佐粥' },
  };

  return (
    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          padding: '10px 14px',
          borderRadius: 16,
          background: 'var(--brand-orange-soft)',
          color: 'var(--brand-orange-deep)',
          fontSize: 13,
          fontWeight: 500,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Flame size={15} /> 科学烹饪贴士：蛋黄 Omega-3 损失率 水煮蛋 &lt; 煎鸡蛋 &lt; 荷包蛋
        </span>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={fastPreview}
            onChange={(e) => setFastPreview(e.target.checked)}
          />
          10 秒快速体验计时
        </label>
      </div>

      <div className="grid-2" style={{ alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>选择偏爱熟度（水开下蛋计时）</div>
          {COOKING_PRESETS.map((item) => {
            const active = item.minutes === selectedMinutes;
            const style = yolkStyles[item.minutes];
            return (
              <button
                key={item.minutes}
                type="button"
                onClick={() => setSelectedMinutes(item.minutes)}
                style={{
                  border: active ? '1.5px solid var(--brand-orange)' : '1px solid rgba(255,255,255,0.85)',
                  background: active ? '#FFFFFF' : 'rgba(255,255,255,0.58)',
                  borderRadius: 20,
                  padding: '13px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  textAlign: 'left',
                  boxShadow: active ? '0 10px 24px -14px rgba(255,106,0,0.32)' : 'none',
                  transition: 'all 220ms var(--ease-spring)',
                }}
              >
                {/* Egg Cross-Section Mini SVG */}
                <svg width="42" height="48" viewBox="0 0 42 48" aria-hidden="true" style={{ flexShrink: 0 }}>
                  <path
                    d="M21 3C11 3 4 17 4 29C4 39.5 11.6 45 21 45C30.4 45 38 39.5 38 29C38 17 31 3 21 3Z"
                    fill="#FFFDF9"
                    stroke="rgba(28,25,23,0.12)"
                    strokeWidth="1.5"
                  />
                  <circle cx="21" cy="29" r="10.5" fill={style.fill} />
                  <circle cx="19" cy="27" r="4.5" fill={style.inner} opacity="0.7" />
                </svg>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className="tabular" style={{ fontSize: 15, fontWeight: 600 }}>
                      {item.minutes} min · {item.title}
                    </span>
                    <span className="chip chip-orange" style={{ fontSize: 11 }}>{style.tag}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4 }}>{item.detail}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div
          className="glass-subcard"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            padding: 24,
            borderRadius: 24,
          }}
        >
          <div style={{ position: 'relative', width: 176, height: 176 }}>
            <svg width="176" height="176" viewBox="0 0 176 176" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="88" cy="88" r={r} fill="none" stroke="rgba(28,25,23,0.08)" strokeWidth="9" />
              <circle
                cx="88"
                cy="88"
                r={r}
                fill="none"
                stroke={finished ? '#267353' : '#FF6A00'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${c * (1 - progress)} ${c}`}
                style={{ transition: 'stroke-dasharray 300ms linear' }}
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
              }}
            >
              <div className="tabular" style={{ fontSize: 36, fontWeight: 600, letterSpacing: '-0.03em' }}>
                {mm}:{ss}
              </div>
              <div style={{ fontSize: 12, color: finished ? 'var(--status-success)' : 'var(--ink-secondary)', fontWeight: 500, marginTop: 2 }}>
                {finished ? '时间到 · 立刻过冷水' : `${preset.minutes} 分钟 · ${preset.title}`}
              </div>
            </div>
          </div>

          {finished && (
            <div className="chip chip-success" style={{ padding: '6px 14px', fontSize: 12.5 }}>
              <CheckCircle2 size={14} /> 鲜蛋刚好出锅，冲冷水更好剥壳
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn-glass active"
              style={{ padding: '10px 22px' }}
              onClick={() => {
                if (finished) {
                  setSecondsLeft(totalSeconds);
                  setFinished(false);
                }
                setRunning((v) => !v);
              }}
            >
              {running ? <><Pause size={15} /> 暂停计时</> : <><Play size={15} /> {finished ? '再来一锅' : '开始计时'}</>}
            </button>
            <button
              type="button"
              className="btn-glass"
              onClick={() => {
                setRunning(false);
                setFinished(false);
                setSecondsLeft(totalSeconds);
              }}
            >
              <RotateCcw size={15} /> 重置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
