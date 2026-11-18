import { describe, expect, it } from 'vitest';
import { leasingProperties, leasingProperty } from './leasing-insights';

describe('isolated illustrative leasing analytics', () => {
  it('uses the requested Juniper overview values', () => {
    const property = leasingProperty('juniper');
    expect([property.views, property.highIntent, property.tourIntent]).toEqual([1248, 312, 24]);
  });
  it('uses the requested priorities', () => {
    expect(leasingProperty('juniper').priorities).toEqual([78, 66, 61, 48, 43]);
  });
  it('uses the requested unresolved issue percentages', () => {
    expect(leasingProperty('juniper').issues).toEqual([34, 21, 18]);
  });
  it('uses the requested journey counts', () => {
    expect(leasingProperty('juniper').journey).toEqual([1248, 624, 312, 186, 94]);
  });
  it('switches mock properties without modifying the default', () => {
    expect(leasingProperties.map(p => p.name)).toEqual(['Juniper House 512', 'Echo Courtyard 108', 'AVA Arts District']);
    expect(leasingProperty('echo').views).toBe(1096);
    expect(leasingProperty('ava').views).toBe(1380);
    expect(leasingProperty('juniper').views).toBe(1248);
  });
});