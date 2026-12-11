import React from 'react';
import { motion } from 'framer-motion';
import {
  Sun,
  CalendarClock,
  CreditCard,
  ShieldCheck,
  User,
  LayoutDashboard,
  Users,
  Sparkles,
  PackageCheck,
  HelpCircle,
  Headphones,
} from 'lucide-react';
import type { Side } from '../domain';
import { SPRING_PILL } from '../styles/motion';
import { BrandLogo } from './BrandLogo';

export type ConsumerRoute =
  | '/c/scan-redeem'
  | '/c/home'
  | '/c/rhythm'
  | '/c/card'
  | '/c/trace'
  | '/c/account'
  | '/c/aftersales';
export type AdminRoute = '/b/overview' | '/b/households' | '/b/decisions' | '/b/fulfillment';
export type AppRoute = ConsumerRoute | AdminRoute;

export const CONSUMER_NAV: Array<{
  path: '/c/home' | '/c/rhythm' | '/c/card' | '/c/trace' | '/c/account';
  label: string;
  short: string;
  icon: React.ReactNode;
}> = [
  { path: '/c/home', label: '首页', short: '首页', icon: <Sun size={18} /> },
  { path: '/c/rhythm', label: '家庭补给', short: '补给', icon: <CalendarClock size={18} /> },
  { path: '/c/card', label: '日晷蛋卡', short: '蛋卡', icon: <CreditCard size={18} /> },
  { path: '/c/trace', label: '品质溯源', short: '溯源', icon: <ShieldCheck size={18} /> },
  { path: '/c/account', label: '我的', short: '我的', icon: <User size={18} /> },
];

export const ADMIN_NAV: Array<{ path: AdminRoute; label: string; short: string; icon: React.ReactNode }> = [
  { path: '/b/overview', label: '经营概览', short: '概览', icon: <LayoutDashboard size={18} /> },
  { path: '/b/households', label: '家庭档案', short: '档案', icon: <Users size={18} /> },
  { path: '/b/decisions', label: '智能触达', short: '触达', icon: <Sparkles size={18} /> },
  { path: '/b/fulfillment', label: '履约工单', short: '工单', icon: <PackageCheck size={18} /> },
];

interface TopbarProps {
  side: Side;
  route: AppRoute;
  unread: Record<Side, number>;
  onNavigate: (route: AppRoute) => void;
  onSwitchSide: (side: Side) => void;
  onReplayTour: () => void;
  onOpenCustomerService: () => void;
}

export function Topbar({
  side,
  route,
  unread,
  onNavigate,
  onSwitchSide,
  onReplayTour,
  onOpenCustomerService,
}: TopbarProps) {
  const navItems = side === 'consumer' ? CONSUMER_NAV : ADMIN_NAV;
  const effectiveRoute = route === '/c/aftersales' ? '/c/account' : route;

  return (
    <>
      <header className="topbar-wrap">
        <div className="topbar">
          <button
            type="button"
            className="topbar-brand"
            onClick={() => onNavigate(side === 'consumer' ? '/c/home' : '/b/overview')}
          >
            <BrandLogo variant="color" height={30} className="topbar-logo-img" />
            <span className="topbar-brand-divider" aria-hidden="true" />
            <span className="topbar-brand-sub">
              {side === 'consumer' ? '家庭鲜蛋会员' : '会员运营台'}
            </span>
          </button>

          <nav className="topbar-nav" aria-label="主导航">
            {navItems.map((item) => {
              const active = effectiveRoute === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  className={`nav-pill ${active ? 'active' : ''}`}
                  style={{ background: 'transparent', boxShadow: 'none' }}
                  onClick={() => onNavigate(item.path)}
                >
                  {active && (
                    <motion.span
                      layoutId={`nav-pill-${side}`}
                      transition={SPRING_PILL}
                      className="nav-pill-active-bg"
                      aria-hidden="true"
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="topbar-actions">
            {side === 'consumer' && (
              <button
                type="button"
                className="topbar-help-btn"
                data-tour="topbar-cs-trigger"
                onClick={onOpenCustomerService}
                title="在线客服"
                aria-label="打开圣迪乐在线客服"
              >
                <Headphones size={15} />
              </button>
            )}

            <button
              type="button"
              className="topbar-guide-btn"
              data-tour="topbar-help-trigger"
              onClick={onReplayTour}
              title="重新播放操作引导"
              aria-label="打开操作引导"
            >
              <HelpCircle size={15} />
              <span className="topbar-guide-label-desktop">操作引导</span>
              <span className="topbar-guide-label-mobile">引导</span>
            </button>

            <div className="side-switcher" data-tour="topbar-side-switch" role="group" aria-label="双端切换">
              <button
                type="button"
                className={`side-btn ${side === 'consumer' ? 'active' : ''}`}
                style={{ background: 'transparent', boxShadow: 'none' }}
                onClick={() => onSwitchSide('consumer')}
              >
                {side === 'consumer' && (
                  <motion.span
                    layoutId="side-switch-pill"
                    transition={SPRING_PILL}
                    className="side-btn-active-bg"
                    aria-hidden="true"
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span>消费者端</span>
                  {side !== 'consumer' && unread.consumer > 0 && (
                    <span className="pulse-badge" aria-label={`${unread.consumer} 条新动态`}>
                      {unread.consumer}
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                className={`side-btn ${side === 'admin' ? 'active' : ''}`}
                style={{ background: 'transparent', boxShadow: 'none' }}
                onClick={() => onSwitchSide('admin')}
              >
                {side === 'admin' && (
                  <motion.span
                    layoutId="side-switch-pill"
                    transition={SPRING_PILL}
                    className="side-btn-active-bg"
                    aria-hidden="true"
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span>运营台</span>
                  {side !== 'admin' && unread.admin > 0 && (
                    <span className="pulse-badge" aria-label={`${unread.admin} 条新动态`}>
                      {unread.admin}
                    </span>
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <nav className="mobile-tabbar" aria-label="移动端导航">
        {navItems.map((item) => {
          const active = effectiveRoute === item.path;
          return (
            <button
              key={item.path}
              type="button"
              className={`mobile-tab-item ${active ? 'active' : ''}`}
              style={{ position: 'relative', background: 'transparent' }}
              onClick={() => onNavigate(item.path)}
            >
              {active && (
                <motion.span
                  layoutId={`mobile-tab-${side}`}
                  transition={SPRING_PILL}
                  className="mobile-tab-active-bg"
                  aria-hidden="true"
                />
              )}
              <span style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                {item.icon}
                <span>{item.short}</span>
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
