import { describe, expect, it } from 'vitest';
import { units } from './data';
import { canCompareSelected, savedCompareUnits } from './saved-compare';
import { toggleCompareId } from './compare-selection';

describe('Saved to Compare', () => {
  it('requires at least two distinct selections', () => {
    expect(canCompareSelected([])).toBe(false);
    expect(canCompareSelected(['a'])).toBe(false);
    expect(canCompareSelected(['a', 'a'])).toBe(false);
    expect(canCompareSelected(['a', 'b'])).toBe(true);
  });
  it('includes saved homes only and ignores unavailable IDs', () => {
    const unit = units[0];
    if (!unit) throw new Error('Test inventory is empty');
    expect(savedCompareUnits(units, [unit.id, 'unavailable'], []).map(u => u.id)).toEqual([unit.id]);
  });
  it('includes actual units from saved buildings without duplicating saved units', () => {
    const first = units[0];
    if (!first) throw new Error('Test inventory is empty');
    const inventory = units.slice(0, 2).map(u => ({ ...u, buildingId: 'saved-building' }));
    expect(savedCompareUnits(inventory, [first.id], ['saved-building']).map(u => u.id)).toEqual(inventory.map(u => u.id));
  });
  it('deselects on repeated clicks and keeps a lone remaining selection', () => {
    expect(toggleCompareId(['a', 'b'], 'b')).toEqual(['a']);
  });
  it('respects the three-apartment limit without replacing existing selections', () => {
    expect(toggleCompareId(['a', 'b', 'c'], 'd')).toEqual(['a', 'b', 'c']);
  });
  it('does not invent comparison entries for a saved building absent from inventory', () => {
    expect(savedCompareUnits(units, [], ['unavailable-building'])).toEqual([]);
  });
});