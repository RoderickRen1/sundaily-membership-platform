import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { domainStore, ENTRY_STORAGE_KEY, type BundleAudienceId, type Side } from './domain';
import { useDomainState } from './hooks/useDomain';
import { ToastProvider } from './components/ToastProvider';
import { Topbar, type AdminRoute, type AppRoute, type ConsumerRoute } from './components/Topbar';
import { DemoDrawer } from './components/DemoDrawer';
import { CustomerServiceDrawer } from './components/CustomerServiceDrawer';
import {
  GuidedTour,
  readTourPersistence,
  resetTourPersistence,
  writeTourPersistence,
  type TourPersistence,
} from './components/GuidedTour';
import { ScanRedeemPage } from './pages/consumer/ScanRedeemPage';
import { HomePage } from './pages/consumer/HomePage';
import { RhythmPage } from './pages/consumer/RhythmPage';
import { CardPage } from './pages/consumer/CardPage';
import { TracePage } from './pages/consumer/TracePage';
import { AccountPage, resetWelcomeGiftPrompted } from './pages/consumer/AccountPage';
import { AfterSalesCenter, type AfterSalesTab } from './pages/consumer/AfterSalesCenter';
import { OverviewPage } from './pages/admin/OverviewPage';
import { HouseholdsPage } from './pages/admin/HouseholdsPage';
import { DecisionsPage } from './pages/admin/DecisionsPage';
import { FulfillmentPage } from './pages/admin/FulfillmentPage';
import { PAGE_TRANSITION } from './styles/motion';

const CONSUMER_ROUTES: ConsumerRoute[] = [
  '/c/scan-redeem',
  '/c/home',
  '/c/rhythm',
  '/c/card',
  '/c/trace',
  '/c/account',
  '/c/aftersales',
];
const ADMIN_ROUTES: AdminRoute[] = ['/b/overview', '/b/households', '/b/decisions', '/b/fulfillment'];

function hasEnteredBefore(): boolean {
  try {
    return window.localStorage.getItem(ENTRY_STORAGE_KEY) === 'entered';
  } catch {
    return false;
  }
}

function markEntered(entered: boolean): void {
  try {
    window.localStorage.setItem(ENTRY_STORAGE_KEY, entered ? 'entered' : 'pending');
  } catch {
    // ignore storage errors
  }
}

function parseInitialHashRoute(defaultSide: Side): AppRoute {
  const raw = window.location.hash.replace(/^#/, '');
  if (raw === '/c/me') return '/c/account';
  if ((CONSUMER_ROUTES as string[]).includes(raw)) return raw as ConsumerRoute;
  if ((ADMIN_ROUTES as string[]).includes(raw)) return raw as AdminRoute;
  if (!hasEnteredBefore()) return '/c/scan-redeem';
  return defaultSide === 'admin' ? '/b/overview' : '/c/home';
}

function getRouteIndex(route: AppRoute): number {
  const ci = CONSUMER_ROUTES.indexOf(route as ConsumerRoute);
  if (ci >= 0) return ci;
  const ai = ADMIN_ROUTES.indexOf(route as AdminRoute);
  return ai >= 0 ? ai : 0;
}

interface TransitionMeta {
  direction: number;
  crossSide: boolean;
}

const pageVariants = {
  initial: (meta: TransitionMeta) =>
    meta.crossSide
      ? { opacity: 0, y: 10, scale: 0.992 }
      : { opacity: 0, x: meta.direction * 14 },
  animate: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: PAGE_TRANSITION.enter,
  },
  exit: (meta: TransitionMeta) =>
    meta.crossSide
      ? { opacity: 0, y: -6, scale: 0.994, transition: PAGE_TRANSITION.exit }
      : { opacity: 0, x: -meta.direction * 10, transition: PAGE_TRANSITION.exit },
};

function AppContent() {
  const state = useDomainState();
  const [route, setRoute] = useState<AppRoute>(() => parseInitialHashRoute(state.side));
  const [lastConsumerRoute, setLastConsumerRoute] = useState<ConsumerRoute>('/c/home');
  const [lastAdminRoute, setLastAdminRoute] = useState<AdminRoute>('/b/overview');
  const [focusedAdminHouseholdId, setFocusedAdminHouseholdId] = useState<string>(state.activeHouseholdId);
  const [pendingParentsBundleId, setPendingParentsBundleId] = useState<BundleAudienceId | null>(null);
  const [afterSalesInitialTab, setAfterSalesInitialTab] = useState<AfterSalesTab>('apply');
  const [csOpen, setCsOpen] = useState(false);
  const [csInitialOrderId, setCsInitialOrderId] = useState<string | null>(null);
  const [transitionMeta, setTransitionMeta] = useState<TransitionMeta>({ direction: 1, crossSide: false });
  const [tourOpen, setTourOpen] = useState(false);
  const [tourState, setTourState] = useState<TourPersistence>(() => readTourPersistence());
  const [scanTourPending, setScanTourPending] = useState(false);
  const prevRouteRef = useRef<AppRoute>(route);

  const navigate = useCallback((next: AppRoute) => {
    const prev = prevRouteRef.current;
    const prevIsAdmin = prev.startsWith('/b/');
    const nextIsAdmin = next.startsWith('/b/');
    const crossSide = prevIsAdmin !== nextIsAdmin;
    const direction = getRouteIndex(next) >= getRouteIndex(prev) ? 1 : -1;

    prevRouteRef.current = next;
    setTransitionMeta({ direction, crossSide });
    setRoute(next);

    if (next.startsWith('/c/')) {
      if (next !== '/c/scan-redeem') setLastConsumerRoute(next as ConsumerRoute);
      if (domainStore.getState().side !== 'consumer') domainStore.switchSide('consumer');
    } else {
      setLastAdminRoute(next as AdminRoute);
      if (domainStore.getState().side !== 'admin') domainStore.switchSide('admin');
    }

    if (window.location.hash !== `#${next}`) {
      window.location.hash = next;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleSwitchSide = useCallback(
    (targetSide: Side) => {
      if (tourOpen) setTourOpen(false);
      if (csOpen) setCsOpen(false);
      markEntered(true);
      domainStore.switchSide(targetSide);
      if (targetSide === 'consumer') {
        navigate(lastConsumerRoute === '/c/scan-redeem' ? '/c/home' : lastConsumerRoute);
      } else {
        setFocusedAdminHouseholdId(domainStore.getState().activeHouseholdId);
        navigate(lastAdminRoute);
      }
    },
    [tourOpen, csOpen, lastConsumerRoute, lastAdminRoute, navigate],
  );

  const handleStartParentsSetupFromHome = useCallback(
    (bundleId: BundleAudienceId) => {
      setPendingParentsBundleId(bundleId);
      navigate('/c/rhythm');
    },
    [navigate],
  );

  const handleFocusHousehold = useCallback(
    (householdId: string, target: AppRoute) => {
      setFocusedAdminHouseholdId(householdId);
      navigate(target);
    },
    [navigate],
  );

  const handleOpenAfterSales = useCallback(
    (initialTab: AfterSalesTab = 'apply') => {
      setAfterSalesInitialTab(initialTab);
      navigate('/c/aftersales');
    },
    [navigate],
  );

  const handleOpenCustomerService = useCallback((initialOrderId?: string) => {
    setCsInitialOrderId(initialOrderId ?? null);
    setCsOpen(true);
  }, []);

  const handleReplayTour = useCallback(() => {
    const targetRoute: AppRoute = state.side === 'consumer' ? '/c/home' : '/b/overview';
    if (route !== targetRoute) navigate(targetRoute);
    setTourOpen(true);
  }, [state.side, route, navigate]);

  const handleTourFinish = useCallback(
    (status: 'completed' | 'skipped') => {
      setTourOpen(false);
      setScanTourPending(false);
      const next: TourPersistence = {
        ...readTourPersistence(),
        [state.side]: status,
      };
      writeTourPersistence(next);
      setTourState(next);
      if (status === 'completed' && state.side === 'consumer' && prevRouteRef.current !== '/c/home') {
        navigate('/c/home');
      }
    },
    [state.side, navigate],
  );

  const handleReplayScanRedeem = useCallback(() => {
    setTourOpen(false);
    setScanTourPending(false);
    setCsOpen(false);
    navigate('/c/scan-redeem');
  }, [navigate]);

  const handleResetAll = useCallback(() => {
    setTourOpen(false);
    setScanTourPending(false);
    setCsOpen(false);
    markEntered(false);
    resetWelcomeGiftPrompted();
    const fresh = resetTourPersistence();
    setTourState(fresh);
    navigate('/c/scan-redeem');
  }, [navigate]);

  // Sync initial route hash on mount so URL reflects /c/scan-redeem cleanly
  useEffect(() => {
    if (!window.location.hash || window.location.hash === '#/' || window.location.hash === '#') {
      window.location.hash = route;
    }
    const nextSide: Side = route.startsWith('/b/') ? 'admin' : 'consumer';
    if (domainStore.getState().side !== nextSide) {
      domainStore.switchSide(nextSide);
    }
  }, []);

  // Auto-trigger V3.2 6-step tour on landing home/overview (~400ms after entering)
  useEffect(() => {
    if (tourOpen) return;
    if (route === '/c/scan-redeem') return;
    if (state.side === 'consumer' && route !== '/c/home') return;
    if (state.side === 'admin' && route !== '/b/overview') return;

    const persisted = readTourPersistence();
    const shouldAutoOpen =
      (state.side === 'consumer' && (scanTourPending || persisted.consumer === 'pending')) ||
      (state.side === 'admin' && persisted.admin === 'pending');

    if (!shouldAutoOpen) return;
    const timer = window.setTimeout(() => {
      setScanTourPending(false);
      setTourOpen(true);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [state.side, route, tourState, tourOpen, scanTourPending]);

  useEffect(() => {
    document.body.className = state.side === 'admin' ? 'mode-admin' : 'mode-consumer';
  }, [state.side]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseInitialHashRoute(domainStore.getState().side);
      prevRouteRef.current = parsed;
      setRoute(parsed);
      const nextSide: Side = parsed.startsWith('/b/') ? 'admin' : 'consumer';
      if (domainStore.getState().side !== nextSide) {
        domainStore.switchSide(nextSide);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (state.side === 'consumer' && route.startsWith('/b/')) {
      prevRouteRef.current = lastConsumerRoute;
      setRoute(lastConsumerRoute);
      window.location.hash = lastConsumerRoute;
    } else if (state.side === 'admin' && route.startsWith('/c/')) {
      prevRouteRef.current = lastAdminRoute;
      setRoute(lastAdminRoute);
      window.location.hash = lastAdminRoute;
    }
  }, [state.side, route, lastConsumerRoute, lastAdminRoute]);

  const isScanRedeem = route === '/c/scan-redeem';

  return (
    <div className={`app-shell ${state.side === 'admin' ? 'mode-admin' : 'mode-consumer'}`}>
      {!isScanRedeem && (
        <Topbar
          side={state.side}
          route={route}
          unread={state.unread}
          onNavigate={navigate}
          onSwitchSide={handleSwitchSide}
          onReplayTour={handleReplayTour}
          onOpenCustomerService={() => handleOpenCustomerService()}
        />
      )}

      <main className={isScanRedeem ? '' : 'app-main'}>
        <motion.div
          key={route}
          custom={transitionMeta}
          variants={pageVariants}
          initial="initial"
          animate="animate"
        >
            {route === '/c/scan-redeem' && (
              <ScanRedeemPage
                onEnterMemberHome={() => {
                  markEntered(true);
                  setScanTourPending(true);
                  navigate('/c/home');
                }}
                onEnterExistingMember={() => {
                  markEntered(true);
                  setTourState(readTourPersistence());
                  navigate('/c/home');
                }}
                onEnterAdminOverview={() => {
                  markEntered(true);
                  handleSwitchSide('admin');
                }}
              />
            )}
            {route === '/c/home' && (
              <HomePage
                onNavigate={navigate}
                onStartParentsSetup={handleStartParentsSetupFromHome}
              />
            )}
            {route === '/c/rhythm' && (
              <RhythmPage
                pendingParentsSetupBundleId={pendingParentsBundleId}
                onConsumePendingParentsSetup={() => setPendingParentsBundleId(null)}
              />
            )}
            {route === '/c/card' && <CardPage />}
            {route === '/c/trace' && <TracePage />}
            {route === '/c/account' && (
              <AccountPage
                tourOpen={tourOpen && !isScanRedeem}
                onOpenAfterSales={handleOpenAfterSales}
                onOpenCustomerService={handleOpenCustomerService}
              />
            )}
            {route === '/c/aftersales' && (
              <AfterSalesCenter
                initialTab={afterSalesInitialTab}
                onBackAccount={() => navigate('/c/account')}
                onOpenCustomerService={handleOpenCustomerService}
              />
            )}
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
        </motion.div>
      </main>

      <DemoDrawer
        onReplayTour={handleReplayTour}
        onReplayScanRedeem={handleReplayScanRedeem}
        onResetAll={handleResetAll}
      />

      <CustomerServiceDrawer
        open={csOpen}
        initialOrderId={csInitialOrderId}
        onClose={() => setCsOpen(false)}
        onNavigate={navigate}
      />

      <GuidedTour
        open={tourOpen && !isScanRedeem}
        side={state.side}
        route={route}
        onNavigate={navigate}
        onFinish={handleTourFinish}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </MotionConfig>
  );
}
