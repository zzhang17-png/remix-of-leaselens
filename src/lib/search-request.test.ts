import { expect, it } from 'vitest';
import type { UIMessage } from 'ai';
import { latestSearchRequest, isStandaloneSearch } from './search-request';
const user = (text: string): UIMessage => ({ id: text, role: 'user', parts: [{ type: 'text', text }] });
it('retains the original request after a budget answer and filter refresh', () => {
  const original = 'a pet-friendly, two-bedroom apartment near Whole Foods and a church';
  const history: UIMessage[] = [user(original), { id: 'q', role: 'assistant', parts: [{ type: 'data-question', data: 'budget' }] }, user('Not sure yet'), { id: 'r', role: 'assistant', parts: [{ type: 'text', text: 'Results' }] }, user('Refresh recommendations using my updated preferences')];
  expect(latestSearchRequest(history)).toBe(original);
  expect(latestSearchRequest([...history, user('Show me cheaper options')])).toBe('Show me cheaper options');
});
it.each(['2 bedroom', 'studio', 'pet-friendly'])('recognizes %s as a fresh standalone search', text => {
  expect(isStandaloneSearch(text)).toBe(true);
});
it.each(['Show me cheaper options', 'also add a pool', 'Change bedrooms to 1', 'Refresh recommendations using my updated preferences'])('keeps %s as a follow-up', text => {
  expect(isStandaloneSearch(text)).toBe(false);
});
it('uses a new studio request even while the previous budget question is unanswered', () => {
  expect(latestSearchRequest([user('Find an apartment under $3,500'), { id: 'q', role: 'assistant', parts: [{ type: 'data-question', data: 'budget' }] }, user('studio')])).toBe('studio');
});