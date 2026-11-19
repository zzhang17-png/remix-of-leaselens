import type { UIMessage } from 'ai';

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