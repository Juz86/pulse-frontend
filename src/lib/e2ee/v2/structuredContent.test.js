import { decodeStructuredContent, decodeStructuredEditContent, decodeStructuredReactionContent, decodeStructuredTextContent, encodeStructuredContactContent, encodeStructuredEditContent, encodeStructuredReactionContent, encodeStructuredTextContent } from './structuredContent';

test('keeps reply and mentions inside the encrypted structured plaintext', () => {
  const plaintext = encodeStructuredTextContent({ text: 'Hallo @Kamilah', replyTo: { messageId: 'message-1' }, mentions: ['user-1', 'user-1'] });
  expect(plaintext).toContain('pulse_e2ee_content');
  expect(decodeStructuredTextContent(plaintext)).toEqual({ text: 'Hallo @Kamilah', replyTo: { messageId: 'message-1' }, mentions: ['user-1'] });
});

test('does not interpret ordinary E2EE text as structured content', () => {
  expect(decodeStructuredTextContent('Hallo')).toBeNull();
});

test('keeps a shared contact inside encrypted structured content', () => {
  expect(decodeStructuredContent(encodeStructuredContactContent({ uid: 'user-1', name: 'Kamilah', email: 'kamilah@pulse.internal' }))).toMatchObject({ type: 'contact', sharedContact: { name: 'Kamilah' } });
});

test('keeps a reaction target and emoji inside encrypted structured content', () => {
  expect(decodeStructuredReactionContent(encodeStructuredReactionContent({ messageId: 'message-1', emoji: '❤️' }))).toEqual({ messageId: 'message-1', emoji: '❤️' });
});

test('keeps a replacement target and text inside encrypted structured content', () => {
  expect(decodeStructuredEditContent(encodeStructuredEditContent({ messageId: 'message-1', text: 'Verbeterd' }))).toEqual({ messageId: 'message-1', text: 'Verbeterd' });
});
