import { getConversationSearchMatches } from './conversationSearch';

describe('in-conversation search', () => {
  const messages = [
    { id: 'old', type: 'text', text: 'Hallo daar' },
    { id: 'other', type: 'text', text: 'Anders' },
    { id: 'new', type: 'text', text: 'HALLO opnieuw' },
  ];
  test('returns matching messages newest first, without changing their original order', () => {
    expect(getConversationSearchMatches(messages, '  hallo ' ).map((message) => message.id)).toEqual(['new', 'old']);
    expect(messages.map((message) => message.id)).toEqual(['old', 'other', 'new']);
  });
  test('returns no matches for an empty search', () => {
    expect(getConversationSearchMatches(messages, '  ')).toEqual([]);
  });
});
