import React from 'react';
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
} from 'lucide-react';
import type { Side } from '../domain';

export type ConsumerRoute = '/c/home' | '/c/rhythm' | '/c/card' | '/c/trace' | '/c/account';
export type AdminRoute = '/b/overview' | '/b/households' | '/b/decisions' | '/b/fulfillment';
export type AppRoute = ConsumerRoute | AdminRoute;

export const CONSUMER_NAV: Array<{ path: ConsumerRoute; label: string; short: string; icon: React.ReactNode }> = [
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
}

export function Topbar({ side, route, unread, onNavigate, onSwitchSide }: TopbarProps) {
  const navItems = side === 'consumer' ? CONSUMER_NAV : ADMIN_NAV;

  return (
    <>
      <header className="topbar-wrap">
        <div className="topbar">
          <button
            type="button"
            className="topbar-brand"
            onClick={() => onNavigate(side === 'consumer' ? '/c/home' : '/b/overview')}
          >
            <span className="brand-sun-orb" aria-hidden="true" />
            <span>
              <div className="brand-title">圣迪乐 SUNDaily</div>
              <div className="brand-subtitle">
                {side === 'consumer' ? '家庭鲜蛋会员' : '会员运营台'}
              </div>
            </span>
          </button>

          <nav className="topbar-nav" aria-label="主导航">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                className={`nav-pill ${route === item.path ? 'active' : ''}`}
                onClick={() => onNavigate(item.path)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="side-switcher" role="group" aria-label="双端切换">
            <button
              type="button"
              className={`side-btn ${side === 'consumer' ? 'active' : ''}`}
              onClick={() => onSwitchSide('consumer')}
            >
              <span>消费者端</span>
              {side !== 'consumer' && unread.consumer > 0 && (
                <span className="pulse-badge" aria-label={`${unread.consumer} 条新动态`}>
                  {unread.consumer}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`side-btn ${side === 'admin' ? 'active' : ''}`}
              onClick={() => onSwitchSide('admin')}
            >
              <span>运营台</span>
              {side !== 'admin' && unread.admin > 0 && (
                <span className="pulse-badge" aria-label={`${unread.admin} 条新动态`}>
                  {unread.admin}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-tabbar" aria-label="移动端导航">
        {navItems.map((item) => (
          <button
            key={item.path}
            type="button"
            className={`mobile-tab-item ${route === item.path ? 'active' : ''}`}
            onClick={() => onNavigate(item.path)}
          >
            {item.icon}
            <span>{item.short}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
