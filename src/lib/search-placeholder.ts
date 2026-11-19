export const SEARCH_EXAMPLES = [
  '3-bedroom apartment in Downtown LA, pet-friendly',
  'Studio in Little Tokyo under $2,500',
  '2-bedroom apartment in the Arts District with parking',
] as const;
export const STATIC_SEARCH_PLACEHOLDER = 'Describe your ideal apartment…';
export type PlaceholderFrame = { example: number; length: number; phase: 'typing' | 'holding' | 'deleting' | 'empty' };
export const INITIAL_PLACEHOLDER_FRAME: PlaceholderFrame = { example: 0, length: 0, phase: 'typing' };
export function placeholderDelay(frame: PlaceholderFrame) {
  return { typing: 70, holding: 2000, deleting: 40, empty: 400 }[frame.phase];
}
export function nextPlaceholderFrame(frame: PlaceholderFrame): PlaceholderFrame {
  const length = (SEARCH_EXAMPLES[frame.example] ?? SEARCH_EXAMPLES[0]).length;
  if (frame.phase === 'typing') {
    const next = frame.length + 1;
    return { ...frame, length: next, phase: next === length ? 'holding' : 'typing' };
  }
  if (frame.phase === 'holding') return { ...frame, length: frame.length - 1, phase: 'deleting' };
  if (frame.phase === 'deleting') return { ...frame, length: frame.length - 1, phase: frame.length === 1 ? 'empty' : 'deleting' };
  return { example: (frame.example + 1) % SEARCH_EXAMPLES.length, length: 0, phase: 'typing' };
}