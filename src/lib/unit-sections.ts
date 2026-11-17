// Shared by route validation and rendering without relying on route splitting.
export const UNIT_SECTIONS = [
  { key: 'overview', label: 'Overview' },
  { key: 'sunlight', label: 'Sunlight' },
  { key: 'cost', label: 'True Cost' },
  { key: 'layout', label: 'Layout & Furniture' },
  { key: 'building', label: 'Building & Reviews' },
  { key: 'neighborhood', label: 'Neighborhood' },
] as const;