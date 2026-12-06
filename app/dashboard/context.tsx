'use client';
import { createContext, useContext } from 'react';
import type { Business } from '@/lib/types';

export type Ctx = { business: Business; reload: () => Promise<void>; email: string };
export const BusinessContext = createContext<Ctx | null>(null);
export function useBusiness(): Ctx {
  const c = useContext(BusinessContext);
  if (!c) throw new Error('useBusiness must be used inside the dashboard');
  return c;
}
