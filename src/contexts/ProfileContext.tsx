import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import type { Profile } from '../lib/database.types';

export type Plan = 'free' | 'starter' | 'pro';

export const PLAN_FEATURES: Record<Plan, { label: string; einvoice: boolean; bilan: boolean; maxClients: number }> = {
  free:    { label: 'Gratuit',  einvoice: false, bilan: false, maxClients: 5 },
  starter: { label: 'Starter',  einvoice: false, bilan: true,  maxClients: 50 },
  pro:     { label: 'Pro',      einvoice: true,  bilan: true,  maxClients: Infinity },
};

interface ProfileContextValue {
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  plan: Plan;
  features: typeof PLAN_FEATURES[Plan];
  refresh: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    setProfile(data ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { setProfile(null); setLoading(false); return; }
    setLoading(true);
    load(user.id);
  }, [authLoading, user, load]);

  const plan: Plan = (profile?.plan as Plan) ?? 'free';
  const isAdmin = profile?.role === 'admin';
  const features = PLAN_FEATURES[plan];

  return (
    <ProfileContext.Provider value={{ profile, loading, isAdmin, plan, features, refresh: () => user ? load(user.id) : Promise.resolve() }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside ProfileProvider');
  return ctx;
}
