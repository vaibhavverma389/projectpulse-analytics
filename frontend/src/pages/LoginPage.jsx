import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Activity, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { isAuthenticated, loading, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('totp');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleaned = code.trim();
    if (mode === 'totp' && !/^\d{6}$/.test(cleaned)) {
      setError('Enter a valid 6-digit Google Authenticator code.');
      return;
    }
    if (mode === 'recovery' && !/^[a-fA-F0-9]{5}-[a-fA-F0-9]{5}$/.test(cleaned)) {
      setError('Enter a valid recovery code in XXXXX-XXXXX format.');
      return;
    }

    setSubmitting(true);
    try {
      await login(cleaned, mode);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900/90 border border-slate-800 p-7 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <Activity className="h-6 w-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">ProjectPulse Admin</h1>
            <p className="text-xs text-slate-400">Single-Administrator TOTP Access</p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-300 leading-relaxed">
            {mode === 'totp'
              ? 'Open Google Authenticator and enter the current 6-digit verification code for ProjectPulse.'
              : 'Enter one of your single-use offline recovery codes generated during backend CLI setup.'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {mode === 'totp' ? '6-Digit Authenticator Code' : 'Offline Recovery Code'}
            </label>
            <input
              type="text"
              inputMode={mode === 'totp' ? 'numeric' : 'text'}
              autoComplete="one-time-code"
              autoFocus
              maxLength={mode === 'totp' ? 6 : 11}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={mode === 'totp' ? '000000' : 'A1B2C-D3E4F'}
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-center text-xl tracking-[0.35em] font-mono text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Verifying...' : 'Verify & Open Dashboard'}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === 'totp' ? 'recovery' : 'totp'));
              setCode('');
              setError('');
            }}
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {mode === 'totp' ? 'Use offline recovery code' : 'Back to 6-digit TOTP'}
          </button>
          <span className="text-slate-500">24h HTTP-only session</span>
        </div>
      </div>
    </div>
  );
}
