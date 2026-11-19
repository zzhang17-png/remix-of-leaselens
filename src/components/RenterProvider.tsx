import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { criteriaSchema, emptyCriteria, type SearchCriteria } from '@/lib/apartment-search';
import { JOURNEY_KEY } from '@/lib/demo-preferences';
import { clearedOnboardingRecord, clearedStoredPreferences, PREFERENCES_CLEARED_EVENT } from '@/lib/privacy-data';
interface RenterContext {ready: boolean; completed: boolean; user: User | null; name: string; preferences: SearchCriteria; finish: (criteria: SearchCriteria) => Promise<void>; clearPreferences: () => Promise<void>; restart: () => void; signOut: () => Promise<void>; notice: string;}
const Context = createContext<RenterContext | null>(null);
export function useRenter() {const value = useContext(Context); if (!value) throw new Error('Renter provider missing'); return value;}
export function RenterProvider({children}: {children: ReactNode}) {
 const queryClient = useQueryClient(); const router = useRouter();
 const [ready,setReady]=useState(false), [completed,setCompleted]=useState(false), [user,setUser]=useState<User|null>(null), [name,setName]=useState('Guest renter'), [preferences,setPreferences]=useState(emptyCriteria), [notice,setNotice]=useState('');
 const readUser = async () => { const {data}=await supabase.auth.getUser(); setUser(data.user); if(data.user) { const {data:profile,error}=await supabase.from('profiles').select('display_name, preferences').eq('id',data.user.id).maybeSingle(); if(error) setNotice('Your profile could not be loaded. Browser preferences are still available.'); if(profile){setName(profile.display_name || 'Lease Lens renter'); const parsed=criteriaSchema.safeParse(profile.preferences); if(parsed.success && Object.keys(profile.preferences as object).length){setPreferences(parsed.data);setCompleted(true);try{localStorage.setItem(JOURNEY_KEY,JSON.stringify({completed:true,preferences:parsed.data}));}catch{setNotice('Browser storage is unavailable.');}}}} else setName('Guest renter'); };
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(JOURNEY_KEY)||'null');if(saved?.completed){setCompleted(true);const parsed=criteriaSchema.safeParse(saved.preferences);if(parsed.success)setPreferences(parsed.data);}}catch{setNotice('Browser storage is unavailable. Progress lasts for this visit.');}setReady(true); void readUser();const {data}=supabase.auth.onAuthStateChange(event=>{if(!['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))return;void router.invalidate();if(event!=='SIGNED_OUT')void queryClient.invalidateQueries();setTimeout(()=>void readUser(),0);});return()=>data.subscription.unsubscribe();},[]);
 const finish=async(criteria:SearchCriteria)=>{setPreferences(criteria);setCompleted(true);try{localStorage.setItem(JOURNEY_KEY,JSON.stringify({completed:true,preferences:criteria}));window.dispatchEvent(new CustomEvent('lease-preferences',{detail:criteria}));}catch{setNotice('Browser storage is unavailable. Preferences last for this visit.');}if(user){const {error}=await supabase.from('profiles').upsert({id:user.id,display_name:name,preferences:criteria});if(error)setNotice('Preferences saved in this browser; account sync could not finish.');}};
 const signOut=async()=>{await queryClient.cancelQueries();queryClient.clear();const {error}=await supabase.auth.signOut();if(error){setNotice(error.message);return;}setUser(null);setName('Guest renter'); await router.navigate({to:'/auth',search:{mode:'login'},replace:true});};
 const clearPreferences=async()=>{
   if(user){
     const {data,error}=await supabase.from('profiles').upsert({id:user.id,display_name:name,preferences:emptyCriteria}).select('id,preferences').single();
     const parsed=criteriaSchema.safeParse(data?.preferences);
     if(error || data?.id!==user.id || !parsed.success || JSON.stringify(parsed.data)!==JSON.stringify(emptyCriteria)) throw new Error('Account preference removal could not be confirmed. Browser preferences have not been cleared.');
   }
   try{
     const raw=localStorage.getItem('lease-lens-v1');
     if(raw){const stored=JSON.parse(raw);if(!stored || typeof stored!=='object' || Array.isArray(stored))throw new Error('Invalid saved state');localStorage.setItem('lease-lens-v1',JSON.stringify(clearedStoredPreferences(stored)));}
     localStorage.removeItem('lease-lens-discover-location-v1');
     localStorage.setItem(JOURNEY_KEY,JSON.stringify(clearedOnboardingRecord()));
   }catch{throw new Error('Browser preferences could not be fully cleared. Account changes may already have completed. Please try again.');}
   setPreferences(emptyCriteria);setCompleted(true);window.dispatchEvent(new Event(PREFERENCES_CLEARED_EVENT));
 };
 useEffect(()=>{const receive=(e:StorageEvent)=>{if(e.key!==JOURNEY_KEY || !e.newValue)return;try{const saved=JSON.parse(e.newValue);const parsed=criteriaSchema.safeParse(saved.preferences);if(parsed.success){setPreferences(parsed.data);setCompleted(Boolean(saved.completed));}}catch{/* Ignore invalid remote state. */}};window.addEventListener('storage',receive);return()=>window.removeEventListener('storage',receive);},[]);
 return <Context.Provider value={{ready,completed,user,name,preferences,finish,clearPreferences,restart:()=>{setCompleted(false);void router.navigate({to:'/'});},signOut,notice}}>{children}</Context.Provider>;
}
