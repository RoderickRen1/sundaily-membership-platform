import React, { useState } from 'react';
import { Calendar, Gift, Sparkles, CheckCircle2, Truck } from 'lucide-react';
import { domainStore, ORDER_STATUS_LABELS, RENEWAL_BENEFIT_TITLE } from '../../domain';
import { useDomainState } from '../../hooks/useDomain';
import { useToast } from '../../components/ToastProvider';
import { SundialCard } from '../../components/SundialCard';
import { PeelStickerCard } from '../../components/PeelStickerCard';
import { SunriseGiftBox } from '../../components/SunriseGiftBox';
import { ConnectedPillButton } from '../../components/ConnectedPillButton';

type CardTab = 'mine' | 'activate' | 'gift';

const DELIVERY_SLOTS = ['明日冷链直发（顺丰）', '工作日晚间送达', '周末上午送达'];

export function CardPage() {
  const state = useDomainState();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<CardTab>('mine');

  const member = domainStore.getCurrentMember();
  const cards = domainStore.getMemberCards();
  const households = domainStore.getMemberHouseholds();

  const [selectedCardId, setSelectedCardId] = useState(cards[0]?.id ?? '');
  const [targetHouseholdId, setTargetHouseholdId] = useState(state.activeHouseholdId);
  const [deliverySlot, setDeliverySlot] = useState(DELIVERY_SLOTS[0]);
  const [note, setNote] = useState('敲门轻放或放丰巢');

  const currentCard = cards.find((c) => c.id === selectedCardId) ?? cards[0];
  const validHouseholdId = households.some((h) => h.id === targetHouseholdId)
    ? targetHouseholdId
    : households[0]?.id ?? '';

  const renewalBenefit = member.unlockedBenefits.find(
    (b) => b.title === RENEWAL_BENEFIT_TITLE && b.status === 'available',
  );
  const alreadyActivatedExtra = state.cards.every((c) => c.status !== 'unactivated');

  const handleRedeem = () => {
    if (!currentCard) return;
    const slotText = note.trim() ? `${deliverySlot} · ${note.trim()}` : deliverySlot;
    const res = domainStore.redeemEggCardPeriod(currentCard.id, validHouseholdId, slotText);
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  const handleActivate = (cardNumber: string, pin: string) => {
    const res = domainStore.activateEggCardByPeel(cardNumber, pin);
    pushToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) {
      setSelectedCardId(res.data.id);
      setTab('mine');
    }
  };

  const handleTransfer = (cardId: string, input: { toName: string; fromName: string; blessing: string }) => {
    const res = domainStore.transferEggCardGift(cardId, input);
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">日晷蛋卡 · 礼遇与转赠</h1>
          <p className="page-subtitle">365 天冰箱磁吸陪伴，按期轻松约蛋；轻揭易撕贴绑新卡，也能把晨光心意转赠亲友。</p>
        </div>

        <div className="segmented-glass" role="tablist" aria-label="蛋卡功能切换">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mine'}
            className={`segmented-btn ${tab === 'mine' ? 'active' : ''}`}
            onClick={() => setTab('mine')}
          >
            <Calendar size={14} /> 我的蛋卡（{cards.length}）
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'activate'}
            className={`segmented-btn ${tab === 'activate' ? 'active' : ''}`}
            onClick={() => setTab('activate')}
          >
            <Sparkles size={14} /> 轻揭激活新卡
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'gift'}
            className={`segmented-btn ${tab === 'gift' ? 'active' : ''}`}
            onClick={() => setTab('gift')}
          >
            <Gift size={14} /> 心意转赠亲友
          </button>
        </div>
      </div>

      {renewalBenefit && (
        <div
          className="glass-card"
          style={{
            marginBottom: 18,
            padding: '14px 20px',
            background: 'linear-gradient(135deg, rgba(255, 106, 0, 0.12) 0%, rgba(255, 253, 249, 0.85) 100%)',
            borderColor: 'rgba(255, 106, 0, 0.25)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--brand-orange-deep)' }}>
              {renewalBenefit.title} 已送达账户
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 2 }}>
              {renewalBenefit.desc}
            </div>
          </div>
          <button
            type="button"
            className="btn-glass active"
            onClick={() => {
              const res = domainStore.redeemBenefit(renewalBenefit.id);
              pushToast(res.message, res.ok ? 'success' : 'error');
            }}
          >
            立即领取续卡礼遇
          </button>
        </div>
      )}

      {tab === 'mine' && (
        <>
          {cards.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: 40 }}>
              <h3 className="card-title">您名下尚未绑定日晷蛋卡</h3>
              <p className="muted" style={{ fontSize: 14, margin: '8px 0 18px' }}>
                点击「轻揭激活新卡」，揭开卡背哑光易撕遮蔽贴即可绑定 6 期或 12 期鲜蛋礼遇。
              </p>
              <ConnectedPillButton label="立即激活新蛋卡" onClick={() => setTab('activate')} />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {cards.length > 1 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {cards.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`btn-glass ${currentCard?.id === c.id ? 'active' : ''}`}
                      onClick={() => setSelectedCardId(c.id)}
                    >
                      <span>{c.cardNumber}</span>
                      <span style={{ opacity: 0.78, fontSize: 12 }}>
                        · {c.status === 'gifted' ? '已转赠' : `${c.redeemedPeriods}/${c.totalPeriods}期`}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {currentCard && (
                <div className="grid-split-60-40" style={{ alignItems: 'start' }}>
                  <div className="glass-card">
                    <SundialCard card={currentCard} />
                  </div>

                  <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <div className="card-kicker tabular">卡号 SDL-{currentCard.cardNumber.replace(/\s+/g, '-')}</div>
                      <h3 className="card-title" style={{ marginTop: 3 }}>
                        {currentCard.status === 'gifted'
                          ? '该礼卡已转赠亲友'
                          : currentCard.redeemedPeriods < currentCard.totalPeriods
                            ? `预约第 ${currentCard.redeemedPeriods + 1} 期鲜蛋`
                            : '本卡全部期数已兑完'}
                      </h3>
                      <div className="tabular" style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 4 }}>
                        剩余 {currentCard.totalPeriods - currentCard.redeemedPeriods} / {currentCard.totalPeriods} 期 · 每期 {currentCard.eggsPerPeriod} 枚 OMEGA-3 营养蛋
                      </div>
                    </div>

                    {currentCard.status === 'gifted' && currentCard.giftInfo ? (
                      <div className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
                        <div style={{ fontWeight: 600 }}>To：{currentCard.giftInfo.toName}</div>
                        <div className="muted">“{currentCard.giftInfo.blessing}”</div>
                        <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                          From：{currentCard.giftInfo.fromName} · {currentCard.giftInfo.giftedAtText} · 待亲友领取
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 7 }}>选择本期收蛋家庭</div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {households.map((hh) => (
                              <button
                                key={hh.id}
                                type="button"
                                className={`btn-glass ${validHouseholdId === hh.id ? 'active' : ''}`}
                                style={{ padding: '7px 14px', fontSize: 13 }}
                                onClick={() => setTargetHouseholdId(hh.id)}
                              >
                                {hh.label}（{hh.recipientName}）
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 7 }}>期望冷链送达时段</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {DELIVERY_SLOTS.map((slot) => (
                              <button
                                key={slot}
                                type="button"
                                className={`btn-glass ${deliverySlot === slot ? 'active' : ''}`}
                                style={{ justifyContent: 'flex-start', padding: '9px 14px', fontSize: 13 }}
                                onClick={() => setDeliverySlot(slot)}
                              >
                                <Truck size={14} /> {slot}
                              </button>
                            ))}
                          </div>
                        </div>

                        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                          <span className="muted">配送备注</span>
                          <input
                            className="glass-input"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="如：放丰巢 / 敲门轻放"
                          />
                        </label>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                          <ConnectedPillButton
                            label={
                              currentCard.redeemedPeriods < currentCard.totalPeriods
                                ? `预约第 ${currentCard.redeemedPeriods + 1} 期鲜蛋`
                                : '已兑完'
                            }
                            onClick={handleRedeem}
                            disabled={currentCard.status !== 'active' || currentCard.redeemedPeriods >= currentCard.totalPeriods}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Redemption Timeline */}
              {currentCard && (
                <div className="glass-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h3 className="card-title">兑换记录时间轴</h3>
                    <span className="chip chip-silent tabular">共 {currentCard.redemptionHistory.length} 期</span>
                  </div>
                  {currentCard.redemptionHistory.length === 0 ? (
                    <div className="muted" style={{ fontSize: 13.5 }}>暂无兑换记录，现在即可预约第 1 期鲜蛋。</div>
                  ) : (
                    <div className="grid-4" style={{ gap: 10 }}>
                      {[...currentCard.redemptionHistory].reverse().map((rec) => (
                        <div key={rec.orderId} className="glass-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span className="tabular" style={{ fontWeight: 600, fontSize: 14 }}>第 {rec.period} 期</span>
                            <span className={`chip ${rec.status === 'delivered' ? 'chip-success' : 'chip-orange'}`} style={{ fontSize: 11 }}>
                              {rec.status === 'delivered' && <CheckCircle2 size={11} />}
                              {ORDER_STATUS_LABELS[rec.status]}
                            </span>
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>收蛋：{rec.householdLabel}</div>
                          <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{rec.dateText} · {rec.orderId}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {tab === 'activate' && (
        <PeelStickerCard onActivate={handleActivate} alreadyActivated={alreadyActivatedExtra} />
      )}

      {tab === 'gift' && (
        <SunriseGiftBox cards={cards} defaultFromName={member.name} onTransfer={handleTransfer} />
      )}
    </div>
  );
}
