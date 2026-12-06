import { decodeStructuredTextContent, encodeStructuredTextContent } from './structuredContent';

test('keeps reply and mentions inside the encrypted structured plaintext', () => {
  const plaintext = encodeStructuredTextContent({ text: 'Hallo @Kamilah', replyTo: { messageId: 'message-1' }, mentions: ['user-1', 'user-1'] });
  expect(plaintext).toContain('pulse_e2ee_content');
  expect(decodeStructuredTextContent(plaintext)).toEqual({ text: 'Hallo @Kamilah', replyTo: { messageId: 'message-1' }, mentions: ['user-1'] });
});

test('does not interpret ordinary E2EE text as structured content', () => {
  expect(decodeStructuredTextContent('Hallo')).toBeNull();
});
