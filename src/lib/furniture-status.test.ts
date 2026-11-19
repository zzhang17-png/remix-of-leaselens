import { describe, expect, it } from 'vitest';
import { furnitureStatus } from './furniture-status';
describe('explicit furniture status', () => {
  it('does not infer furniture from missing data', () => {
    expect(furnitureStatus({})).toBe('Not Specified');
    expect(furnitureStatus({ furnitureStatus: null })).toBe('Not Specified');
  });
  it.each(['Furnished', 'Unfurnished', 'Partially Furnished', 'Not Specified'] as const)('preserves %s', status => {
    expect(furnitureStatus({ furnitureStatus: status })).toBe(status);
  });
});