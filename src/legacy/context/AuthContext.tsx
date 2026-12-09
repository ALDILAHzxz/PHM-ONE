'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, RoleType } from '@/legacy/types';
import { useRouter } from 'next/navigation';

interface AuthContextType {
  user: User | null;
  activeRole: RoleType | null;
  isAuthenticated: boolean;
  login: (nik: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  switchRole: (role: RoleType) => void;
  hasPermission: (requiredRole: RoleType | RoleType[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const ROLE_DEFAULT_ROUTES: Record<RoleType, string> = {
  operator: '/operator/tugas',
  supervisor: '/supervisor/pemeriksaan',
  admin_order: '/pesanan',
  ppic: '/perencanaan',
  warehouse: '/pengiriman',
  driver: '/driver/pengiriman',
  management: '/dashboard',
  sysadmin: '/sistem/pengguna',
};

/** `sesi` diisi dari sesi server PHM-ONE oleh src/app/(legacy)/layout.tsx. */
export const AuthProvider: React.FC<{ children: React.ReactNode; sesi?: User }> = ({ children, sesi }) => {
  const [user, setUser] = useState<User | null>(sesi ?? null);
  const [activeRole, setActiveRole] = useState<RoleType | null>(sesi?.roles[0] ?? null);
  const [isLoaded, setIsLoaded] = useState(Boolean(sesi));
  const router = useRouter();

  // Load from localStorage on client mount
  useEffect(() => {
    if (sesi) return;
    try {
      const storedUser = localStorage.getItem('phm_user');
      const storedRole = localStorage.getItem('phm_active_role');
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        setUser(parsed);
        setActiveRole((storedRole as RoleType) || parsed.roles[0]);
      }
    } catch (e) {
      console.error('Failed to load auth state', e);
    } finally {
      setIsLoaded(true);
    }
  }, [sesi]);

  // Jalur masuk lama (termasuk kata sandi universal) dimatikan: satu-satunya pintu
  // masuk adalah /masuk dengan sesi server (AUTH-01, AGENTS.md §6.3).
  const login = async (nik: string, password: string): Promise<{ success: boolean; message?: string }> => {
    void nik;
    void password;
    return { success: false, message: 'Masuk lewat halaman /masuk PHM-ONE.' };
  };

  const logout = () => {
    setUser(null);
    setActiveRole(null);
    try {
      localStorage.removeItem('phm_user');
      localStorage.removeItem('phm_active_role');
    } catch (e) {
      // ignore
    }
    router.push('/masuk');
  };

  const switchRole = (newRole: RoleType) => {
    if (user && user.roles.includes(newRole)) {
      setActiveRole(newRole);
      localStorage.setItem('phm_active_role', newRole);
      const targetRoute = ROLE_DEFAULT_ROUTES[newRole] || '/dashboard';
      router.push(targetRoute);
    }
  };

  const hasPermission = (requiredRole: RoleType | RoleType[]): boolean => {
    if (!user || !activeRole) return false;
    if (user.roles.includes('sysadmin') || activeRole === 'sysadmin') return true;

    if (Array.isArray(requiredRole)) {
      return requiredRole.includes(activeRole) || requiredRole.some((r) => user.roles.includes(r));
    }
    return activeRole === requiredRole || user.roles.includes(requiredRole);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activeRole,
        isAuthenticated: !!user,
        login,
        logout,
        switchRole,
        hasPermission,
      }}
    >
      {isLoaded ? (
        children
      ) : (
        <div className="flex min-h-screen items-center justify-center bg-latar text-redup">
          Memuat sistem PHM One…
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
