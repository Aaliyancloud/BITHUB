import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BiteHubWordmark } from '../BiteHubWordmark';

interface OwnerAuthGateProps {
  onAuthenticated: (token: string, owner: { id: number; email: string; name: string }) => void;
  onBackToSite: () => void;
}

export function OwnerAuthGate({ onAuthenticated, onBackToSite }: OwnerAuthGateProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [envControlled, setEnvControlled] = useState(false);
  const [setupSecretConfigured, setSetupSecretConfigured] = useState(false);

  const [email, setEmail] = useState('owner@bitehub.pk');
  const [name, setName] = useState('BITE HUB Owner');
  const [setupSecret, setSetupSecret] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/owner/auth/status')
      .then(async (r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) {
          throw new Error(`Server status error (${r.status})`);
        }
        return r.json();
      })
      .then((data) => {
        setConfigured(Boolean(data.configured));
        setEnvControlled(Boolean(data.envControlled));
        setSetupSecretConfigured(Boolean(data.setupSecretConfigured));
      })
      .catch((err) =>
        setError(
          err.message.includes('Server status error')
            ? 'Backend API endpoints not reachable. Ensure Vercel serverless API routing is active.'
            : 'Unable to check Owner authentication status.'
        )
      )
      .finally(() => setStatusLoading(false));
  }, []);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!setupSecret.trim()) {
      setError('Deployment setup secret is required.');
      return;
    }
    if (password.length < 12) {
      setError('Password must be at least 12 characters.');
      return;
    }
    if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
      setError('Password must include uppercase, lowercase, and at least one number or symbol.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/owner/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, password, setupSecret: setupSecret.trim() }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error('API route not available');
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Setup failed.');
        return;
      }
      onAuthenticated(data.token, data.owner);
    } catch (err: any) {
      if (err?.message?.includes('API route not available')) {
        setError('Backend API route not accessible on Vercel deployment. Check vercel.json API rewrites.');
      } else {
        setError('Network error during Owner setup.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError('Please enter your Owner password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/owner/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error('API route not available');
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid credentials.');
        return;
      }
      onAuthenticated(data.token, data.owner);
    } catch (err: any) {
      if (err?.message?.includes('API route not available')) {
        setError('Backend API routes not deployed or accessible on this hosting URL. Please ensure Vercel serverless functions (/api/*) are active.');
      } else {
        setError('Network error or server connection failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111111] text-[#F7F4EC] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-xs text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Customer Menu</span>
          </button>
          <BiteHubWordmark size="sm" />
        </div>

        <div className="p-6 sm:p-8 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 space-y-6">
          {statusLoading ? (
            <p className="text-sm text-[#A7A7A7] text-center py-6">Checking Owner access...</p>
          ) : !configured && !setupSecretConfigured ? (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                <ShieldCheck className="w-4 h-4" />
                <span>Deployment Configuration Required</span>
              </div>
              <h1 className="font-display text-3xl font-semibold text-[#F7F4EC]">Owner Setup Locked</h1>
              <p className="text-xs text-[#A7A7A7] leading-relaxed">
                First-time Owner initialization is protected so unauthorized visitors cannot claim the dashboard. Configure <span className="font-mono-num text-[#F0D98A]">OWNER_SETUP_SECRET</span> (at least 12 characters) or <span className="font-mono-num text-[#F0D98A]">OWNER_PASSWORD</span> in your server environment variables / Secrets panel, then restart and reload this page.
              </p>
              {error && (
                <p className="text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-md px-3 py-2">
                  {error}
                </p>
              )}
            </div>
          ) : !configured ? (
            <>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>First-Run Owner Setup</span>
                </div>
                <h1 className="font-display text-3xl font-semibold text-[#F7F4EC]">Claim Owner Dashboard</h1>
                <p className="text-xs text-[#A7A7A7] leading-relaxed">
                  Enter your server deployment setup secret and create a strong Owner password to lock and manage BITE HUB.
                </p>
              </div>

              <form onSubmit={handleSetup} className="space-y-4">
                <div>
                  <label htmlFor="setup-secret" className="block text-xs font-medium text-[#A7A7A7] mb-1.5">
                    Deployment Setup Secret
                  </label>
                  <input
                    id="setup-secret"
                    type="password"
                    value={setupSecret}
                    onChange={(e) => setSetupSecret(e.target.value)}
                    required
                    placeholder="Value of OWNER_SETUP_SECRET"
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label htmlFor="setup-name" className="block text-xs font-medium text-[#A7A7A7] mb-1.5">
                    Owner Name
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label htmlFor="setup-email" className="block text-xs font-medium text-[#A7A7A7] mb-1.5">
                    Owner Email
                  </label>
                  <input
                    id="setup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label htmlFor="setup-pass" className="block text-xs font-medium text-[#A7A7A7] mb-1.5">
                    Create Password (min 12 chars, A-z + 0-9 or symbol)
                  </label>
                  <input
                    id="setup-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={12}
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label htmlFor="setup-confirm" className="block text-xs font-medium text-[#A7A7A7] mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    id="setup-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={12}
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {error && (
                  <p className="text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-md px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] rounded-lg bg-[#D4AF37] text-[#111111] font-semibold text-sm hover:bg-[#F0D98A] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Securing Account...' : 'Create Owner Account & Enter'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                  <KeyRound className="w-4 h-4" />
                  <span>Owner Access Only</span>
                </div>
                <h1 className="font-display text-3xl font-semibold text-[#F7F4EC]">BITE HUB Management</h1>
                <p className="text-xs text-[#A7A7A7]">
                  {envControlled
                    ? 'Enter your configured server OWNER_PASSWORD to continue.'
                    : 'Sign in with your Owner Dashboard password.'}
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-pass" className="block text-xs font-medium text-[#A7A7A7] mb-1.5">
                    Owner Password
                  </label>
                  <input
                    id="login-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoFocus
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {error && (
                  <p className="text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-md px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] rounded-lg bg-[#D4AF37] text-[#111111] font-semibold text-sm hover:bg-[#F0D98A] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Verifying...' : 'Sign In to Dashboard'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
