import type { Unit } from './types';

export function petPermission(unit: Unit, choice: string): 'confirmed' | 'unknown' | 'unmet' {
  if (choice === 'any') return 'confirmed';
  const policy = unit.petPolicy.toLowerCase();
  if (!policy.trim() || /unknown|not listed|needs confirmation/.test(policy)) return 'unknown';
  const none = /no pets|pets (are )?(not allowed|prohibited)/.test(policy);
  if (choice === 'none') return none ? 'confirmed' : /pet.friendly|pets allowed|cats|dogs/.test(policy) ? 'unmet' : 'unknown';
  if (none) return 'unmet';
  const cats = /cats? (and dogs? )?(allowed|permitted|welcome)|cats? and dogs? (are )?(allowed|permitted|welcome)|cats only/.test(policy);
  const dogs = /dogs? (and cats? )?(allowed|permitted|welcome)|cats? and dogs? (are )?(allowed|permitted|welcome)|dogs only/.test(policy);
  const noCats = /no cats|dogs only/.test(policy);
  const noDogs = /no dogs|cats only/.test(policy);
  if (choice === 'cats') return noCats ? 'unmet' : cats ? 'confirmed' : 'unknown';
  if (choice === 'dogs') return noDogs ? 'unmet' : dogs ? 'confirmed' : 'unknown';
  if (choice === 'both') return noCats || noDogs ? 'unmet' : cats && dogs ? 'confirmed' : 'unknown';
  return /pet.friendly|pets allowed|cats|dogs/.test(policy) ? 'confirmed' : 'unknown';
}

export function parkingPermission(unit: Unit, choice = 'required'): 'confirmed' | 'unknown' | 'unmet' {
  if (choice === 'any') return 'confirmed';
  const policy = unit.parkingPolicy.toLowerCase();
  if (/no parking|parking (is )?(not available|unavailable)/.test(policy)) return 'unmet';
  // Property features establish infrastructure only, never a reserved or included space.
  if (choice === 'garage') {
    if (/covered parking|parking garage|garage parking|underground parking/i.test([policy, ...unit.amenities].join(' '))) return 'confirmed';
  }
  if (choice === 'ev') {
    if (unit.amenities.some(label => /ev charging|electric vehicle charging/i.test(label)) || /ev charging|electric vehicle charging/.test(policy)) return 'confirmed';
  }
  if (!policy.trim() || /unknown|not listed|not yet|waitlist|first.come|needs confirmation/.test(policy)) return 'unknown';
  if (choice === 'included') return /parking (is )?included|included parking|free parking/.test(policy) ? 'confirmed' : /paid parking|parking.*(additional|fee|\$)|rentable parking/.test(policy) ? 'unmet' : 'unknown';
  if (choice === 'assigned') return /assigned parking|reserved parking|assigned space|reserved space/.test(policy) ? 'confirmed' : 'unknown';
  if (choice === 'garage' || choice === 'ev') return 'unknown';
  if (/marketing/.test(policy)) return 'unknown';
  return /parking|garage/.test(policy) ? 'confirmed' : 'unknown';
}