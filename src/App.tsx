import React, { useEffect, useState } from 'react';
import { domainStore, type Side } from './domain';
import { useDomainState } from './hooks/useDomain';
import { ToastProvider } from './components/ToastProvider';
import { Topbar, type AdminRoute, type AppRoute, type ConsumerRoute } from './components/Topbar';
import { DemoDrawer } from './components/DemoDrawer';
import { HomePage } from './pages/consumer/HomePage';
import { RhythmPage } from './pages/consumer/RhythmPage';
import { CardPage } from './pages/consumer/CardPage';
import { TracePage } from './pages/consumer/TracePage';
import { AccountPage } from './pages/consumer/AccountPage';
import { OverviewPage } from './pages/admin/OverviewPage';
import { HouseholdsPage } from './pages/admin/HouseholdsPage';
import { DecisionsPage } from './pages/admin/DecisionsPage';
import { FulfillmentPage } from './pages/admin/FulfillmentPage';

const CONSUMER_ROUTES: ConsumerRoute[] = ['/c/home', '/c/rhythm', '/c/card', '/c/trace', '/c/account'];
const ADMIN_ROUTES: AdminRoute[] = ['/b/overview', '/b/households', '/b/decisions', '/b/fulfillment'];

function parseHashRoute(defaultSide: Side): AppRoute {
  const raw = window.location.hash.replace(/^#/, '');
  if ((CONSUMER_ROUTES as string[]).includes(raw)) return raw as ConsumerRoute;
  if ((ADMIN_ROUTES as string[]).includes(raw)) return raw as AdminRoute;
  return defaultSide === 'admin' ? '/b/overview' : '/c/home';
}

function AppContent() {
  const state = useDomainState();
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute(state.side));
  const [lastConsumerRoute, setLastConsumerRoute] = useState<ConsumerRoute>('/c/home');
  const [lastAdminRoute, setLastAdminRoute] = useState<AdminRoute>('/b/overview');
  const [focusedAdminHouseholdId, setFocusedAdminHouseholdId] = useState<string>(state.activeHouseholdId);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    if (next.startsWith('/c/')) {
      setLastConsumerRoute(next as ConsumerRoute);
      if (domainStore.getState().side !== 'consumer') domainStore.switchSide('consumer');
    } else {
      setLastAdminRoute(next as AdminRoute);
      if (domainStore.getState().side !== 'admin') domainStore.switchSide('admin');
    }
    if (window.location.hash !== `#${next}`) {
      window.location.hash = next;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchSide = (targetSide: Side) => {
    domainStore.switchSide(targetSide);
    if (targetSide === 'consumer') {
      navigate(lastConsumerRoute);
    } else {
      setFocusedAdminHouseholdId(domainStore.getState().activeHouseholdId);
      navigate(lastAdminRoute);
    }
  };

  const handleFocusHousehold = (householdId: string, target: AppRoute) => {
    setFocusedAdminHouseholdId(householdId);
    navigate(target);
  };

  useEffect(() => {
    document.body.className = state.side === 'admin' ? 'mode-admin' : 'mode-consumer';
  }, [state.side]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(domainStore.getState().side);
      setRoute(parsed);
      const nextSide: Side = parsed.startsWith('/b/') ? 'admin' : 'consumer';
      if (domainStore.getState().side !== nextSide) {
        domainStore.switchSide(nextSide);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Ensure route stays synced if side changes externally (e.g. resetDemoState)
  useEffect(() => {
    if (state.side === 'consumer' && route.startsWith('/b/')) {
      setRoute(lastConsumerRoute);
      window.location.hash = lastConsumerRoute;
    } else if (state.side === 'admin' && route.startsWith('/c/')) {
      setRoute(lastAdminRoute);
      window.location.hash = lastAdminRoute;
    }
  }, [state.side, route, lastConsumerRoute, lastAdminRoute]);

  return (
    <div className={`app-shell ${state.side === 'admin' ? 'mode-admin' : 'mode-consumer'}`}>
      <Topbar
        side={state.side}
        route={route}
        unread={state.unread}
        onNavigate={navigate}
        onSwitchSide={handleSwitchSide}
      />

      <main className="app-main">
        {route === '/c/home' && <HomePage onNavigate={navigate} />}
        {route === '/c/rhythm' && <RhythmPage />}
        {route === '/c/card' && <CardPage />}
        {route === '/c/trace' && <TracePage />}
        {route === '/c/account' && <AccountPage />}
        {route === '/b/overview' && (
          <OverviewPage onNavigate={navigate} onFocusHousehold={handleFocusHousehold} />
        )}
        {route === '/b/households' && (
          <HouseholdsPage
            focusedHouseholdId={focusedAdminHouseholdId}
            onFocusHousehold={handleFocusHousehold}
          />
        )}
        {route === '/b/decisions' && (
          <DecisionsPage focusedHouseholdId={focusedAdminHouseholdId} onNavigate={navigate} />
        )}
        {route === '/b/fulfillment' && <FulfillmentPage />}
      </main>

      <DemoDrawer />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}
