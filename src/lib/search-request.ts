import type { UIMessage } from 'ai';

/** Explicit apartment-finding requests replace a search; edits and clarification answers do not. */
export function isStandaloneSearch(text: string) {
  return /\b(?:new search|start over|find\b.*\b(?:apartment|home|studio)|(?:looking|searching) for\b.*\b(?:apartment|home|studio))\b/i.test(text)
    && !/^\s*(?:also|add|keep|instead|show me cheaper|refresh recommendations)/i.test(text);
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
    if (!question && text !== 'Refresh recommendations using my updated preferences') request = text;
    question = false;
  }
  return request;
}