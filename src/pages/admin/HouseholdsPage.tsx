import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Heart, Home, Layers, ShieldCheck } from 'lucide-react';
import {
  BUNDLE_LABELS,
  CHANNEL_LABELS,
  domainStore,
  formatShortDay,
  PLAN_TIER_LABELS,
  PRODUCT_SKUS,
  TIER_LABELS,
  type HouseholdFilter,
  type InventoryForecast,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import type { AppRoute } from '../../components/Topbar';

const FILTERS: Array<{ key: HouseholdFilter; label: string }> = [
  { key: 'all', label: '全部家庭' },
  { key: 'window', label: '进入补货窗' },
  { key: 'multi_home', label: '多家庭关爱' },
  { key: 'open_service', label: '在办售后' },
  { key: 'egg_card', label: '蛋卡年卡户' },
];

const LIFECYCLE_LABELS: Record<string, string> = {
  visitor: '初访了解',
  member: '新入会',
  first_buy: '首购尝鲜',
  repeat: '稳定复购',
  loyal: '长期忠诚',
};

function DecayCurveSvg({ forecast }: { forecast: InventoryForecast }) {
  const width = 540;
  const height = 166;
  const padL = 34;
  const padR = 18;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const vals = forecast.curve.map((p) => p.remaining ?? 0);
  const maxVal = Math.max(30, ...vals);

  const xForIdx = (idx: number) => padL + (idx / Math.max(1, forecast.curve.length - 1)) * plotW;
  const yForVal = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const points = forecast.curve.map((pt, idx) => ({
    ...pt,
    x: xForIdx(idx),
    y: yForVal(pt.remaining ?? 0),
  }));

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  // Replenishment window highlight band
  const startIdx = forecast.windowStartDay !== null
    ? forecast.curve.findIndex((p) => p.day >= forecast.windowStartDay!)
    : -1;
  const endIdx = forecast.windowEndDay !== null
    ? forecast.curve.findIndex((p) => p.day >= forecast.windowEndDay!)
    : -1;
  const bandX1 = startIdx >= 0 ? xForIdx(startIdx) : null;
  const bandX2 = bandX1 !== null ? xForIdx(endIdx >= 0 ? Math.max(startIdx + 1, endIdx) : Math.min(points.length - 1, startIdx + 3)) : null;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="14 天家庭库存衰减预测曲线">
      <defs>
        <linearGradient id="decayFill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(255, 106, 0, 0.24)" />
          <stop offset="100%" stopColor="rgba(255, 106, 0, 0.01)" />
        </linearGradient>
      </defs>

      {[0, 10, 20, 30].map((tick) => {
        const y = yForVal(tick);
        return (
          <g key={tick}>
            <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="rgba(28,25,23,0.06)" strokeDasharray="3 4" />
            <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#8C857D" className="tabular">
              {tick}
            </text>
          </g>
        );
      })}

      {bandX1 !== null && bandX2 !== null && (
        <rect
          x={bandX1}
          y={padT}
          width={Math.max(24, bandX2 - bandX1)}
          height={plotH}
          rx={8}
          fill="rgba(255, 106, 0, 0.12)"
        />
      )}

      <path d={areaD} fill="url(#decayFill)" />
      <path d={pathD} fill="none" stroke="#FF6A00" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      <circle cx={points[0].x} cy={points[0].y} r={5} fill="#18181A" stroke="#FFFFFF" strokeWidth="2" />

      {points.filter((_, idx) => idx % 3 === 0 || idx === points.length - 1).map((pt) => (
        <text key={pt.day} x={pt.x} y={height - 6} textAnchor="middle" fontSize="10" fill="#7E7871" className="tabular">
          {formatShortDay(pt.day)}
        </text>
      ))}
    </svg>
  );
}

interface HouseholdsPageProps {
  focusedHouseholdId: string;
  onFocusHousehold: (householdId: string, target: AppRoute) => void;
}

export function HouseholdsPage({ focusedHouseholdId, onFocusHousehold }: HouseholdsPageProps) {
  const state = useDomainState();
  const [filter, setFilter] = useState<HouseholdFilter>('all');
  const [selectedId, setSelectedId] = useState(focusedHouseholdId || state.activeHouseholdId);

  const list = domainStore.listHouseholds(filter);
  const effectiveId = list.some((h) => h.id === selectedId) ? selectedId : list[0]?.id ?? state.activeHouseholdId;
  const profile = domainStore.getHouseholdProfile(effectiveId);

  const siblingHouseholds = profile
    ? state.households.filter((h) => h.memberId === profile.member.id)
    : [];

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">家庭 360° 档案</h1>
          <p className="page-subtitle">全域 OneID 跨渠道合人视角，同账号多家庭库存衰减与补货节奏独立呈现。</p>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`btn-glass ${filter === f.key ? 'active' : ''}`}
              style={{ padding: '7px 13px', fontSize: 12.5 }}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-split-32-68" style={{ alignItems: 'start' }}>
        {/* Left Household Roster */}
        <aside className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span className="card-kicker">家庭名单</span>
            <span className="chip chip-silent tabular">{list.length} 户</span>
          </div>

          {list.length === 0 ? (
            <div className="muted" style={{ fontSize: 13, padding: 12 }}>当前筛选条件下暂无匹配家庭。</div>
          ) : (
            list.map((hh) => {
              const hhMember = state.members.find((m) => m.id === hh.memberId);
              const hhForecast = domainStore.getInventoryForecast(hh.id);
              const hhTicket = state.serviceTickets.some((t) => t.householdId === hh.id && t.status === 'open');
              const isOnlineMember = hh.memberId === state.activeMemberId;
              const active = hh.id === effectiveId;

              return (
                <button
                  key={hh.id}
                  type="button"
                  onClick={() => setSelectedId(hh.id)}
                  style={{
                    textAlign: 'left',
                    padding: '13px 14px',
                    borderRadius: 16,
                    border: active ? '1.5px solid var(--brand-orange)' : '1px solid rgba(255,255,255,0.85)',
                    background: active ? '#FFFFFF' : 'rgba(255,255,255,0.56)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    transition: 'all 180ms var(--ease-spring)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>
                      {hhMember?.name} · {hh.label}
                    </span>
                    {isOnlineMember && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--status-success)', fontWeight: 500 }}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#267353' }} /> C 端在线
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{hh.peopleCount}人 · 日耗 {hh.dailyConsumption}枚</span>
                    <span className="tabular" style={{ fontWeight: 600 }}>
                      {hhForecast?.estimatedRemaining === null || hhForecast?.estimatedRemaining === undefined
                        ? '待校准'
                        : `剩 ${Math.ceil(hhForecast.estimatedRemaining)} 枚`}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {hhTicket && <span className="chip chip-danger" style={{ fontSize: 10.5 }}>在办售后</span>}
                    {hhForecast?.inWindow && !hhTicket && <span className="chip chip-warning" style={{ fontSize: 10.5 }}>补货窗口</span>}
                    {hh.selectedBundleId && <span className="chip chip-orange" style={{ fontSize: 10.5 }}>{BUNDLE_LABELS[hh.selectedBundleId]}</span>}
                    {hh.roleTag === 'parents' && <span className="chip chip-silent" style={{ fontSize: 10.5 }}>长辈家</span>}
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Right 360° Glass Profile */}
        {profile && (
          <div data-tour="b-households-profile" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* OneID Identity Card */}
            <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 16,
                      background: 'var(--obsidian-pill-bg)',
                      color: '#FFFFFF',
                      fontSize: 18,
                      fontWeight: 600,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {profile.member.avatarInitials}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h2 className="card-title">{profile.member.name}</h2>
                      <span className="chip chip-orange">{TIER_LABELS[profile.member.tier]}</span>
                      <span className="chip chip-success">{LIFECYCLE_LABELS[profile.member.lifecycleStage]}</span>
                    </div>
                    <div className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                      OneID：{profile.member.id} · {profile.member.phoneMasked} · 入会 {profile.member.joinedDays} 天
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-glass active"
                  style={{ padding: '7px 14px', fontSize: 12.5 }}
                  onClick={() => onFocusHousehold(profile.household.id, '/b/decisions')}
                >
                  查看触达护栏决策 <ArrowRight size={13} />
                </button>
              </div>

              <div className="grid-3" style={{ gap: 10 }}>
                <div className="glass-subcard">
                  <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>90 天全域家庭价值</div>
                  <div className="tabular" style={{ fontSize: 22, fontWeight: 600, marginTop: 3, color: 'var(--brand-orange-deep)' }}>
                    ¥{profile.member.ltv90Days}
                  </div>
                </div>
                <div className="glass-subcard">
                  <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>全域已核验购买</div>
                  <div className="tabular" style={{ fontSize: 22, fontWeight: 600, marginTop: 3 }}>
                    {profile.member.verifiedPurchases} 次
                  </div>
                </div>
                <div className="glass-subcard">
                  <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>阳光值与多家庭</div>
                  <div className="tabular" style={{ fontSize: 22, fontWeight: 600, marginTop: 3 }}>
                    {profile.member.sunlightPoints} · {siblingHouseholds.length} 户
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Layers size={13} /> 已归集跨渠道轨迹：
                </span>
                {profile.member.channelsMerged.map((ch) => (
                  <span key={ch} className="chip chip-silent" style={{ fontSize: 11.5 }}>
                    <CheckCircle2 size={11} color="#267353" /> {CHANNEL_LABELS[ch]}
                  </span>
                ))}
              </div>
            </section>

            {/* Multi-Home Sub-Profiles Side by Side */}
            <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 className="card-title">多家庭独立档案（同账号下共 {siblingHouseholds.length} 个家）</h3>
              <div className="grid-2" style={{ gap: 12 }}>
                {siblingHouseholds.map((hh) => {
                  const f = domainStore.getInventoryForecast(hh.id)!;
                  const p = domainStore.getRhythmPlan(hh.id);
                  const sku = PRODUCT_SKUS.find((s) => s.id === hh.preferredSkuId) ?? PRODUCT_SKUS[0];
                  const pct = f.estimatedRemaining === null ? 0 : Math.min(100, Math.round((f.estimatedRemaining / 30) * 100));
                  const isCurrent = hh.id === profile.household.id;
                  return (
                    <div
                      key={hh.id}
                      onClick={() => setSelectedId(hh.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedId(hh.id); }}
                      className="glass-subcard"
                      style={{
                        border: isCurrent ? '1.5px solid var(--brand-orange)' : '1px solid rgba(255,255,255,0.85)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 600, fontSize: 14.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {hh.roleTag === 'parents' ? <Heart size={14} color="var(--brand-orange-deep)" /> : <Home size={14} />}
                          {hh.label}
                        </span>
                        <span className={`chip ${hh.replenishmentAuth ? 'chip-success' : 'chip-silent'}`} style={{ fontSize: 11 }}>
                          <ShieldCheck size={11} /> {hh.replenishmentAuth ? '提醒已授权' : '提醒已关闭'}
                        </span>
                      </div>

                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                        {hh.recipientName} · {hh.address}
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                          <span className="muted">估算余量（日耗 {hh.dailyConsumption} 枚）</span>
                          <strong className="tabular">
                            {f.estimatedRemaining === null ? '待校准' : `${Math.ceil(f.estimatedRemaining)} 枚`}
                          </strong>
                        </div>
                        <div style={{ height: 7, borderRadius: 999, background: 'rgba(28,25,23,0.08)', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: 'var(--brand-orange)', borderRadius: 999 }} />
                        </div>
                      </div>

                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <span>常购：{sku.shortName}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {hh.selectedBundleId && (
                            <span className="chip chip-orange" style={{ fontSize: 10.5 }}>
                              {BUNDLE_LABELS[hh.selectedBundleId]}
                            </span>
                          )}
                          <span>{p ? PLAN_TIER_LABELS[p.tier] : '未设节奏'}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 14-Day Stock Decay Curve */}
            <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div className="card-kicker">{profile.household.label} · 未来 14 天消耗轨迹</div>
                  <h3 className="card-title" style={{ marginTop: 2 }}>库存衰减与暖橙补货窗口</h3>
                </div>
                <span className="chip chip-orange tabular">
                  {profile.forecast.windowStartDay !== null && profile.forecast.windowEndDay !== null
                    ? `建议窗口：${formatShortDay(profile.forecast.windowStartDay)}–${formatShortDay(profile.forecast.windowEndDay)}`
                    : '尚无库存基线'}
                </span>
              </div>
              <DecayCurveSvg forecast={profile.forecast} />
            </section>

            {/* Household Timeline */}
            <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 className="card-title">家庭行为与服务时间轴</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {profile.timeline.slice(0, 8).map((ev) => (
                  <div key={ev.id} className="glass-subcard" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{ev.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>{ev.detail}</div>
                    </div>
                    <span className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                      {ev.createdAtText}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
