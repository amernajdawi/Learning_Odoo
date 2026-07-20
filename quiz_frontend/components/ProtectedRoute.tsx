'use client';

import { ReactNode } from 'react';

/** Single-tenant: no auth gate — always render children. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
