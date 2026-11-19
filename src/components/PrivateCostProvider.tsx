import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { emptyNotebook, type CostNotebook } from '@/lib/private-cost';
import { readCostNotebooks, saveCostNotebook } from '@/lib/private-cost.functions';
import { useRenter } from './RenterProvider';

type Value = { notebooks: Record<string, CostNotebook>; ready: boolean; busy: boolean; error: string; update: (unitId: string, change: (n: CostNotebook) => CostNotebook) => Promise<boolean>; refresh: () => Promise<void> };
const Context = createContext<Value | null>(null);
export function usePrivateCosts() { const value = useContext(Context); if (!value) throw new Error('Private cost provider missing'); return value; }
export function PrivateCostProvider({ children }: { children: ReactNode }) {
  const renter = useRenter(); const owner = renter.user?.id;
  const read = useServerFn(readCostNotebooks); const save = useServerFn(saveCostNotebook);
  const [snapshot, setSnapshot] = useState<{ owner?: string; notebooks: Record<string, CostNotebook> }>({ notebooks: {} });
  const [readyOwner, setReadyOwner] = useState<string>(); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const ownerRef = useRef(owner); ownerRef.current = owner;
  const dataRef = useRef(snapshot); dataRef.current = snapshot;
  const saving = useRef(false);
  const refresh = async () => {
    if (!owner) return;
    try { const rows = await read(); if (ownerRef.current !== owner) return; setSnapshot({ owner, notebooks: Object.fromEntries(rows.map(row => [row.unitId, row.notebook])) }); setReadyOwner(owner); setError(''); }
    catch { if (ownerRef.current === owner) setError('Could not load private cost questions. Retry before editing.'); }
  };
  useEffect(() => { setSnapshot({ notebooks: {} }); setReadyOwner(undefined); setError(''); if (owner) void refresh(); }, [owner]);
  useEffect(() => { const focus = () => { if (!saving.current) void refresh(); }; window.addEventListener('focus', focus); return () => window.removeEventListener('focus', focus); }, [owner]);
  const update: Value['update'] = async (unitId, change) => {
    if (!owner || readyOwner !== owner || saving.current) return false;
    saving.current = true; setBusy(true); setError('');
    const notebook = change(dataRef.current.owner === owner ? dataRef.current.notebooks[unitId] ?? emptyNotebook : emptyNotebook);
    try { const saved = await save({ data: { unitId, notebook } }); if (ownerRef.current !== owner) return false; setSnapshot(current => ({ owner, notebooks: { ...(current.owner === owner ? current.notebooks : {}), [unitId]: saved } })); return true; }
    catch { if (ownerRef.current === owner) setError('Could not save your private answer. Please retry.'); return false; }
    finally { saving.current = false; setBusy(false); }
  };
  return <Context.Provider value={{ notebooks: snapshot.owner === owner && owner ? snapshot.notebooks : {}, ready: renter.authReady && (!owner || readyOwner === owner), busy, error, update, refresh }}>{children}</Context.Provider>;
}