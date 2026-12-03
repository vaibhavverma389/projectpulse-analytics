import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardPage from './pages/DashboardPage';
import LiveVisitorsPage from './pages/LiveVisitorsPage';
import LoginPage from './pages/LoginPage';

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
          <Route
            path="/mandi"
            element={
              <ProtectedRoute>
                <DashboardPage projectSlug="mandi" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bus"
            element={
              <ProtectedRoute>
                <DashboardPage projectSlug="bus" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student"
            element={
              <ProtectedRoute>
                <DashboardPage projectSlug="student" />
              </ProtectedRoute>
            }
          />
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
