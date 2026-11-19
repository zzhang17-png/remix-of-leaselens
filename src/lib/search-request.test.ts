import { expect, it } from 'vitest';
import type { UIMessage } from 'ai';
import { latestSearchRequest } from './search-request';
const user = (text: string): UIMessage => ({ id: text, role: 'user', parts: [{ type: 'text', text }] });
it('retains the original request after a budget answer and filter refresh', () => {
  const original = 'a pet-friendly, two-bedroom apartment near Whole Foods and a church';
  const history: UIMessage[] = [user(original), { id: 'q', role: 'assistant', parts: [{ type: 'data-question', data: 'budget' }] }, user('Not sure yet'), { id: 'r', role: 'assistant', parts: [{ type: 'text', text: 'Results' }] }, user('Refresh recommendations using my updated preferences')];
  expect(latestSearchRequest(history)).toBe(original);
  expect(latestSearchRequest([...history, user('Show me cheaper options')])).toBe('Show me cheaper options');
});