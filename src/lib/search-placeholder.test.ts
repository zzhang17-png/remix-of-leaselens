import { describe, expect, it } from 'vitest';
import { INITIAL_PLACEHOLDER_FRAME, SEARCH_EXAMPLES, nextPlaceholderFrame, placeholderDelay } from './search-placeholder';

describe('search placeholder sequence', () => {
  it('types one character every 70ms', () => {
    expect(placeholderDelay(INITIAL_PLACEHOLDER_FRAME)).toBe(70);
    expect(nextPlaceholderFrame(INITIAL_PLACEHOLDER_FRAME)).toEqual({ example: 0, length: 1, phase: 'typing' });
  });
  it('holds completed examples for 2000ms', () => {
    const frame = nextPlaceholderFrame({ example: 0, length: SEARCH_EXAMPLES[0].length - 1, phase: 'typing' });
    expect(frame.phase).toBe('holding');
    expect(placeholderDelay(frame)).toBe(2000);
  });
  it('deletes one character every 40ms until empty', () => {
    let frame = nextPlaceholderFrame({ example: 0, length: SEARCH_EXAMPLES[0].length, phase: 'holding' });
    expect(frame.length).toBe(SEARCH_EXAMPLES[0].length - 1);
    while (frame.length > 0) {
      expect(placeholderDelay(frame)).toBe(40);
      const next = nextPlaceholderFrame(frame);
      expect(next.length).toBe(frame.length - 1);
      frame = next;
    }
    expect(frame.phase).toBe('empty');
  });
  it('pauses empty for 400ms then cycles through all three examples', () => {
    for (let example = 0; example < 3; example++) {
      const frame = { example, length: 0, phase: 'empty' as const };
      expect(placeholderDelay(frame)).toBe(400);
      expect(nextPlaceholderFrame(frame)).toEqual({ example: (example + 1) % 3, length: 0, phase: 'typing' });
    }
  });
});