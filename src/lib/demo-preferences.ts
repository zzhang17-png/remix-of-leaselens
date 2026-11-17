import { criteriaSchema, type SearchCriteria } from './apartment-search';
import { onboardingLocation } from './locations';
export const JOURNEY_KEY = 'lease-lens-journey-v1';
export const lifestyleOptions = ['Natural Sunlight', 'Pet-Friendly', 'Parking', 'Low Total Cost', 'Short Commute', 'In-Unit Laundry', 'Modern Amenities', 'Quiet Environment'];
export function onboardingCriteria(location: string, budget: number | null, beds: number | null, lifestyle: string[], moveIn: string): SearchCriteria {
  return criteriaSchema.parse({location: onboardingLocation(location), budget, beds, moveIn, pet: lifestyle.includes('Pet-Friendly') ? 'pet-friendly' : 'any', parking: lifestyle.includes('Parking'), sunlight: lifestyle.includes('Natural Sunlight') ? 'bright' : 'any', amenities: lifestyle.includes('In-Unit Laundry') ? ['In-unit laundry'] : [], priorities: [lifestyle.includes('Low Total Cost') ? 'cost' : null, lifestyle.includes('Quiet Environment') ? 'quiet' : null].filter(Boolean), lifestyle: lifestyle.filter(x => ['Short Commute', 'Modern Amenities'].includes(x)), commuteMax: null});
}
