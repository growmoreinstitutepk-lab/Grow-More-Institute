import * as React from 'react';
import { useErpStore } from '@/store/useErpStore';
import { canAccessModule, type ErpModule } from '@/lib/permissions';
import { EmptyState } from './EmptyState';
import { ShieldAlert } from 'lucide-react';

export function PermissionGate({
  module,
  children,
  fallback,
}: {
  module: ErpModule;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const role = useErpStore((s) => s.session.role);
  const teacherPermissions = useErpStore((s) => s.settings.teacherPermissions);
  const allowed = canAccessModule(role, module, teacherPermissions);

  if (!allowed) {
    return (
      fallback ?? (
        <EmptyState
          icon={ShieldAlert}
          title="Access Restricted by Administrator"
          description="Your current role or Teacher Permissions setting does not allow access to this section."
        />
      )
    );
  }

  return <>{children}</>;
}
