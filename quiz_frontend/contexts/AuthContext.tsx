'use client';

import { createContext, useContext, ReactNode } from 'react';
import type { RegisterRequest, UpdateProfileRequest, User } from '@/lib/api/auth';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  updateProfile: (data: UpdateProfileRequest) => Promise<User>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Single-tenant mode: no login, no guest JWT, no stored user session.
 * Auth APIs are stubbed so existing screens keep compiling.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const value: AuthContextType = {
    user: null,
    token: null,
    isLoading: false,
    isAdmin: false,
    isAuthenticated: true,
    login: async () => {
      /* no-op */
    },
    register: async () => {
      /* no-op */
    },
    updateProfile: async () => {
      throw new Error('Profiles are disabled in single-tenant mode');
    },
    logout: () => {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
