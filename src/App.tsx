import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { domainStore, type BundleAudienceId, type Side } from './domain';
import { useDomainState } from './hooks/useDomain';
import { ToastProvider } from './components/ToastProvider';
import { Topbar, type AdminRoute, type AppRoute, type ConsumerRoute } from './components/Topbar';
import { DemoDrawer } from './components/DemoDrawer';
import {
  GuidedTour,
  readTourPersistence,
  resetTourPersistence,
  writeTourPersistence,
  type TourPersistence,
} from './components/GuidedTour';
import { HomePage } from './pages/consumer/HomePage';
import { RhythmPage } from './pages/consumer/RhythmPage';
import { CardPage } from './pages/consumer/CardPage';
import { TracePage } from './pages/consumer/TracePage';
import { AccountPage } from './pages/consumer/AccountPage';
import { OverviewPage } from './pages/admin/OverviewPage';
import { HouseholdsPage } from './pages/admin/HouseholdsPage';
import { DecisionsPage } from './pages/admin/DecisionsPage';
import { FulfillmentPage } from './pages/admin/FulfillmentPage';
import { PAGE_TRANSITION } from './styles/motion';

const CONSUMER_ROUTES: ConsumerRoute[] = ['/c/home', '/c/rhythm', '/c/card', '/c/trace', '/c/account'];
const ADMIN_ROUTES: AdminRoute[] = ['/b/overview', '/b/households', '/b/decisions', '/b/fulfillment'];

function parseHashRoute(defaultSide: Side): AppRoute {
  const raw = window.location.hash.replace(/^#/, '');
  if ((CONSUMER_ROUTES as string[]).includes(raw)) return raw as ConsumerRoute;
  if ((ADMIN_ROUTES as string[]).includes(raw)) return raw as AdminRoute;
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
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute(state.side));
  const [lastConsumerRoute, setLastConsumerRoute] = useState<ConsumerRoute>('/c/home');
  const [lastAdminRoute, setLastAdminRoute] = useState<AdminRoute>('/b/overview');
  const [focusedAdminHouseholdId, setFocusedAdminHouseholdId] = useState<string>(state.activeHouseholdId);
  const [pendingParentsBundleId, setPendingParentsBundleId] = useState<BundleAudienceId | null>(null);
  const [transitionMeta, setTransitionMeta] = useState<TransitionMeta>({ direction: 1, crossSide: false });
  const [tourOpen, setTourOpen] = useState(false);
  const [tourState, setTourState] = useState<TourPersistence>(() => readTourPersistence());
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
      setLastConsumerRoute(next as ConsumerRoute);
      if (domainStore.getState().side !== 'consumer') domainStore.switchSide('consumer');
    } else {
      setLastAdminRoute(next as AdminRoute);
      if (domainStore.getState().side !== 'admin') domainStore.switchSide('admin');
    }

    if (window.location.hash !== `#${next}`) {
      window.location.hash = next;
    }
  }, []);

  const handleSwitchSide = useCallback(
    (targetSide: Side) => {
      if (tourOpen) setTourOpen(false);
      domainStore.switchSide(targetSide);
      if (targetSide === 'consumer') {
        navigate(lastConsumerRoute);
      } else {
        setFocusedAdminHouseholdId(domainStore.getState().activeHouseholdId);
        navigate(lastAdminRoute);
      }
    },
    [tourOpen, lastConsumerRoute, lastAdminRoute, navigate],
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

  const handleReplayTour = useCallback(() => {
    const targetRoute: AppRoute = state.side === 'consumer' ? '/c/home' : '/b/overview';
    if (route !== targetRoute) navigate(targetRoute);
    setTourOpen(true);
  }, [state.side, route, navigate]);

  const handleTourFinish = useCallback(
    (status: 'completed' | 'skipped') => {
      setTourOpen(false);
      const next: TourPersistence = {
        ...readTourPersistence(),
        [state.side]: status,
      };
      writeTourPersistence(next);
      setTourState(next);
    },
    [state.side],
  );

  const handleResetTour = useCallback(() => {
    setTourOpen(false);
    const fresh = resetTourPersistence();
    setTourState(fresh);
  }, []);

  // Auto-trigger first-visit spotlight tour per side (after 450ms settle)
  useEffect(() => {
    if (tourOpen) return;
    if (tourState[state.side] !== 'pending') return;
    const timer = window.setTimeout(() => {
      setTourOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [state.side, tourState, tourOpen]);

  useEffect(() => {
    document.body.className = state.side === 'admin' ? 'mode-admin' : 'mode-consumer';
  }, [state.side]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(domainStore.getState().side);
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

  return (
    <div className={`app-shell ${state.side === 'admin' ? 'mode-admin' : 'mode-consumer'}`}>
      <Topbar
        side={state.side}
        route={route}
        unread={state.unread}
        onNavigate={navigate}
        onSwitchSide={handleSwitchSide}
        onReplayTour={handleReplayTour}
      />

      <main className="app-main">
        <AnimatePresence
          mode="wait"
          custom={transitionMeta}
          onExitComplete={() => window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })}
        >
          <motion.div
            key={route}
            custom={transitionMeta}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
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
          </motion.div>
        </AnimatePresence>
      </main>

      <DemoDrawer onReplayTour={handleReplayTour} onResetTour={handleResetTour} />

      <GuidedTour
        open={tourOpen}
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
