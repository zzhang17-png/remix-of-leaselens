import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowRight, BarChart3, Eye, Users, CalendarCheck, Moon, Sparkles, Wallet, Armchair } from 'lucide-react';
import { Select } from '@/components/ui';
import { leasingProperties, leasingProperty } from '@/lib/leasing-insights';
import { ProblemSection } from '@/components/ProblemSection';

export const Route = createFileRoute('/leasing-insights')({
  head: () => ({ meta: [
    { title: 'LeaseLens Insights — Leasing team demo analytics' },
    { name: 'description', content: 'Illustrative renter priorities, unresolved questions and conversion insights for leasing teams. Classroom demonstration only.' },
    { property: 'og:title', content: 'LeaseLens Insights — Leasing team demo analytics' },
    { property: 'og:description', content: 'Understand what renters care about before they walk away. Illustrative data only.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: LeasingInsights,
});

const priorityLabels = ['True Monthly Cost', 'Natural Light', 'Noise Level', 'Furniture Status', 'Parking'];
const journeyLabels = ['Viewed Property', 'Compared / Saved', 'Contacted Leasing', 'Scheduled Tour', 'Application Intent'];
const issues = [
  { title: 'Nighttime Noise', description: 'of interested renters still have this question', icon: Moon },
  { title: 'Unexpected Recurring Fees', description: 'discovered additional costs after inquiry', icon: Wallet },
  { title: 'Furniture Status', description: 'could not confirm whether the unit was furnished', icon: Armchair },
];

function LeasingInsights() {
  const [propertyId, setPropertyId] = useState('juniper');
  const data = leasingProperty(propertyId);
  const kpis = [
    { label: 'Property Views', value: data.views.toLocaleString('en-US'), icon: Eye },
    { label: 'High-Intent Renters', value: data.highIntent.toLocaleString('en-US'), icon: Users },
    { label: 'Tour Intent', value: `${data.tourIntent}%`, icon: CalendarCheck },
    { label: 'Top Unresolved Issue', value: 'Nighttime Noise', icon: Moon },
  ];
  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase text-primary"><BarChart3 className="size-4"/>Leasing team overview</div><h1 className="text-3xl font-semibold">LeaseLens Insights</h1><p className="mt-1 text-sm text-muted-foreground">Understand what renters care about before they walk away.</p></div>
      <div className="w-full sm:w-auto sm:min-w-64"><label htmlFor="insights-property" className="mb-1 block text-xs font-medium text-muted-foreground">Property</label><Select id="insights-property" value={propertyId} onChange={event => setPropertyId(event.target.value)}>{leasingProperties.map(property => <option key={property.id} value={property.id}>{property.name}</option>)}</Select></div>
    </header>
    <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 border-y border-border bg-background py-2 text-xs"><span className="flex items-center gap-2 font-medium text-primary"><span className="size-1.5 rounded-full bg-primary"/>Demo analytics — Illustrative data only</span><span className="text-muted-foreground">Proposed business-side product · No real renter activity</span></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Overview metrics" aria-live="polite">
      {kpis.map(kpi => <article key={kpi.label} className="rounded-lg border border-border bg-card px-4 py-3 shadow-card"><div className="flex items-center justify-between gap-2"><h2 className="text-xs text-muted-foreground">{kpi.label}</h2><kpi.icon className="size-4 shrink-0 text-primary"/></div><p className={`mt-2 font-semibold tnum ${kpi.label === 'Top Unresolved Issue' ? 'text-lg' : 'text-2xl'}`}>{kpi.value}</p></article>)}
    </div>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,.75fr)]">
      <section className="min-w-0" aria-labelledby="priorities-heading"><h2 id="priorities-heading" className="text-base font-semibold">Top Renter Priorities</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Based on aggregated searches, comparisons, questions, and saved preferences.</p><p className="mt-1 text-[11px] text-muted-foreground">Simulated signals, not collected user data.</p><div className="mt-4 space-y-3">{priorityLabels.map((label, index) => <div key={label}><div className="mb-1 flex justify-between gap-3 text-xs"><span>{label}</span><span className="font-semibold tnum">{data.priorities[index]}%</span></div><div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.priorities[index]} className="h-2 overflow-hidden rounded-sm bg-secondary"><div className="h-full rounded-sm bg-primary" style={{ width: `${data.priorities[index]}%` }}/></div></div>)}</div></section>
      <section className="min-w-0 lg:border-x lg:border-border lg:px-5" aria-labelledby="issues-heading"><h2 id="issues-heading" className="text-base font-semibold">Where Renters Get Stuck</h2><div className="mt-3 divide-y divide-border">{issues.map((issue, index) => <div key={issue.title} className="flex items-start gap-3 py-2"><issue.icon className="mt-0.5 size-4 shrink-0 text-concern"/><div><h3 className="text-xs font-semibold">{issue.title}</h3><p className="mt-0.5 text-xs leading-relaxed text-muted-foreground"><strong className="font-semibold text-concern tnum">{data.issues[index]}%</strong> {issue.description}</p></div></div>)}</div><article className="mt-3 rounded-lg border border-primary/20 bg-secondary p-3"><h3 className="flex items-center gap-2 text-xs font-semibold text-primary"><Sparkles className="size-4 shrink-0"/>Recommended Listing Improvement</h3><p className="mt-1 text-xs leading-relaxed">Add verified nighttime noise guidance and complete recurring-fee information to the listing.</p></article></section>
      <section className="min-w-0" aria-labelledby="audience-heading"><h2 id="audience-heading" className="text-base font-semibold">Audience Snapshot</h2><dl className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className="min-w-0 rounded-lg border border-border bg-card p-3"><dt className="text-muted-foreground">Top Renter Segment</dt><dd className="mt-1 font-medium">Young professionals</dd></div><div className="min-w-0 rounded-lg border border-border bg-card p-3"><dt className="text-muted-foreground">Most Common Priorities</dt><dd className="mt-1 leading-relaxed">Budget certainty<br/>Commute<br/>Natural light</dd></div><div className="min-w-0 rounded-lg border border-border bg-card p-3"><dt className="text-muted-foreground">Most Common Concern</dt><dd className="mt-1 font-medium">Hidden monthly costs</dd></div><div className="min-w-0 rounded-lg border border-border bg-card p-3"><dt className="text-muted-foreground">Preferred Next Action</dt><dd className="mt-1 font-medium">Weekend tour</dd></div></dl></section>
    </div>
    <section className="border-y border-border py-4" aria-labelledby="journey-heading"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 id="journey-heading" className="text-base font-semibold">Renter Journey</h2><span className="text-[11px] text-muted-foreground">Illustrative journey counts</span></div><ol className="grid gap-3 sm:grid-cols-5">{journeyLabels.map((label, index) => <li key={label} className="relative min-w-0 sm:pr-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tnum">{data.journey[index]?.toLocaleString('en-US')}</p><div className="mt-2 h-1 bg-secondary"><div className="h-full bg-primary" style={{ width: `${(data.journey[index] ?? 0) / data.views * 100}%` }}/></div>{index < 4 && <ArrowRight aria-hidden="true" className="absolute right-0 top-5 hidden size-3 text-muted-foreground sm:block"/>}</li>)}</ol></section>
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-sm font-semibold">LeaseLens Pro for Leasing Teams</h2><p className="mt-1 max-w-2xl text-xs text-muted-foreground">Proposed subscription for aggregated renter insights, listing optimization, and conversion analytics.</p><p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">Initial hypothesis: leasing teams may pay for aggregated renter insights and conversion analytics.</p></div><span className="rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">Business model to validate</span></div>
    <footer className="border-t border-border pt-3"><p className="text-xs font-medium text-primary">LeaseLens turns renter behavior into actionable leasing insights.</p><p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">Renter actions <ArrowRight className="size-3"/> Aggregated insights <ArrowRight className="size-3"/> Better listing decisions <ArrowRight className="size-3"/> Better leasing outcomes</p></footer>
    <section id="why-leaselens" aria-labelledby="why-leaselens-heading" className="scroll-mt-32 border-t border-border pt-6"><h2 id="why-leaselens-heading" className="mb-5 text-2xl font-semibold">Why LeaseLens?</h2><ProblemSection/></section>
  </div>;
}