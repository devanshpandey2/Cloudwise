import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext.jsx';
import AppLayout from './components/AppLayout.jsx';
import LoadingScreen from './components/LoadingScreen.jsx';
import { ToastStack } from './components/ui.jsx';

const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const EstimatorPage = lazy(() => import('./pages/EstimatorPage.jsx'));
const RecommendationsPage = lazy(() => import('./pages/RecommendationsPage.jsx'));
const CostComparisonPage = lazy(() => import('./pages/CostComparisonPage.jsx'));
const ElasticityPage = lazy(() => import('./pages/ElasticityPage.jsx'));
const SavedScenariosPage = lazy(() => import('./pages/SavedScenariosPage.jsx'));
const ComparePage = lazy(() => import('./pages/ComparePage.jsx'));
const HowWeDecidePage = lazy(() => import('./pages/HowWeDecidePage.jsx'));
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="scene-loader-ring" aria-hidden="true" />
      <p>Opening workspace…</p>
    </div>
  );
}

function AppToasts() {
  const { toasts, dismissToast } = useApp();
  return <ToastStack toasts={toasts} onDismiss={dismissToast} />;
}

function AppRoutes() {
  const location = useLocation();
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes location={location}>
        <Route path="/" element={<LandingPage />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/estimator" element={<EstimatorPage />} />
          <Route path="/recommendations" element={<RecommendationsPage />} />
          <Route path="/cost-comparison" element={<CostComparisonPage />} />
          <Route path="/elasticity" element={<ElasticityPage />} />
          <Route path="/scenarios" element={<SavedScenariosPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/how-we-decide" element={<HowWeDecidePage />} />
          <Route path="/about" element={<AboutPage />} />
        </Route>
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const [booted, setBooted] = useState(false);
  const [progress, setProgress] = useState(8);

  useEffect(() => {
    let active = true;
    const startedAt = performance.now();
    const isLanding = window.location.pathname === '/';
    const heroReady = isLanding
      ? import('./three/HeroScene.jsx').catch(() => null)
      : Promise.resolve();
    const fontsReady = document.fonts?.ready || Promise.resolve();
    const minimumBoot = new Promise((resolve) => window.setTimeout(resolve, 900));
    const progressTimer = window.setInterval(() => {
      if (active) setProgress((value) => Math.min(92, value + 7 + Math.random() * 8));
    }, 130);

    Promise.all([heroReady, fontsReady, minimumBoot, new Promise((resolve) => window.setTimeout(resolve, 300))]).then(() => {
      if (!active) return;
      window.clearInterval(progressTimer);
      setProgress(100);
      const remaining = Math.max(0, 1050 - (performance.now() - startedAt));
      window.setTimeout(() => {
        if (active) setBooted(true);
      }, remaining + 160);
    });

    return () => {
      active = false;
      window.clearInterval(progressTimer);
    };
  }, []);

  return (
    <AppProvider>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>{!booted && <LoadingScreen progress={progress} />}</AnimatePresence>
        {booted && <AppRoutes />}
        <AppToasts />
      </MotionConfig>
    </AppProvider>
  );
}
