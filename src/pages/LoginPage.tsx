import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { enableNetwork } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { ROLE_DEFINITIONS } from '@/lib/permissions';
import { useErpStore } from '@/store/useErpStore';
import { AcademyLogoMark } from '@/components/shared/AcademyLogoMark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export function LoginPage() {
  const navigate = useNavigate();
  const authReady = useErpStore((s) => s.authReady);
  const isAuthenticated = useErpStore((s) => s.isAuthenticated);
  const authError = useErpStore((s) => s.authError);
  const role = useErpStore((s) => s.session.role);
  const settings = useErpStore((s) => s.settings);

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loadingEmail, setLoadingEmail] = React.useState(false);
  const [loadingGoogle, setLoadingGoogle] = React.useState(false);
  const [resetSent, setResetSent] = React.useState<string | null>(null);
  const [localError, setLocalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (authReady && isAuthenticated) {
      const target = ROLE_DEFINITIONS[role]?.defaultRoute ?? '/dashboard';
      navigate(target, { replace: true });
    }
  }, [authReady, isAuthenticated, role, navigate]);

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setResetSent(null);
    setLoadingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast.success('Signed in with Google');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setLocalError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/unauthorized-domain') {
        setLocalError(
          'This domain is not yet authorized in Firebase Console -> Authentication -> Settings -> Authorized domains.'
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
        setLocalError(msg);
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSent(null);
    if (!email.trim() || !password) {
      setLocalError('Please enter both email address and password.');
      return;
    }
    setLoadingEmail(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      toast.success(`Signed in to ${settings.academyName?.trim() || 'Growmore Academy'}`);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setLocalError(
          'Email/Password login is not enabled yet in Firebase Console. Use "Continue with Google" or enable Email/Password under Authentication -> Sign-in method.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setLocalError('Invalid email or password. You can reset your password below or sign in with Google.');
      } else {
        setLocalError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleForgotPassword = async () => {
    setLocalError(null);
    setResetSent(null);
    if (!email.trim()) {
      setLocalError('Enter your email address above first so we can send a password reset link.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetSent(`Password reset link sent to ${email.trim()}. Check your inbox.`);
      toast.success('Password reset email sent');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not send reset email.';
      setLocalError(msg);
    }
  };

  const displayError = localError || authError;
  const academyName = settings.academyName?.trim() || 'Growmore Academy';
  const academyTagline = settings.tagline?.trim() || 'Inspiring Excellence, Shaping Futures';

  return (
    <div className="flex min-h-[100dvh] flex-col lg:flex-row bg-[#F4F7FC]">
      {/* Brand Panel (Slim & compact on mobile, vibrant Royal Indigo -> Sky showcase on desktop) */}
      <div className="relative overflow-hidden flex flex-col justify-between bg-gradient-to-br from-[#312E81] via-[#4F46E5] to-[#0EA5E9] px-4 py-3.5 text-white sm:px-6 sm:py-4 lg:w-[44%] lg:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-white/15 blur-3xl"
        />

        <div className="relative flex items-center gap-2.5 sm:gap-3">
          <AcademyLogoMark
            logoUrl={settings.logoUrl}
            academyName={academyName}
            className="h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12 rounded-xl p-0.5 shadow-md ring-1 ring-white/30"
            imgClassName="rounded-lg"
            fallbackClassName="rounded-lg"
          />
          <div className="min-w-0">
            <div className="truncate font-display text-sm sm:text-base lg:text-lg font-bold tracking-tight text-white">
              {academyName}
            </div>
            <div className="truncate text-[11px] text-[#E0F2FE]">{academyTagline}</div>
          </div>
        </div>

        <div className="relative hidden lg:block my-8 space-y-4">
          <h1 className="font-display text-3xl font-bold leading-tight text-balance">
            Modern, cloud-synced academic &amp; finance management for your institution.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[#E0E7FF]">
            Manage enrolled students, daily attendance, Cash / JazzCash / Easypaisa fee
            receipts, student complaints, and Super Admin &amp; Teacher portals with real-time
            Firebase persistence.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/20 max-w-md text-xs">
            <div className="rounded-xl bg-white/15 p-3 backdrop-blur-xs border border-white/15">
              <div className="font-mono text-sm font-bold text-[#6EE7B7]">Live Sync</div>
              <div className="mt-0.5 text-[#E0F2FE]">Cloud Firestore</div>
            </div>
            <div className="rounded-xl bg-white/15 p-3 backdrop-blur-xs border border-white/15">
              <div className="font-mono text-sm font-bold text-[#FDE68A]">2 Portals</div>
              <div className="mt-0.5 text-[#E0F2FE]">Admin &amp; Teacher</div>
            </div>
            <div className="rounded-xl bg-white/15 p-3 backdrop-blur-xs border border-white/15">
              <div className="font-mono text-sm font-bold text-[#BAE6FD]">Mobile Ready</div>
              <div className="mt-0.5 text-[#E0F2FE]">Installable PWA</div>
            </div>
          </div>
        </div>

        <div className="relative hidden lg:flex items-center gap-2 text-xs text-[#E0F2FE]">
          <ShieldCheck className="h-4 w-4 text-[#6EE7B7] shrink-0" />
          <span>{academyName} Management System · Secured by Firebase Authentication</span>
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex flex-1 items-start sm:items-center justify-center p-3.5 sm:p-6 lg:p-10">
        <div className="w-full max-w-md space-y-3.5 sm:space-y-4 rounded-xl border border-[#E0E7FF] bg-white p-4 sm:p-6 shadow-[0_6px_24px_rgba(79,70,229,0.07)]">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1E1B4B]">
              Sign in to {academyName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Sign in with Google or your Academy Email &amp; Password.
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-[#C7D2FE]/80 bg-gradient-to-r from-[#EEF2FF] to-[#F0F9FF] px-2.5 py-2 text-[11px] text-slate-700">
            <div className="flex items-center gap-1 pt-0.5 shrink-0 text-[#4F46E5]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <GraduationCap className="h-3.5 w-3.5 text-[#0EA5E9]" />
            </div>
            <span>
              Verified accounts open either the <strong className="text-[#1E1B4B]">Super Admin</strong> console or your <strong className="text-[#0369A1]">Teacher Portal</strong>.
            </span>
          </div>

          {displayError && (
            <div className="space-y-2 rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] p-2.5 text-xs text-[#B91C1C]">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="break-words">{displayError}</span>
              </div>
              {auth.currentUser && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!authReady}
                  onClick={() => {
                    setLocalError(null);
                    void enableNetwork(db).finally(() => {
                      window.dispatchEvent(new CustomEvent('growmore:retry-sync'));
                    });
                  }}
                  className="h-7 border-[#DC2626]/30 bg-white text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry Connection
                </Button>
              )}
            </div>
          )}

          {resetSent && (
            <div className="flex items-start gap-2 rounded-lg border border-[#16A34A]/30 bg-[#F0FDF4] p-2.5 text-xs text-[#15803D]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{resetSent}</span>
            </div>
          )}

          {/* Primary Google Sign-In */}
          <Button
            type="button"
            variant="outline"
            disabled={loadingGoogle || loadingEmail}
            onClick={handleGoogleSignIn}
            className="w-full h-10 justify-center gap-2.5 border-slate-300 font-semibold text-slate-800 hover:bg-slate-50"
          >
            {loadingGoogle ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>Continue with Google</span>
          </Button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink-0 text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Or Email &amp; Password
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <form onSubmit={handleEmailSignIn} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="login-email" className="text-xs">Email Address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password" className="text-xs">Password</Label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4F46E5] hover:underline cursor-pointer"
                >
                  <KeyRound className="h-3 w-3" />
                  Forgot password?
                </button>
              </div>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              disabled={loadingEmail || loadingGoogle}
              className="w-full h-10"
            >
              {loadingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Sign in with Email</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
