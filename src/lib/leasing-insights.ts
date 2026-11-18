export const leasingProperties = [
  { id: 'juniper', name: 'Juniper House 512', views: 1248, highIntent: 312, tourIntent: 24, journey: [1248, 624, 312, 186, 94], priorities: [78, 66, 61, 48, 43], issues: [34, 21, 18] },
  { id: 'echo', name: 'Echo Courtyard 108', views: 1096, highIntent: 274, tourIntent: 22, journey: [1096, 548, 274, 158, 81], priorities: [81, 63, 58, 51, 46], issues: [31, 24, 20] },
  { id: 'ava', name: 'AVA Arts District', views: 1380, highIntent: 345, tourIntent: 26, journey: [1380, 690, 345, 207, 108], priorities: [75, 69, 64, 45, 40], issues: [37, 19, 16] },
] as const;

export function leasingProperty(id: string) {
  return leasingProperties.find(property => property.id === id) ?? leasingProperties[0];
}