import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gift,
  Heart,
  Home,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  DEFAULT_MEMBER_ID,
  domainStore,
  SCAN_DEMO_CARD_NUMBER,
  SCAN_DEMO_CARD_PIN,
  type Household,
  type ScanRedeemResult,
} from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { BrandLogo } from '../../components/BrandLogo';
import { ConnectedPillButton } from '../../components/ConnectedPillButton';
import { SegmentedGlass } from '../../components/SegmentedGlass';
import { SundialCard } from '../../components/SundialCard';
import { EASE_IOS } from '../../styles/motion';

interface ScanRedeemPageProps {
  onEnterMemberHome: () => void;
  onEnterExistingMember: () => void;
  onEnterAdminOverview: () => void;
}

const GIFT_PRESETS = [
  {
    label: '好友礼赠',
    fromName: '林婉清',
    toName: '苏晴',
    blessing: '愿你们每天都有热乎的早餐，日子鲜鲜亮亮。',
  },
  {
    label: '商务礼谢',
    fromName: '周明轩',
    toName: '苏晴',
    blessing: '感谢一路相伴，送上一年晨光里的鲜蛋心意。',
  },
];

const DELIVERY_SLOTS: Array<{
  slot: string;
  pref: Household['deliveryPreference'];
  tag: string;
}> = [
  { slot: '明日冷链直发（顺丰）', pref: 'confirm_each_time', tag: '推荐' },
  { slot: '工作日晚间送达', pref: 'weekday_evening', tag: '18:00–21:00' },
  { slot: '周末上午送达', pref: 'weekend_morning', tag: '09:00–12:00' },
];

function computeNextDemoCardNumber(existingCardNumbers: string[]): string {
  const normalized = new Set(existingCardNumbers.map((c) => c.replace(/\s+/g, '')));
  const baseDigits = Number(SCAN_DEMO_CARD_NUMBER.replace(/\s+/g, ''));
  for (let offset = 0; offset < 50; offset++) {
    const candidate = String(baseDigits + offset);
    if (!normalized.has(candidate)) {
      return `${candidate.slice(0, 4)} ${candidate.slice(4)}`;
    }
  }
  return SCAN_DEMO_CARD_NUMBER;
}

export function ScanRedeemPage({
  onEnterMemberHome,
  onEnterExistingMember,
  onEnterAdminOverview,
}: ScanRedeemPageProps) {
  const state = useDomainState();
  const { pushToast } = useToast();

  const nextDemoCardNumber = useMemo(
    () => computeNextDemoCardNumber(state.cards.map((c) => c.cardNumber)),
    [state.cards],
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [origin, setOrigin] = useState<'gift' | 'self'>('gift');
  const [giftIdx, setGiftIdx] = useState(0);
  const [peelProgress, setPeelProgress] = useState(0);
  const [cardNumber, setCardNumber] = useState(nextDemoCardNumber);
  const [pin, setPin] = useState(SCAN_DEMO_CARD_PIN);

  // Step 2 fields
  const [roleTag, setRoleTag] = useState<'self' | 'parents'>('self');
  const [peopleCount, setPeopleCount] = useState(3);
  const [slotIdx, setSlotIdx] = useState(0);
  const [recipientName, setRecipientName] = useState('苏晴');
  const [address, setAddress] = useState('成都市高新区交子大道 · 悠方寓所');
  const [enableGentleReminder, setEnableGentleReminder] = useState(true);

  const [redeemResult, setRedeemResult] = useState<ScanRedeemResult | null>(null);

  const peeled = peelProgress >= 75;
  const currentGift = GIFT_PRESETS[giftIdx];
  const dailyEst = Math.max(1, Math.min(6, Math.round(peopleCount * 0.8 * 2) / 2));
  const daysRangeMin = Math.max(4, Math.floor(30 / (dailyEst + 0.3)));
  const daysRangeMax = Math.max(daysRangeMin + 2, Math.ceil(30 / Math.max(0.8, dailyEst - 0.2)));

  const handlePeelOrOcr = () => {
    setPeelProgress(100);
    setCardNumber(nextDemoCardNumber);
    setPin(SCAN_DEMO_CARD_PIN);
    pushToast(`已识别实体蛋卡 SDL-${nextDemoCardNumber.replace(/\s+/g, '-')}`, 'success');
  };

  const handleGoStep2 = () => {
    if (!peeled) {
      setPeelProgress(100);
      setCardNumber(nextDemoCardNumber);
      setPin(SCAN_DEMO_CARD_PIN);
    }
    setStep(2);
  };

  const handleConfirmRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenSlot = DELIVERY_SLOTS[slotIdx] ?? DELIVERY_SLOTS[0];
    const res = domainStore.completeScanEggCardRedemption({
      cardNumber: cardNumber.trim() || nextDemoCardNumber,
      pin: pin.trim() || SCAN_DEMO_CARD_PIN,
      origin,
      fromName: origin === 'gift' ? currentGift.fromName : undefined,
      blessing: origin === 'gift' ? currentGift.blessing : undefined,
      recipientName: recipientName.trim() || '苏晴',
      householdLabel: roleTag === 'parents' ? '爸妈的家' : '我的家',
      roleTag,
      address: address.trim() || '成都市高新区交子大道 · 悠方寓所',
      peopleCount,
      deliveryPreference: chosenSlot.pref,
      deliverySlot: chosenSlot.slot,
      enableGentleReminder,
    });
    if (res.ok) {
      setRedeemResult(res.data);
      setStep(3);
      pushToast(res.message, 'success');
    } else {
      pushToast(res.message, 'error');
    }
  };

  const handleSkipAsExisting = () => {
    domainStore.switchPersona(DEFAULT_MEMBER_ID);
    onEnterExistingMember();
  };

  return (
    <div style={{ minHeight: '100vh' }}>
      {/* Immersive Minimal Header */}
      <header className="scan-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BrandLogo variant="color" height={30} />
          <span className="topbar-brand-divider" aria-hidden="true" />
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink-secondary)' }}>
            实体蛋卡扫码兑换
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-glass"
            style={{ padding: '7px 14px', fontSize: 12.5 }}
            onClick={handleSkipAsExisting}
          >
            已是会员 · 直接进入会员主页 <ArrowRight size={13} />
          </button>
          <button
            type="button"
            className="btn-glass"
            style={{ padding: '7px 12px', fontSize: 12, color: 'var(--ink-secondary)' }}
            onClick={onEnterAdminOverview}
          >
            运营台
          </button>
        </div>
      </header>

      <main className="scan-stage">
        {/* 3-Step Compact Progress Bar */}
        <div className="scan-steps-bar" aria-label="蛋卡兑换进度">
          {[
            { num: 1, label: '1 扫码开卡' },
            { num: 2, label: '2 约第 1 盒蛋' },
            { num: 3, label: '3 开启会员' },
          ].map((item) => (
            <span
              key={item.num}
              className={`scan-step-pill ${step === item.num ? 'active' : step > item.num ? 'done' : ''}`}
            >
              {step > item.num && <CheckCircle2 size={13} />}
              {item.label}
            </span>
          ))}
        </div>

        {/* STEP 1: Scan & Peel Card */}
        {step === 1 && (
          <motion.section
            key="scan-step-1"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.24, ease: EASE_IOS }}
              className="glass-card"
              style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="card-kicker">零注册墙 · 30 秒预约您的第一盒鲜蛋</div>
                  <h1 className="page-title" style={{ marginTop: 3, fontSize: 25 }}>
                    轻揭易撕贴，开启一年鲜蛋晨光
                  </h1>
                </div>

                <SegmentedGlass
                  layoutId="scan-origin-mode"
                  compact
                  role="group"
                  ariaLabel="蛋卡来路切换"
                  value={origin}
                  onChange={setOrigin}
                  options={[
                    { value: 'gift', label: '好友礼赠 · 含祝福', icon: <Gift size={13} /> },
                    { value: 'self', label: '自购礼遇年卡', icon: <Sparkles size={13} /> },
                  ]}
                />
              </div>

              {origin === 'gift' ? (
                <div
                  style={{
                    borderRadius: 22,
                    padding: '16px 20px',
                    background: 'linear-gradient(135deg, rgba(255, 248, 238, 0.92) 0%, rgba(255, 106, 0, 0.08) 100%)',
                    border: '1px solid rgba(255, 106, 0, 0.20)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1, minWidth: 220 }}>
                    <div style={{ fontSize: 12, color: 'var(--brand-orange-deep)', fontWeight: 600 }}>
                      To 亲爱的 {currentGift.toName} · 收到一份圣迪乐日晷年卡心意
                    </div>
                    <div style={{ fontSize: 14.5, fontWeight: 500, color: 'var(--ink-primary)', lineHeight: 1.55 }}>
                      “{currentGift.blessing}”
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      —— From {currentGift.label} {currentGift.fromName}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-glass"
                    style={{ padding: '6px 12px', fontSize: 12 }}
                    onClick={() => setGiftIdx((i) => (i + 1) % GIFT_PRESETS.length)}
                  >
                    换一封祝福看看
                  </button>
                </div>
              ) : (
                <div className="glass-subcard" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>圣迪乐 OMEGA-3 营养礼遇年卡（日晷旗舰版）</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                      共 12 期 × 30 枚 OMEGA-3 营养蛋 · 全国顺丰 48h 冷链按需预约直发
                    </div>
                  </div>
                  <span className="chip chip-orange">12 期鲜蛋待开启</span>
                </div>
              )}

              {/* Interactive Matte Peel Sticker Stage */}
              <div className="grid-2" style={{ alignItems: 'center' }}>
                <div
                  style={{
                    borderRadius: 22,
                    background: '#FBF7F0',
                    border: '1px solid rgba(255,255,255,0.92)',
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }}
                >
                  <img
                    src="./assets/card-peel-sticker.webp"
                    alt="哑光易撕遮蔽贴实体参考"
                    style={{ width: '100%', height: 158, objectFit: 'cover', borderRadius: 16, display: 'block' }}
                  />

                  <div
                    style={{
                      position: 'relative',
                      borderRadius: 16,
                      background: '#FFFFFF',
                      border: '1px solid rgba(28,25,23,0.08)',
                      padding: '15px 16px',
                      overflow: 'hidden',
                      minHeight: 78,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', letterSpacing: '0.06em' }}>CARD NO.</div>
                      <div className="tabular" style={{ fontSize: 19, fontWeight: 600, letterSpacing: '0.06em' }}>
                        SDL-{cardNumber.replace(/\s+/g, '-')}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', letterSpacing: '0.06em' }}>PIN</div>
                      <div className="tabular" style={{ fontSize: 19, fontWeight: 600, color: 'var(--brand-orange-deep)' }}>
                        {pin}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePeelOrOcr}
                      aria-label="轻揭易撕遮蔽贴"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        border: 'none',
                        borderRadius: 16,
                        background: 'linear-gradient(135deg, #ECE3D7 0%, #DFD3C3 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0 16px',
                        transform: `translateX(${peelProgress}%) skewX(${-peelProgress * 0.08}deg)`,
                        opacity: Math.max(0, 1 - peelProgress / 115),
                        pointerEvents: peeled ? 'none' : 'auto',
                        transition: 'transform 340ms var(--ease-spring), opacity 260ms ease',
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#5C5145' }}>
                        轻揭哑光易撕膜（不脏手）
                      </span>
                      <span
                        style={{
                          background: 'var(--brand-orange)',
                          color: '#FFFFFF',
                          fontSize: 12,
                          fontWeight: 600,
                          padding: '6px 12px',
                          borderRadius: 999,
                        }}
                      >
                        轻揭拉角 →
                      </span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>向右轻揭</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={peelProgress}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setPeelProgress(v);
                        if (v >= 75) {
                          setCardNumber(nextDemoCardNumber);
                          setPin(SCAN_DEMO_CARD_PIN);
                        }
                      }}
                      className="warm-slider"
                      aria-label="向右滑动揭开易撕贴"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {peeled ? (
                      <span className="chip chip-success">
                        <CheckCircle2 size={13} /> 核验通过 · 12 期 OMEGA-3 营养蛋待开启
                      </span>
                    ) : (
                      <span className="chip chip-orange">待揭膜验证</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn-glass accent" onClick={handlePeelOrOcr}>
                      <ScanLine size={15} /> 拍照识别卡密 · 免手输
                    </button>
                    <button type="button" className="btn-glass" onClick={handlePeelOrOcr}>
                      轻揭易撕贴
                    </button>
                  </div>

                  <div className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span className="muted">实体卡号</span>
                      <strong className="tabular">{peeled ? `SDL-${cardNumber.replace(/\s+/g, '-')}` : '轻揭后自动回填'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span className="muted">鲜蛋权益</span>
                      <strong>12 期 × 30 枚 OMEGA-3 营养蛋</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span className="muted">品质保障</span>
                      <span style={{ color: 'var(--status-success)', fontWeight: 500 }}>NSF 可生食 + 无抗双认证</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                    <ConnectedPillButton label="验卡完成 · 预约第 1 盒鲜蛋" onClick={handleGoStep2} />
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* STEP 2: Book 1st Box + Plant Rhythm Seed */}
          {step === 2 && (
            <motion.section
              key="scan-step-2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.24, ease: EASE_IOS }}
              className="glass-card"
            >
              <form onSubmit={handleConfirmRedeem} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div>
                  <div className="card-kicker tabular">卡号 SDL-{cardNumber.replace(/\s+/g, '-')} · 第 1 / 12 期鲜蛋</div>
                  <h2 className="page-title" style={{ marginTop: 3, fontSize: 24 }}>
                    填写收蛋信息，马上冷链直发
                  </h2>
                </div>

                {/* 1. Which Home */}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>1. 这盒鲜蛋送到哪里？</div>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <button
                      type="button"
                      className={`btn-glass ${roleTag === 'self' ? 'active' : ''}`}
                      style={{ padding: '12px 16px', borderRadius: 18, justifyContent: 'flex-start' }}
                      onClick={() => setRoleTag('self')}
                    >
                      <Home size={16} />
                      <span>送到我的家</span>
                    </button>
                    <button
                      type="button"
                      className={`btn-glass ${roleTag === 'parents' ? 'active' : ''}`}
                      style={{ padding: '12px 16px', borderRadius: 18, justifyContent: 'flex-start' }}
                      onClick={() => setRoleTag('parents')}
                    >
                      <Heart size={16} />
                      <span>送给爸妈的家</span>
                    </button>
                  </div>
                  {roleTag === 'parents' && (
                    <div style={{ fontSize: 12.5, color: 'var(--brand-orange-deep)', marginTop: 7 }}>
                      将同步解锁「家庭关爱专属礼」，发货与签收状态第一时间同步告知您。
                    </div>
                  )}
                </div>

                {/* 2. People Count (Rhythm Seed) */}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>2. 家里有几口人吃蛋？（帮您估算下期补蛋节奏）</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {[1, 2, 3, 4, 5].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        className={`btn-glass ${peopleCount === cnt ? 'active' : ''}`}
                        style={{ flex: 1, minWidth: 68 }}
                        onClick={() => setPeopleCount(cnt)}
                      >
                        {cnt === 5 ? '5 人+' : `${cnt} 人`}
                      </button>
                    ))}
                  </div>
                  <div
                    style={{
                      marginTop: 9,
                      padding: '9px 12px',
                      borderRadius: 14,
                      background: 'var(--brand-orange-soft)',
                      color: 'var(--brand-orange-deep)',
                      fontSize: 12.5,
                    }}
                  >
                    按 {peopleCount === 5 ? '5 口以上' : `${peopleCount} 口`}之家估算，这盒 30 枚约够吃{' '}
                    <strong className="tabular">{daysRangeMin}–{daysRangeMax} 天</strong>，快吃完前我们会轻问一句再发下一期。
                  </div>
                </div>

                {/* 3. Cold Chain Slot */}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>3. 期望冷链送达时段</div>
                  <div className="grid-3" style={{ gap: 8 }}>
                    {DELIVERY_SLOTS.map((item, idx) => (
                      <button
                        key={item.slot}
                        type="button"
                        className={`btn-glass ${slotIdx === idx ? 'active' : ''}`}
                        style={{ flexDirection: 'column', gap: 3, padding: '11px 10px', borderRadius: 16 }}
                        onClick={() => setSlotIdx(idx)}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13 }}>
                          <Truck size={13} /> {item.slot.replace('（顺丰）', '')}
                        </span>
                        <span style={{ fontSize: 11, opacity: 0.78 }}>{item.tag}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Recipient & Address */}
                <div className="grid-2" style={{ gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>收货人姓名</span>
                    <input
                      className="glass-input"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      required
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>收货地址</span>
                    <input
                      className="glass-input"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      required
                    />
                  </label>
                </div>

                <label
                  className="glass-subcard"
                  style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--ink-secondary)', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={enableGentleReminder}
                    onChange={(e) => setEnableGentleReminder(e.target.checked)}
                  />
                  <ShieldCheck size={16} color="#267353" style={{ flexShrink: 0 }} />
                  <span>鲜蛋快吃完前轻问一句，每期经我确认才发货（绝不自动扣款，随时可停）</span>
                </label>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <button type="button" className="btn-glass" onClick={() => setStep(1)}>
                    <ArrowLeft size={14} /> 返回上一步
                  </button>
                  <ConnectedPillButton type="submit" label="确认预约第 1 盒鲜蛋（30 枚 · 年卡抵扣 ¥0）" />
                </div>
              </form>
            </motion.section>
          )}

          {/* STEP 3: Redemption Success + Natural Membership Aha Moment */}
          {step === 3 && redeemResult && (
            <motion.section
              key="scan-step-3"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.24, ease: EASE_IOS }}
              style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
            >
              <div className="grid-split-60-40" style={{ alignItems: 'start' }}>
                <div className="glass-card">
                  <SundialCard card={redeemResult.card} />
                </div>

                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <span className="chip chip-success" style={{ width: 'fit-content' }}>
                    <CheckCircle2 size={13} /> 第 1 期鲜蛋已预约成功
                  </span>

                  <div>
                    <h2 className="card-title" style={{ fontSize: 21 }}>
                      欢迎加入圣迪乐，{redeemResult.member.name}
                    </h2>
                    <div className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                      订单号 {redeemResult.order.id} · 30 枚 OMEGA-3 营养蛋 · 顺丰 48h 恒温冷链
                    </div>
                  </div>

                  {/* Aha Moment Warm Orange Glass Callout */}
                  <div
                    style={{
                      borderRadius: 18,
                      padding: '14px 16px',
                      background: 'linear-gradient(145deg, rgba(255, 106, 0, 0.13) 0%, rgba(255, 163, 60, 0.08) 100%)',
                      border: '1px solid rgba(255, 106, 0, 0.24)',
                      fontSize: 13.5,
                      lineHeight: 1.62,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    您的年卡已自动为您点亮 <strong>圣迪乐家庭会员</strong> 身份（已到账{' '}
                    <strong className="tabular" style={{ color: 'var(--brand-orange-deep)' }}>
                      {redeemResult.member.sunlightPoints} 阳光值
                    </strong>{' '}
                    与入会礼遇），未来 11 期鲜蛋将陪伴您一整年。我们已按您家{' '}
                    <strong className="tabular">{redeemResult.household.peopleCount} 口人</strong> 估算出下次快吃完的窗口，到时轻声问您一句再发货。
                  </div>

                  <div className="glass-subcard" style={{ fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div>收蛋家庭：{redeemResult.household.label}（{redeemResult.household.address}）</div>
                    <div>配送方式：{redeemResult.order.deliverySlot} · 年卡抵扣 ¥0</div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10, marginTop: 4 }}>
                    <ConnectedPillButton label="进入我的圣迪乐会员主页" onClick={onEnterMemberHome} />
                    <button
                      type="button"
                      onClick={onEnterAdminOverview}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        fontSize: 12.5,
                        color: 'var(--ink-secondary)',
                        padding: '4px 2px',
                      }}
                    >
                      去运营台看这笔新客首单同步 →
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>
          )}
      </main>
    </div>
  );
}
