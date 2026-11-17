import { describe, expect, it } from 'vitest';
import { answerApartmentQuestion } from './apartment-answers';
import { units } from './data';
import { emptyCriteria } from './apartment-search';
import { conversationalTurn, emptyConversation } from './conversation-engine';

const answer = (text: string, ids: string[] = ['olive-306']) => answerApartmentQuestion(text, units, ids);
describe('grounded apartment questions', () => {
  it('calculates the required combined monthly-cost and sunlight demo from unchanged records', () => {
    const result = answer('For Olive Yard 306, what would I actually pay each month, and how much sunlight does it get?', []);
    expect(result?.unitIds).toEqual(['olive-306']);
    expect(result?.text).toContain('$2,415 before concessions');
    expect(result?.text).toContain('$215');
    expect(result?.text).toContain('$2,200 credit in month 1; $2,200 credit in month 2');
    expect(result?.text).toContain('south-facing');
    expect(result?.text).toContain('Limited direct natural sunlight');
  });
  it('retrieves pros, cons and missing pet policy for the required summary', () => {
    const result = answer('Summarize the pros, cons, and missing information for Olive Yard 306.');
    expect(result?.unitIds).toEqual(['olive-306']);
    expect(result?.text).toContain('High ceilings');
    expect(result?.text).toContain('Original brick');
    expect(result?.text).toContain('Deep closet');
    expect(result?.text).toContain('680 sq ft 1-bedroom');
    expect(result?.text).toContain('Pet policy and applicable pet fees are unknown');
    expect(result?.text).toContain('temporary');
  });
  it('retains both properties for a pronoun comparison then sunlight follow-up', () => {
    const comparison = answer('Compare it with Juniper House.', ['olive-306']);
    expect(comparison?.unitIds).toEqual(['olive-306', 'juniper-512']);
    expect(comparison?.text).toContain('$2,415');
    expect(comparison?.text).toContain('$2,660');
    const next = answer('Which one gets better sunlight?', comparison?.unitIds);
    expect(next?.unitIds).toEqual(['olive-306', 'juniper-512']);
    expect(next?.text).toContain('Bright morning light');
    expect(next?.text).toContain('substantial main-window obstruction');
    expect(next?.text).toContain('Juniper House has the better listed direct-light outlook');
  });
  it('handles contextual drawbacks and leasing questions without changing search', () => {
    expect(answer('What are the biggest drawbacks?')?.text).toContain('Limited direct sunlight');
    expect(answer('Is that Olive Yard apartment worth it?')?.text).toContain('Potentially suitable');
    expect(answer('What should I ask the leasing office?')?.text).toContain('Pet policy');
    expect(answer('Summarize this apartment in three sentences.')?.unitIds).toEqual(['olive-306']);
  });
  it('retrieves the lowest estimated total from all listings, not only the discussed home', () => {
    const result = answer('Which apartment has the lowest actual monthly cost?');
    const ordered = [...units].sort((a, b) => a.cost.rent! + a.cost.requiredFees! + a.cost.utilities! + a.cost.insurance! - b.cost.rent! - b.cost.requiredFees! - b.cost.utilities! - b.cost.insurance!);
    expect(result?.unitIds[0]).toBe(ordered[0]?.id);
    expect(result?.unitIds[0]).not.toBe('olive-306');
  });
  it('generates answers dynamically when source costs and features change', () => {
    const changed = units.map(unit => unit.id === 'olive-306' ? { ...unit, features: ['Test feature'], cost: { ...unit.cost, rent: 3000 } } : unit);
    const result = answerApartmentQuestion('For Olive Yard 306, what would I actually pay each month?', changed);
    expect(result?.text).toContain('$3,215 before concessions');
    expect(answerApartmentQuestion('Summarize Olive Yard 306', changed)?.text).toContain('Test feature');
  });
  it('answers Olive Yard sunlight from obstruction and resident evidence, not a match summary', () => {
    const result = answer('Is the sunlight in Olive Yard good?');
    expect(result?.unitIds).toEqual(['olive-306']);
    expect(result?.topics).toEqual(['sunlight']);
    expect(result?.text).toContain('South-facing but blocked by the building opposite');
    expect(result?.text).toContain('2026-05-05');
    expect(answer('I want to ask if the sunlight in Olive Yard is good')?.unitIds).toEqual(['olive-306']);
  });
  it('retains the referenced apartment across a parking follow-up', () => {
    const first = answer('Is the sunlight in Olive Yard good?', []);
    const next = answer('What about parking?', first?.unitIds);
    expect(next?.unitIds).toEqual(['olive-306']);
    expect(next?.text).toContain('$160/month');
    expect(next?.text).toContain('current availability and waitlist length are unknown');
  });
  it('does not confirm unknown pet policy or pet charges', () => {
    const result = answer('Can I bring my dog to Olive Yard?');
    expect(result?.text).toContain('pet policy is unknown');
    expect(result?.text).toContain('also unknown');
  });
  it('answers costs using shared arithmetic and separate deposits', () => {
    const result = answer('What is the rent and deposit at Olive Yard?');
    expect(result?.text).toContain('$2,200/month');
    expect(result?.text).toContain('$2,415');
    expect(result?.text).toContain('$500 refundable');
    expect(result?.text).toContain('$400 nonrefundable');
  });
  it('applies local edited assumptions without mutating them', () => {
    const assumptions = { 'olive-306': { parkingOn: true, petOn: true, overrides: {} } };
    const before = structuredClone(assumptions);
    const result = answerApartmentQuestion('What is the total cost of Olive Yard?', units, [], assumptions);
    expect(result?.text).toContain('$2,575');
    expect(result?.text).toContain('Pet rent unknown');
    expect(assumptions).toEqual(before);
  });
  it('uses actual lease credits without presenting them as permanent rent', () => {
    const result = answer('What are the concessions at Olive Yard?');
    expect(result?.text).toContain('$4,400');
    expect(result?.text).toContain('$2,048.33');
    expect(result?.text).toContain('regular monthly payments return after credits end');
  });
  it('answers amenities without claiming unlisted extras exist', () => {
    const result = answer('Does Olive Yard have a gym and laundry?');
    expect(result?.text).toContain('Laundry room');
    expect(result?.text).toContain('gym is not listed');
  });
  it('answers space from the exact unit record', () => {
    const result = answer('How big is Olive Yard and what floor is it on?');
    expect(result?.text).toContain('680 sq ft, floor 3');
  });
  it('answers reported noise rather than declaring quietness', () => {
    const result = answer('Is Solana Court quiet at night?');
    expect(result?.unitIds).toEqual(['solana-804']);
    expect(result?.text).toContain('Fri–Sat nights');
    expect(result?.text).toContain('2026-06-04');
  });
  it('answers management and maintenance with dated unverified reports', () => {
    const result = answer('Who manages Olive Yard and is the elevator working?');
    expect(result?.text).toContain('Yardline Property Group');
    expect(result?.text).toContain('Elevator out of service since Aug 20 (reported)');
    expect(result?.text).toContain('do not confirm current repair status');
  });
  it('does not infer safety from entry hardware', () => {
    expect(answer('Is Olive Yard safe?')?.text).toContain('not a safety rating');
  });
  it('does not turn nearby transit into USC routing', () => {
    const result = answer('How long is the commute from Olive Yard to USC?');
    expect(result?.text).toContain('Ninth St. Station, 0.7 mi');
    expect(result?.text).toContain('travel times and USC proximity are unavailable');
    expect(result?.text).not.toContain('30-minute');
  });
  it('does not claim live availability from a yearless demo date', () => {
    expect(answer('Is Olive Yard available now?')?.text).toContain('availability year is unspecified');
  });
  it('answers resident reviews with their provenance', () => {
    expect(answer('What do residents say about Olive Yard?')?.text).toContain('2026-08-21 (Resident-reported)');
  });
  it('acknowledges missing facts instead of generic recommendations', () => {
    expect(answer('Does Olive Yard have air conditioning?')?.text).toContain('not provided');
  });
  it('clarifies absent apartment context rather than guessing', () => {
    expect(answer('Is it quiet?', [])?.unitIds).toEqual([]);
    expect(answer('What is the rent at Sunset Palace?')?.unitIds).toEqual([]);
  });
  it('supports ordinal and multiple named targets', () => {
    expect(answer('Is the second apartment quiet?', ['olive-306', 'juniper-512'])?.unitIds).toEqual(['juniper-512']);
    expect(answer('Compare the sunlight at Olive Yard and Juniper House')?.unitIds.sort()).toEqual(['juniper-512', 'olive-306']);
  });
  it('lets search refinements and preset answers continue through the existing parser', () => {
    for (const text of ['Find a bright apartment with parking', 'I need quiet living', 'Show me cheaper apartments.', 'Natural sunlight', 'Building amenities', 'All-inclusive', 'Save Olive Yard', 'Compare the first two apartments.', 'What if I increase my budget to $2,500?', 'Can you show me cheaper apartments?']) expect(answer(text)).toBeNull();
    const text = 'I need a one bedroom in Downtown LA under $2,500 including utilities with parking';
    expect(answer(text)).toBeNull();
    expect(conversationalTurn(text, emptyCriteria, emptyConversation, emptyCriteria).criteria.budget).toBe(2500);
  });
});