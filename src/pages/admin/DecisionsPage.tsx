import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  VolumeX,
} from 'lucide-react';
import { BUNDLE_LABELS, domainStore, formatShortDay } from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { ConnectedPillButton } from '../../components/ConnectedPillButton';
import type { AppRoute } from '../../components/Topbar';

interface DecisionsPageProps {
  focusedHouseholdId: string;
  onNavigate: (route: AppRoute) => void;
}

export function DecisionsPage({ focusedHouseholdId, onNavigate }: DecisionsPageProps) {
  const state = useDomainState();
  const { pushToast } = useToast();

  const [selectedId, setSelectedId] = useState(focusedHouseholdId || state.activeHouseholdId);
  const validId = state.households.some((h) => h.id === selectedId) ? selectedId : state.activeHouseholdId;

  const profile = domainStore.getHouseholdProfile(validId)!;
  const decision = profile.decision;
  const member = profile.member;
  const household = profile.household;

  const bannerConfig =
    decision.outcome === 'execute' && decision.kind === 'outbound'
      ? {
          bg: 'linear-gradient(135deg, rgba(38, 115, 83, 0.12) 0%, rgba(255, 106, 0, 0.08) 100%)',
          border: 'rgba(38, 115, 83, 0.28)',
          color: 'var(--status-success)',
          tag: '建议执行 · 温和补货询问',
          icon: <CheckCircle2 size={18} />,
        }
      : decision.outcome === 'execute' && decision.kind === 'service'
        ? {
            bg: 'rgba(200, 62, 55, 0.10)',
            border: 'rgba(200, 62, 55, 0.30)',
            color: 'var(--status-danger)',
            tag: '售后优先 · 强制静默营销',
            icon: <ShieldAlert size={18} />,
          }
        : decision.outcome === 'delay'
          ? {
              bg: 'rgba(194, 109, 19, 0.10)',
              border: 'rgba(194, 109, 19, 0.26)',
              color: 'var(--status-warning)',
              tag: '建议延后 · 护栏保护中',
              icon: <Clock size={18} />,
            }
          : {
              bg: 'rgba(126, 120, 113, 0.11)',
              border: 'rgba(126, 120, 113, 0.24)',
              color: 'var(--status-silent)',
              tag: '保持静默 · 尊重用户意愿',
              icon: <VolumeX size={18} />,
            };

  const handleDispatch = () => {
    const res = domainStore.adminDispatchReminder(household.id);
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">智能触达决策台</h1>
          <p className="page-subtitle">6 步信任护栏实时判定：只在对的时刻轻问一句，有售后或未授权绝不打扰。</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>选择评估家庭：</span>
          <select
            className="glass-select"
            style={{ width: 'auto', minWidth: 230, borderRadius: 999, padding: '8px 16px' }}
            value={validId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="选择评估家庭"
          >
            {state.households.map((hh) => {
              const m = state.members.find((item) => item.id === hh.memberId);
              return (
                <option key={hh.id} value={hh.id}>
                  {m?.name} · {hh.label} {hh.id === state.activeHouseholdId ? '（当前 C 端）' : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="grid-split-60-40" data-tour="b-decisions-guardrails" style={{ alignItems: 'start' }}>
        {/* Left 58%: Decision Banner + 6-Step Guardrail Pipeline */}
        <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Prominent Decision Banner */}
          <div
            style={{
              padding: '18px 20px',
              borderRadius: 20,
              background: bannerConfig.bg,
              border: `1px solid ${bannerConfig.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: bannerConfig.color }}>
                {bannerConfig.icon} {bannerConfig.tag}
              </span>
              <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                {decision.estimatedRemaining === null ? '库存待校准' : `估算余量约 ${Math.ceil(decision.estimatedRemaining)} 枚`}
              </span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink-primary)' }}>
              {decision.headline}
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              {decision.reason}
            </div>
          </div>

          {/* 6-Step Trust Guardrail Trace */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="card-title">6 步信任护栏判定链路</h2>
              <span className="chip chip-silent">按优先级顺序执行</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {decision.ruleTrace.map((rule) => {
                const isTrigger = rule.status === 'trigger';
                const isPass = rule.status === 'pass';
                const isOutboundTrigger = isTrigger && decision.canDispatchOutbound;
                const badgeClass = isPass
                  ? 'chip-success'
                  : isOutboundTrigger
                    ? 'chip-orange'
                    : isTrigger
                      ? decision.kind === 'service'
                        ? 'chip-danger'
                        : 'chip-warning'
                      : 'chip-silent';

                return (
                  <div
                    key={rule.step}
                    className="glass-subcard"
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      borderColor: isTrigger
                        ? isOutboundTrigger
                          ? 'rgba(255, 106, 0, 0.36)'
                          : decision.kind === 'service'
                            ? 'rgba(200, 62, 55, 0.36)'
                            : 'rgba(194, 109, 19, 0.34)'
                        : undefined,
                      opacity: rule.status === 'skipped' ? 0.62 : 1,
                    }}
                  >
                    <span
                      className="tabular"
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        background: isPass ? '#267353' : isTrigger ? (isOutboundTrigger ? '#FF6A00' : '#18181A') : 'rgba(28,25,23,0.10)',
                        color: isPass || isTrigger ? '#FFFFFF' : 'var(--ink-secondary)',
                        fontSize: 12,
                        fontWeight: 600,
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                        marginTop: 1,
                      }}
                    >
                      {rule.step}
                    </span>

                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{rule.ruleName}</span>
                        <span className={`chip ${badgeClass}`} style={{ fontSize: 11 }}>
                          {isPass ? '通过' : isOutboundTrigger ? '命中 · 放行触达' : isTrigger ? '命中 · 拦截/止步' : '跳过'}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                        {rule.detail}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right 42%: Actionable Dispatch Panel + Live Frequency Cap Slider */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={17} color="var(--brand-orange-deep)" />
              <h3 className="card-title">员工触达执行面板</h3>
            </div>

            <div className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
              <div style={{ fontWeight: 600 }}>{member.name} · {household.label}</div>
              <div className="muted">停止 / 重评条件：{decision.stopCondition}</div>
              {decision.windowStartDay !== null && decision.windowEndDay !== null && (
                <div className="tabular" style={{ color: 'var(--brand-orange-deep)', fontWeight: 500 }}>
                  预测补货窗：{formatShortDay(decision.windowStartDay)}–{formatShortDay(decision.windowEndDay)}
                </div>
              )}
            </div>

            {decision.canDispatchOutbound ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 16,
                    background: 'rgba(255, 106, 0, 0.08)',
                    border: '1px solid rgba(255, 106, 0, 0.18)',
                    fontSize: 13,
                    lineHeight: 1.55,
                  }}
                >
                  <div style={{ fontSize: 11.5, color: 'var(--brand-orange-deep)', fontWeight: 600, marginBottom: 4 }}>
                    将推送至 C 端首页的温情询问预览{household.selectedBundleId ? `（融合套餐：${BUNDLE_LABELS[household.selectedBundleId]}）` : ''}：
                  </div>
                  “{decision.reminderPreview ?? `家里的鸡蛋，还够吃吗？按 ${household.peopleCount} 人的日常习惯估算，家里约剩 ${decision.estimatedRemaining === null ? '少量' : Math.ceil(decision.estimatedRemaining)} 枚鲜蛋。`}”
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <ConnectedPillButton label="发送温和补货提醒至 C 端" onClick={handleDispatch} />
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    padding: '13px 14px',
                    borderRadius: 16,
                    background: decision.kind === 'service' ? 'var(--status-danger-bg)' : 'var(--status-silent-bg)',
                    color: decision.kind === 'service' ? 'var(--status-danger)' : 'var(--ink-secondary)',
                    fontSize: 13,
                    lineHeight: 1.55,
                    display: 'flex',
                    gap: 8,
                    alignItems: 'flex-start',
                  }}
                >
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>发送按钮已由信任护栏自动锁定：</strong>
                    {decision.reason}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  {decision.kind === 'service' && (
                    <button
                      type="button"
                      className="btn-glass active"
                      style={{ padding: '8px 14px', fontSize: 12.5 }}
                      onClick={() => onNavigate('/b/fulfillment')}
                    >
                      前往工单台先解决售后 <ArrowRight size={13} />
                    </button>
                  )}
                  <ConnectedPillButton label="已被护栏拦截" size="sm" disabled />
                </div>
              </div>
            )}
          </section>

          {/* Frequency Cap Live Control */}
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={16} color="var(--brand-orange-deep)" />
              <h3 className="card-title">账号全局触达频控调节</h3>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              调节 {member.name} 的跨家庭主动提醒最短间隔（1–7 天），左侧 6 步护栏将即时重新评估。
            </p>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                <span className="muted">当前频控窗口</span>
                <strong className="tabular">至少间隔 {member.frequencyCapDays} 天</strong>
              </div>
              <input
                type="range"
                min={1}
                max={7}
                step={1}
                value={member.frequencyCapDays}
                onChange={(e) => {
                  const res = domainStore.adminUpdateFrequencyCap(member.id, Number(e.target.value));
                  pushToast(res.message, res.ok ? 'info' : 'error');
                }}
                className="warm-slider"
                aria-label="账号触达频控天数"
              />
            </div>

            <div className="glass-subcard" style={{ fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={15} color="#267353" />
              <span>
                最近主动触达：
                {member.lastContactDay === null ? '近期无主动触达' : formatShortDay(member.lastContactDay)}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
