import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { ROLE_DEFINITIONS } from '@/lib/permissions';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  const isAuthenticated = useErpStore((s) => s.isAuthenticated);
  const role = useErpStore((s) => s.session.role);
  const homePath = isAuthenticated
    ? ROLE_DEFINITIONS[role]?.defaultRoute ?? '/dashboard'
    : '/login';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F3F6FC] p-6 text-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#5B55F4]">
          <Compass className="h-7 w-7" />
        </div>
        <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#5B55F4]">
          Error 404
        </div>
        <h1 className="font-display text-2xl font-bold text-[#25205B]">Page Not Found</h1>
        <p className="text-sm text-[#64748B]">
          The academy page or route you requested does not exist or has been moved.
        </p>
        <Button asChild variant="primary" className="w-full">
          <Link to={homePath}>
            <ArrowLeft className="h-4 w-4" />
            {isAuthenticated ? 'Back to Academy Portal' : 'Go to Sign In'}
          </Link>
        </Button>
      </div>
    </div>
  );
}
