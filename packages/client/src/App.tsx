import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { ActiveStyleProvider } from './contexts/ActiveStyleContext';
import { GenerationHistoryProvider } from './contexts/GenerationHistoryContext';
import { ToastProvider } from './components/common/ToastProvider';
import ScrollToTop from './components/common/ScrollToTop';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';

const HomePage = lazy(() => import('./pages/HomePage'));
const GenerationPage = lazy(() => import('./pages/GenerationPage'));
const ReshapeMindPage = lazy(() => import('./pages/ReshapeMindPage'));
const TaskDetailPage = lazy(() => import('./pages/TaskDetailPage'));
const GalleryPage = lazy(() => import('./pages/GalleryPage'));
const WorkbenchPage = lazy(() => import('./pages/WorkbenchPage'));
const SelectionBoardPage = lazy(() => import('./pages/SelectionBoardPage'));
const SamplePackPage = lazy(() => import('./pages/SamplePackPage'));
const SelectionSharePage = lazy(() => import('./pages/SelectionSharePage'));

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
      页面加载中...
    </div>
  );
}

function getAppRelativePath() {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  if (normalizedBase !== '/' && window.location.pathname.startsWith(normalizedBase)) {
    return `/${window.location.pathname.slice(normalizedBase.length)}`;
  }
  return window.location.pathname;
}

export default function App() {
  const { user, loading } = useAuth();
  const isPublicShareRoute = getAppRelativePath().startsWith('/selection-share/');

  if (loading && !isPublicShareRoute) {
    return <PageFallback />;
  }

  if (!user) {
    if (isPublicShareRoute) {
      return (
        <ToastProvider>
          <Suspense fallback={<PageFallback />}>
            <ScrollToTop />
            <Routes>
              <Route path="/selection-share/:token" element={<SelectionSharePage />} />
              <Route path="*" element={<Navigate to="/selection-share/not-found" replace />} />
            </Routes>
          </Suspense>
        </ToastProvider>
      );
    }
    return <LoginPage />;
  }

  if (user.businessDomain === 'jewelry' && !getAppRelativePath().startsWith('/jewelry')) {
    window.location.href = '/jewelry/';
    return <PageFallback />;
  }

  return (
    <ToastProvider>
      <ActiveStyleProvider>
        <GenerationHistoryProvider>
          <Suspense fallback={<PageFallback />}>
            <ScrollToTop />
            <Routes>
              <Route path="/" element={<AppLayout><HomePage /></AppLayout>} />
              <Route path="/generate/reshape-mind" element={<ReshapeMindPage />} />
              <Route path="/generate/:feature" element={<GenerationPage />} />
              <Route path="/tasks/:id" element={<TaskDetailPage />} />
              <Route path="/gallery" element={<AppLayout><GalleryPage /></AppLayout>} />
              <Route path="/selection-board" element={<AppLayout><SelectionBoardPage /></AppLayout>} />
              <Route path="/selection-board/:id/sample-pack" element={<AppLayout hideNavigation><SamplePackPage /></AppLayout>} />
              <Route path="/selection-share/:token" element={<SelectionSharePage />} />
              <Route path="/workbench/:taskId" element={<WorkbenchPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </GenerationHistoryProvider>
      </ActiveStyleProvider>
    </ToastProvider>
  );
}
