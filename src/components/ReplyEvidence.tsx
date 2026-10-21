import { useDemoTools } from './DemoToolsProvider';
import { Pill } from './ui';
export function ReplyEvidence({unitId}:{unitId:string}) {
 const {state}=useDemoTools(); const evidence=state.evidence.find(e=>e.unitId===unitId);
 if(!evidence)return null;
 return <section aria-label="Mock reply verification" className="border-y border-border py-4"><div className="flex flex-wrap items-center gap-3"><h2 className="font-semibold">Reply verification</h2><Pill tone="sun">Demo evidence only</Pill></div><p className="mt-2 text-xs text-muted-foreground">Mock communication, not independently verified facts. Listing and True Cost unchanged.</p><div className="mt-4 grid gap-4 md:grid-cols-2">{[{title:'Confirmed in mock reply',items:[...evidence.confirmed,...evidence.newInformation]},{title:'Still Unverified',items:evidence.unresolved},{title:'Possible Conflict',items:evidence.conflicts}].map(g=><div key={g.title}><h3 className="text-sm font-semibold">{g.title}</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{g.items.map(x=><li key={x}>{x}</li>)}</ul></div>)}</div></section>;
}