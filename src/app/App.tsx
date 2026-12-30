import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MainLayout } from '@/app/layouts/MainLayout';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { TOOLS_REGISTRY } from '@/core/registry';

const ToolsDirectoryPage = lazy(() => import('@/app/pages/ToolsDirectoryPage'));

function LoadingFallback() {
  return (
    <div
      className="h-full w-full flex items-center justify-center text-[13px]"
      style={{ color: 'var(--color-text-muted)' }}
    >
      正在加载工具...
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <MainLayout>
        <ErrorBoundary>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              {TOOLS_REGISTRY.filter((t) => t.status === 'ready' && t.component).map((tool) => {
                const Component = tool.component!;
                return <Route key={tool.id} path={tool.path} element={<Component />} />;
              })}
              <Route path="/directory" element={<ToolsDirectoryPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </MainLayout>
    </BrowserRouter>
  );
}

export default App;
