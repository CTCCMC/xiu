import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@xiu/core';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { initPurchases } from './purchases';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  isPro: boolean;
  streak: number;
  loading: boolean;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthState>({ session: null, profile: null, isPro: false, streak: 0, loading: true, refresh: async () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isPro, setPro] = useState(false);
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setProfile(null); setPro(false); setStreak(0); setLoading(false); return; }
    const sb = supabase();
    const uid = s.user.id;
    const [{ data: p }, { data: pro }, { data: st }] = await Promise.all([
      sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
      sb.rpc('is_pro', { uid }),
      sb.rpc('current_streak', { uid }),
    ]);
    setProfile(p as Profile | null);
    setPro(Boolean(pro));
    setStreak(Number(st ?? 0));
    setLoading(false);
    initPurchases(uid);
  }, []);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => load(s));
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(async () => {
    const { data } = await supabase().auth.getSession();
    await load(data.session);
  }, [load]);

  return <Ctx.Provider value={{ session, profile, isPro, streak, loading, refresh }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
