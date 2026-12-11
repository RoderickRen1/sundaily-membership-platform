import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Settings2, RotateCcw, CalendarPlus, UserCheck, X, Compass, QrCode } from 'lucide-react';
import { domainStore, formatDay, PERSONAS } from '../domain';
import { useDomainState } from '../hooks/useDomain';
import { useToast } from './ToastProvider';
import { SPRING_SHEET } from '../styles/motion';

interface DemoDrawerProps {
  onReplayTour: () => void;
  onReplayScanRedeem: () => void;
  onResetAll: () => void;
}

export function DemoDrawer({ onReplayTour, onReplayScanRedeem, onResetAll }: DemoDrawerProps) {
  const [open, setOpen] = useState(false);
  const state = useDomainState();
  const { pushToast } = useToast();

  const handleAdvance = (days: number) => {
    const res = domainStore.advanceDays(days);
    pushToast(
      res.ok ? `日期已推进至 ${formatDay(domainStore.getState().currentDay)}` : res.message,
      res.ok ? 'info' : 'error',
    );
  };

  const handlePersona = (memberId: string) => {
    const res = domainStore.switchPersona(memberId);
    pushToast(res.message, res.ok ? 'info' : 'error');
  };

  const handleReset = () => {
    domainStore.resetDemoState();
    onResetAll();
    setOpen(false);
    pushToast('体验数据、扫码入场与双端引导已重置至初始状态', 'info');
  };

  // Combine default PERSONAS + any newly scanned egg-card members dynamically
  const dynamicMembers = state.members.filter(
    (m) => !PERSONAS.some((p) => p.memberId === m.id),
  );

  return (
    <div className="demo-corner">
      <AnimatePresence>
        {open && (
          <motion.div
            key="demo-drawer"
            className="demo-drawer"
            role="dialog"
            aria-label="体验节奏控制"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={SPRING_SHEET}
            style={{ transformOrigin: 'bottom right' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>体验节奏控制</div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }} className="tabular">
                  当前日期：{formatDay(state.currentDay)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="收起控制面板"
                style={{
                  border: 'none',
                  background: 'rgba(28,25,23,0.06)',
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <X size={14} />
              </button>
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 7, display: 'flex', alignItems: 'center', gap: 5 }}>
                <CalendarPlus size={13} /> 推进日程
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {[1, 3, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="btn-glass"
                    style={{ padding: '7px 8px', fontSize: 12.5 }}
                    onClick={() => handleAdvance(d)}
                  >
                    +{d} 天
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 7, display: 'flex', alignItems: 'center', gap: 5 }}>
                <UserCheck size={13} /> 切换体验家庭
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {PERSONAS.map((persona) => (
                  <button
                    key={persona.memberId}
                    type="button"
                    className={`btn-glass ${state.activeMemberId === persona.memberId ? 'active' : ''}`}
                    style={{ justifyContent: 'flex-start', padding: '8px 12px', fontSize: 12.5 }}
                    onClick={() => handlePersona(persona.memberId)}
                  >
                    {persona.label}
                  </button>
                ))}
                {dynamicMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`btn-glass ${state.activeMemberId === m.id ? 'active' : ''}`}
                    style={{ justifyContent: 'flex-start', padding: '8px 12px', fontSize: 12.5 }}
                    onClick={() => handlePersona(m.id)}
                  >
                    {m.name} · 扫码蛋卡新会员
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                className="btn-glass"
                style={{ width: '100%', padding: '8px 12px', fontSize: 12.5 }}
                onClick={() => {
                  setOpen(false);
                  onReplayScanRedeem();
                }}
              >
                <QrCode size={13} /> 重演新客蛋卡扫码兑换
              </button>

              <button
                type="button"
                className="btn-glass"
                style={{ width: '100%', padding: '8px 12px', fontSize: 12.5 }}
                onClick={() => {
                  setOpen(false);
                  onReplayTour();
                }}
              >
                <Compass size={13} /> 重播本端引导
              </button>

              <button
                type="button"
                className="btn-glass accent"
                style={{ width: '100%', padding: '8px 12px', fontSize: 12.5 }}
                onClick={handleReset}
              >
                <RotateCcw size={13} /> 重置初始状态
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        className={`demo-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="展开体验节奏控制"
        title="体验节奏控制"
      >
        <Settings2 size={16} />
      </button>
    </div>
  );
}
