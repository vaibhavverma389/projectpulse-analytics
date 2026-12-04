import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardPage from './pages/DashboardPage';
import LiveVisitorsPage from './pages/LiveVisitorsPage';
import LoginPage from './pages/LoginPage';
import { PROJECTS_LIST } from './utils/formatters';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage projectSlug="all" />
              </ProtectedRoute>
            }
          />
          {PROJECTS_LIST.map((project) => (
            <Route
              key={project.slug}
              path={`/${project.slug}`}
              element={
                <ProtectedRoute>
                  <DashboardPage projectSlug={project.slug} />
                </ProtectedRoute>
              }
            />
          ))}
          <Route
            path="/live"
            element={
              <ProtectedRoute>
                <LiveVisitorsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
