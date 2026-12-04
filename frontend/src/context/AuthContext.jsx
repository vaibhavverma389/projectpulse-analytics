import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setFallbackToken, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/me', { skipUnauthorizedHandler: true });
      setIsAuthenticated(Boolean(res.authenticated));
      setAdmin(res.admin || null);
    } catch {
      setFallbackToken('');
      setIsAuthenticated(false);
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setFallbackToken('');
      setIsAuthenticated(false);
      setAdmin(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = async (code, mode = 'totp') => {
    setFallbackToken('');
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ code, mode }),
      skipUnauthorizedHandler: true,
    });

    // Prefer the HTTP-only cookie; fall back to Bearer token only if the browser blocks cross-site cookies
    try {
      await apiFetch('/api/auth/me', {
        skipAuthHeader: true,
        skipUnauthorizedHandler: true,
      });
    } catch {
      if (res.token) {
        setFallbackToken(res.token);
      }
    }

    setIsAuthenticated(true);
    setAdmin(res.admin || null);
    return res;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        skipUnauthorizedHandler: true,
      });
    } finally {
      setFallbackToken('');
      setIsAuthenticated(false);
      setAdmin(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated,
        loading,
        login,
        logout,
        checkSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
