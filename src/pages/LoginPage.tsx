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
  ShieldCheck,
} from 'lucide-react';
import { ASSETS } from '@/data/defaults';
import { auth, googleProvider } from '@/lib/firebase';
import { ROLE_DEFINITIONS } from '@/lib/permissions';
import { useErpStore } from '@/store/useErpStore';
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

  const [portalMode, setPortalMode] = React.useState<'academy_owner' | 'teacher'>('academy_owner');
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
      toast.success('Signed in to Al Miftah Academy');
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

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-[#F3F6FC]">
      {/* Left Deep Navy-Purple Brand Panel */}
      <div className="flex flex-col justify-between bg-gradient-to-br from-[#25205B] via-[#312A75] to-[#5B55F4] p-7 text-white lg:w-[45%] lg:p-12">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-white p-1 shadow-md">
            <img
              src={settings.logoUrl || ASSETS.emblem}
              alt={settings.academyName}
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-xl object-cover"
            />
          </div>
          <div>
            <div className="font-display text-xl font-bold tracking-tight">
              {settings.academyName}
            </div>
            <div className="text-xs text-[#BAE6FD]">{settings.tagline}</div>
          </div>
        </div>

        <div className="my-8 space-y-5 lg:my-10">
          <h1 className="font-display text-2xl font-bold leading-tight text-balance sm:text-3xl lg:text-4xl">
            Simple, modern, and cloud-synced academy management for daily operations.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[#E0E7FF]">
            Manage real students, tap-friendly daily attendance, Cash / JazzCash / Easypaisa fee
            receipts, student complaints, and Super Admin &amp; Teacher portals with Firebase Cloud
            Firestore.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/15 max-w-md text-xs">
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <div className="font-mono text-sm font-bold text-[#67E8F9]">Cloud</div>
              <div className="text-[#E0E7FF]">Firestore Sync</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <div className="font-mono text-sm font-bold text-white">2 Roles</div>
              <div className="text-[#E0E7FF]">Admin &amp; Teacher</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <div className="font-mono text-sm font-bold text-[#6EE7B7]">PWA</div>
              <div className="text-[#E0E7FF]">Installable App</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#E0E7FF]">
          <ShieldCheck className="h-4 w-4 text-[#67E8F9] shrink-0" />
          <span>Al Miftah Academy Management System · Secured by Firebase Authentication</span>
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex flex-1 items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-lg space-y-6 rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-[0_4px_20px_rgba(37,32,91,0.05)]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#25205B]">
              Sign in to Academy Portal
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Sign in with Google or your Academy Email &amp; Password. Access is assigned by role.
            </p>
          </div>

          {/* Portal Guidance Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F3F6FC] p-1">
            <button
              type="button"
              onClick={() => setPortalMode('academy_owner')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                portalMode === 'academy_owner'
                  ? 'bg-[#25205B] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#17233B]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Super Admin</span>
            </button>
            <button
              type="button"
              onClick={() => setPortalMode('teacher')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                portalMode === 'teacher'
                  ? 'bg-[#5B55F4] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#17233B]'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              <span>Teacher</span>
            </button>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#4755F9]">
            {portalMode === 'academy_owner' ? (
              <span className="text-[#475569]">
                Super Admin accounts have full control over students, fees, teachers, and academy settings.
              </span>
            ) : (
              <span className="text-[#475569]">
                Teachers sign in with the email address registered by the Super Admin under{' '}
                <strong className="text-[#25205B]">Teachers</strong>.
              </span>
            )}
          </div>

          {displayError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-3.5 text-xs text-[#B91C1C]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          {resetSent && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] p-3.5 text-xs text-[#15803D]">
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
            className="w-full h-11 justify-center gap-3 border-[#CBD5E1] font-semibold text-[#17233B] hover:bg-[#F8FAFC]"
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

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E2E8F0]" />
            <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
              Or Email &amp; Password
            </span>
            <div className="flex-grow border-t border-[#E2E8F0]" />
          </div>

          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email Address</Label>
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
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#5B55F4] hover:underline cursor-pointer"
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
              className="w-full h-11"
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
