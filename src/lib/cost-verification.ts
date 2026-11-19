import { computeCost, defaultAssumptions } from './cost';
import type { CostAssumptions, CostProfile } from './types';
import type { MockState } from './mock-tools';

const questions: Record<string, string> = {
  'Base rent': 'What is the monthly base rent for this unit?',
  'Required monthly fees': 'Which required monthly fees apply, and how much are they?',
  Utilities: 'Which utilities are included, and how much should I budget for the others?',
  Insurance: 'Is renters insurance required, and how much does it cost?',
  'Parking rent': 'How much does parking cost each month?',
  'Pet rent': 'How much is monthly pet rent?',
  'Lease term': 'What lease term applies to this unit?',
  'Refundable deposit': 'How much is the security deposit, and is it refundable?',
  'Non-refundable deposit': 'Are there any non-refundable upfront charges, and how much are they?',
};

export function costPresentation(profile: CostProfile, a: CostAssumptions = defaultAssumptions) {
  const cost = computeCost(profile, a);
  const monthly = [
    { label: 'Base rent', value: a.overrides.rent ?? profile.rent },
    { label: 'Required monthly fees', value: a.overrides.requiredFees ?? profile.requiredFees },
    { label: 'Utilities', value: a.overrides.utilities ?? profile.utilities },
    { label: 'Insurance', value: a.overrides.insurance ?? profile.insurance },
    ...(a.parkingOn ? [{ label: 'Parking rent', value: a.overrides.parking ?? (profile.parking === 'unknown' ? null : profile.parking) }] : []),
    ...(a.petOn ? [{ label: 'Pet rent', value: a.overrides.petRent ?? (profile.petRent === 'unknown' ? null : profile.petRent) }] : []),
  ];
  const upfront = [
    { label: 'Refundable deposit', value: profile.deposit.refundable },
    { label: 'Non-refundable deposit', value: profile.deposit.nonrefundable },
  ];
  const monthlyIncomplete = monthly.some(row => row.value === null);
  const monthlyLabel = monthly.filter(row => row.value !== null).every(row => row.label === 'Base rent') ? 'Base rent' : 'Known monthly costs';
  return { cost, monthly, upfront, monthlyIncomplete, monthlyLabel,
    moveInIncomplete: monthlyIncomplete || upfront.some(row => row.value === null),
    moveInKnown: (cost.timeline[0]?.payment ?? cost.monthlyTotal) + cost.moveInTotal,
    varies: new Set(cost.timeline.map(row => row.payment)).size > 1,
    questions: cost.unknowns.map(label => ({ label, text: questions[label] ?? `How much is ${label.toLowerCase()}?` })),
  };
}

export function addCostQuestions(state: MockState, unitId: string, requested: { text: string }[]): MockState {
  const existing = new Set(state.items.filter(item => item.unitId === unitId).map(item => item.text.trim().toLowerCase()));
  const items = [...state.items];
  for (const { text } of requested) {
    const key = text.trim().toLowerCase();
    if (existing.has(key)) continue;
    existing.add(key);
    items.push({ id: crypto.randomUUID(), unitId, text, status: 'Unanswered', notes: '' });
  }
  return items.length === state.items.length ? state : { ...state, items };
}

export function openVerificationQuestions(state: MockState, unitId: string) {
  return state.items.filter(item => item.unitId === unitId && item.status !== 'Answered');
}