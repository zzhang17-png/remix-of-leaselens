import type { UIMessage } from 'ai';

/** Explicit apartment-finding requests replace a search; edits and clarification answers do not. */
export function isStandaloneSearch(text: string) {
  const query = text.trim();
  if (/^\s*(?:also|add|keep|instead|actually|change|make|remove|drop|increase|decrease|switch|show (?:me )?(?:cheaper|more)|refresh recommendations)/i.test(query)) return false;
  if (/(?:^|[,;]\s*)\b(?:remove|drop|keep|add|change)\b/i.test(query)) return false;
  return /\b(?:new search|start over|find\b.*\b(?:apartments?|homes?|studio)|(?:looking|searching) for\b.*\b(?:apartments?|homes?|studio))\b/i.test(query)
    || /^(?:a\s+|an\s+)?(?:near\s+|pet[- ]friendly|studio|(?:\d+|one|two|three)[- ]?\s*(?:bedrooms?|beds?|br))\b/i.test(query);
}

/** Clarification answers belong in history, not in the editable search bar. */
export function latestSearchRequest(messages: UIMessage[]) {
  let request = '';
  let question = false;
  for (const message of messages) {
    if (message.role === 'assistant') {
      question = message.parts.some(part => part.type === 'data-question');
      continue;
    }
    if (message.role !== 'user') continue;
    const text = message.parts.filter(part => part.type === 'text').map(part => part.text).join(' ');
    if ((!question || isStandaloneSearch(text)) && text !== 'Refresh recommendations using my updated preferences') request = text;
    question = false;
  }
  return request;
}