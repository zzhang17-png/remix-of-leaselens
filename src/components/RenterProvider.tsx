import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { criteriaSchema, emptyCriteria, type SearchCriteria } from '@/lib/apartment-search';
import { JOURNEY_KEY } from '@/lib/demo-preferences';
import { clearedOnboardingRecord, clearedStoredPreferences, PREFERENCES_CLEARED_EVENT } from '@/lib/privacy-data';
import { renterDisplayName } from '@/lib/account-avatar';
import { profileDetailsSchema, type ProfileDetails } from '@/lib/profile-details';

interface RenterContext {
  ready: boolean;
  authReady: boolean;
  completed: boolean;
  user: User | null;
  name: string;
  preferences: SearchCriteria;
  finish: (criteria: SearchCriteria) => Promise<void>;
  updateProfile: (details: ProfileDetails) => Promise<boolean>;
  clearPreferences: () => Promise<void>;
  restart: () => void;
  signOut: () => Promise<void>;
  notice: string;
}

const Context = createContext<RenterContext | null>(null);
export function useRenter() {
  const value = useContext(Context);
  if (!value) throw new Error('Renter provider missing');
  return value;
}

export function RenterProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const requestId = useRef(0);
  const [ready, setReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState('Guest renter');
  const [preferences, setPreferences] = useState(emptyCriteria);
  const [notice, setNotice] = useState('');

  const readUser = async () => {
    const currentRequest = ++requestId.current;
    const { data, error } = await supabase.auth.getUser();
    if (currentRequest !== requestId.current) return;
    const nextUser = data.user;
    if (!nextUser) {
      setUser(null);
      setName('Guest renter');
      setAuthReady(true);
      if (error) setNotice('Your account status could not be loaded. You can continue browsing as a guest.');
      return;
    }

    // Never show guest wording for an authenticated user while the saved profile loads.
    setUser(nextUser);
    setName(renterDisplayName(nextUser));
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('display_name, preferences')
      .eq('id', nextUser.id)
      .maybeSingle();
    if (currentRequest !== requestId.current) return;

    setName(renterDisplayName(nextUser, profile?.display_name));
    if (profileError) setNotice('Your saved profile could not be loaded. Account details and browser preferences are still available.');
    if (profile) {
      const parsed = criteriaSchema.safeParse(profile.preferences);
      if (parsed.success && Object.keys(profile.preferences as object).length) {
        setPreferences(parsed.data);
        setCompleted(true);
        try {
          localStorage.setItem(JOURNEY_KEY, JSON.stringify({ completed: true, preferences: parsed.data }));
        } catch {
          setNotice('Browser storage is unavailable.');
        }
      }
    }
    setAuthReady(true);
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(JOURNEY_KEY) || 'null');
      if (saved?.completed) {
        setCompleted(true);
        const parsed = criteriaSchema.safeParse(saved.preferences);
        if (parsed.success) setPreferences(parsed.data);
      }
    } catch {
      setNotice('Browser storage is unavailable. Progress lasts for this visit.');
    }
    setReady(true);
    void readUser();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) return;
      void router.invalidate();
      if (event !== 'SIGNED_OUT') void queryClient.invalidateQueries();
      if (event === 'SIGNED_OUT') {
        requestId.current += 1;
        setUser(null);
        setName('Guest renter');
        setAuthReady(true);
        return;
      }
      if (session?.user) {
        setUser(session.user);
        setName(renterDisplayName(session.user));
      }
      setAuthReady(false);
      setTimeout(() => void readUser(), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const finish = async (criteria: SearchCriteria) => {
    setPreferences(criteria);
    setCompleted(true);
    try {
      localStorage.setItem(JOURNEY_KEY, JSON.stringify({ completed: true, preferences: criteria }));
      window.dispatchEvent(new CustomEvent('lease-preferences', { detail: criteria }));
    } catch {
      setNotice('Browser storage is unavailable. Preferences last for this visit.');
    }
    if (user) {
      const { error } = await supabase.from('profiles').upsert({ id: user.id, display_name: name, preferences: criteria });
      if (error) setNotice('Preferences saved in this browser; account sync could not finish.');
    }
  };

  const updateProfile = async (details: ProfileDetails) => {
    if (!user) {
      setNotice('Sign in before editing your account profile.');
      return false;
    }
    const parsed = profileDetailsSchema.safeParse(details);
    if (!parsed.success) {
      setNotice(parsed.error.issues[0]?.message ?? 'Check your profile details.');
      return false;
    }
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: user.id,
      display_name: parsed.data.name,
      preferences,
    });
    if (profileError) {
      setNotice(`Your profile could not be saved: ${profileError.message}`);
      return false;
    }
    const { data, error } = await supabase.auth.updateUser({
      data: {
        ...user.user_metadata,
        display_name: parsed.data.name,
        avatar_url: parsed.data.photo || null,
        bio: parsed.data.bio,
      },
    });
    if (error) {
      setName(parsed.data.name);
      setNotice(`Your display name was saved, but the photo or bio could not be updated: ${error.message}`);
      return false;
    }
    setUser(data.user);
    setName(parsed.data.name);
    setNotice('');
    return true;
  };

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setNotice(error.message);
      return;
    }
    requestId.current += 1;
    setUser(null);
    setName('Guest renter');
    setAuthReady(true);
    await router.navigate({ to: '/auth', search: { mode: 'login' }, replace: true });
  };

  const clearPreferences = async () => {
    if (user) {
      const { data, error } = await supabase.from('profiles').upsert({ id: user.id, display_name: name, preferences: emptyCriteria }).select('id,preferences').single();
      const parsed = criteriaSchema.safeParse(data?.preferences);
      if (error || data?.id !== user.id || !parsed.success || JSON.stringify(parsed.data) !== JSON.stringify(emptyCriteria)) throw new Error('Account preference removal could not be confirmed. Browser preferences have not been cleared.');
    }
    try {
      const raw = localStorage.getItem('lease-lens-v1');
      if (raw) {
        const stored = JSON.parse(raw);
        if (!stored || typeof stored !== 'object' || Array.isArray(stored)) throw new Error('Invalid saved state');
        localStorage.setItem('lease-lens-v1', JSON.stringify(clearedStoredPreferences(stored)));
      }
      localStorage.removeItem('lease-lens-discover-location-v1');
      localStorage.setItem(JOURNEY_KEY, JSON.stringify(clearedOnboardingRecord()));
    } catch {
      throw new Error('Browser preferences could not be fully cleared. Account changes may already have completed. Please try again.');
    }
    setPreferences(emptyCriteria);
    setCompleted(true);
    window.dispatchEvent(new Event(PREFERENCES_CLEARED_EVENT));
  };

  useEffect(() => {
    const receive = (event: StorageEvent) => {
      if (event.key !== JOURNEY_KEY || !event.newValue) return;
      try {
        const saved = JSON.parse(event.newValue);
        const parsed = criteriaSchema.safeParse(saved.preferences);
        if (parsed.success) {
          setPreferences(parsed.data);
          setCompleted(Boolean(saved.completed));
        }
      } catch {
        // Ignore invalid remote state.
      }
    };
    window.addEventListener('storage', receive);
    return () => window.removeEventListener('storage', receive);
  }, []);

  return (
    <Context.Provider value={{
      ready,
      authReady,
      completed,
      user,
      name,
      preferences,
      finish,
      updateProfile,
      clearPreferences,
      restart: () => { setCompleted(false); void router.navigate({ to: '/' }); },
      signOut,
      notice,
    }}>
      {children}
    </Context.Provider>
  );
}
