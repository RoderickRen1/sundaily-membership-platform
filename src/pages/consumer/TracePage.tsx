import React, { useState } from 'react';
import { ScanLine, ShieldCheck, ThermometerSnowflake, CheckCircle2, Flame, Search } from 'lucide-react';
import { domainStore, TRACE_BATCHES, type TraceBatch } from '../../domain';
import { EggTimer } from '../../components/EggTimer';

type TraceTab = 'trace' | 'kitchen';

const REAL_GALLERY = [
  {
    src: './assets/trace-lab-yolk.webp',
    title: '博士实验室鲜蛋质检',
    caption: '蛋黄稠度、哈夫单位与 Omega-3 含量批次抽检',
  },
  {
    src: './assets/trace-lab-compare.webp',
    title: '蛋品营养对比实验',
    caption: '每 100g 含 326mg Omega-3，约为普通鸡蛋 2 倍',
  },
  {
    src: './assets/trace-farm-model.webp',
    title: '22 座超五星生态基地',
    caption: '全自有基地布局，进口大荷兰人 25℃/45% 恒温新风',
  },
  {
    src: './assets/trace-rd-tasting.webp',
    title: '研发中心品鉴开放日',
    caption: '布鲁塞尔美味三星奖章 · 中国航天事业合作伙伴',
  },
];

const BREAKFAST_RECIPES = [
  {
    title: 'K12 补脑快手蛋卷',
    time: '5 分钟',
    tag: '亲子早餐',
    desc: '两枚圣迪乐 OMEGA-3 儿童营养蛋打散，小火 90 秒摊成嫩蛋皮卷入奶酪与玉米粒，细腻香滑不噎口。',
    showChickBadge: true,
  },
  {
    title: '银发低脂暖胃蒸蛋羹',
    time: '8 分钟',
    tag: '爸妈关怀',
    desc: '选用减胆固醇营养蛋，按 1:1.5 兑温水撇去浮沫，盖保鲜膜中火蒸 8 分钟，滴两滴核桃油即成。',
    showChickBadge: false,
  },
  {
    title: '周末溏心牛油果吐司',
    time: '6 分钟',
    tag: '可生食级',
    desc: '水开煮 6 分钟立刻过冰水，切开呈琥珀流心蛋黄，铺在全麦吐司与压泥牛油果上，锁住更多 Omega-3。',
    showChickBadge: false,
  },
];

export function TracePage() {
  const [tab, setTab] = useState<TraceTab>('trace');
  const [queryCode, setQueryCode] = useState(TRACE_BATCHES[0].code);
  const [batch, setBatch] = useState<TraceBatch | null>(TRACE_BATCHES[0]);
  const [notFound, setNotFound] = useState(false);

  const runQuery = (code: string) => {
    setQueryCode(code);
    const result = domainStore.queryTraceBatch(code);
    setBatch(result);
    setNotFound(!result);
  };

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">品质溯源 & 晨光厨房</h1>
          <p className="page-subtitle">一蛋一码查清每一枚鲜蛋的基地与冷链，也把 6/8/10 分钟完美煮蛋带进日常餐桌。</p>
        </div>

        <div className="segmented-glass" role="tablist" aria-label="溯源与厨房切换">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'trace'}
            className={`segmented-btn ${tab === 'trace' ? 'active' : ''}`}
            onClick={() => setTab('trace')}
          >
            <ShieldCheck size={14} /> 一蛋一码 · 品质溯源
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'kitchen'}
            className={`segmented-btn ${tab === 'kitchen' ? 'active' : ''}`}
            onClick={() => setTab('kitchen')}
          >
            <Flame size={14} /> 完美煮蛋时间尺 & 早餐
          </button>
        </div>
      </div>

      {tab === 'trace' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Warm Frosted Glass Search Bar (Reference UI Input Style) */}
          <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runQuery(queryCode);
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="glass-input-wrap">
                <ScanLine size={18} color="var(--brand-orange-deep)" style={{ flexShrink: 0 }} />
                <input
                  type="text"
                  className="tabular"
                  value={queryCode}
                  onChange={(e) => setQueryCode(e.target.value)}
                  placeholder="输入蛋壳喷码或盒内批次码，如 SDL-ZT261209-083"
                  aria-label="批次溯源码"
                />
                <button type="submit" className="btn-white-mini" style={{ padding: '8px 16px', boxShadow: '0 4px 12px -4px rgba(0,0,0,0.12)' }}>
                  <Search size={13} /> 查询
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>近期鲜蛋批次快查：</span>
                {TRACE_BATCHES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    className={`btn-glass ${batch?.code === item.code ? 'active' : ''}`}
                    style={{ padding: '5px 12px', fontSize: 12 }}
                    onClick={() => runQuery(item.code)}
                  >
                    <span className="tabular">{item.code}</span> · {item.baseName}
                  </button>
                ))}
              </div>
            </form>

            {notFound && (
              <div className="glass-subcard" style={{ color: 'var(--status-warning)', fontSize: 13.5 }}>
                未查询到该批次编码，请核对蛋壳喷码或点击上方近期批次查看完整档案。
              </div>
            )}
          </section>

          {batch && (
            <>
              {/* 5-Step Traceability Timeline */}
              <section className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div className="card-kicker tabular">批次号 {batch.code} · {batch.baseName}</div>
                    <h2 className="card-title" style={{ marginTop: 3 }}>5 步全产业链溯源档案</h2>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className="chip chip-success">
                      <CheckCircle2 size={12} /> NSF 可生食 + 无抗双认证
                    </span>
                    <span className="chip chip-orange tabular">
                      <ThermometerSnowflake size={12} /> 冷链车厢 {batch.coldChainTemperature}℃
                    </span>
                  </div>
                </div>

                <div className="grid-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
                  {batch.nodes.map((node) => (
                    <div key={node.step} className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className="tabular"
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            background: 'var(--obsidian-pill-bg)',
                            color: '#FFFFFF',
                            fontSize: 12,
                            fontWeight: 600,
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {node.step}
                        </span>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{node.title}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                        {node.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4 Real Traceability Photos */}
              <section className="glass-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div className="card-kicker">眼见为实的科研与基地</div>
                    <h3 className="card-title" style={{ marginTop: 2 }}>实验室与生态基地实拍</h3>
                  </div>
                  <span className="chip chip-silent">1185 个安全控制点 · NY/T 4069 标准</span>
                </div>

                <div className="grid-4" style={{ gap: 14 }}>
                  {REAL_GALLERY.map((photo) => (
                    <figure key={photo.src} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.9)', background: '#FFFFFF' }}>
                        <img
                          src={photo.src}
                          alt={photo.title}
                          loading="lazy"
                          style={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                      <figcaption>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{photo.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2, lineHeight: 1.45 }}>
                          {photo.caption}
                        </div>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <EggTimer />

          <section className="glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div className="card-kicker">每天 5 分钟 · 零负担营养早餐</div>
                <h3 className="card-title" style={{ marginTop: 2 }}>家庭晨光早餐灵感</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img
                  src="./assets/card-sunrise-flatlay.webp"
                  alt="完美煮蛋时间尺礼盒平拍"
                  style={{ width: 56, height: 36, borderRadius: 10, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.9)' }}
                />
                <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>灵感源自实体「完美煮蛋时间尺」</span>
              </div>
            </div>

            <div className="grid-3" style={{ gap: 14 }}>
              {BREAKFAST_RECIPES.map((recipe) => (
                <article
                  key={recipe.title}
                  className="glass-subcard"
                  style={{ display: 'flex', flexDirection: 'column', gap: 10, position: 'relative' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span className="chip chip-orange">{recipe.time}</span>
                      <span className="chip chip-silent">{recipe.tag}</span>
                    </div>
                    {recipe.showChickBadge && (
                      <img
                        src="./assets/chick-badge.webp"
                        alt="亲子早餐小徽章"
                        width={36}
                        height={36}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: '1.5px solid rgba(255,255,255,0.9)',
                          boxShadow: '0 4px 10px -4px rgba(0,0,0,0.18)',
                        }}
                      />
                    )}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 600 }}>{recipe.title}</div>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                    {recipe.desc}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
