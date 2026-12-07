import { routeNativePushAction } from './pushNotifications';

describe('native push action routing', () => {
  test('opens the official Pulse chat from an announcement push', () => {
    const onOpenSystemChat = jest.fn();
    const onOpenConversation = jest.fn();

    expect(routeNativePushAction({
      data: { type: 'pulse_announcement', open: 'pulse_system_chat', announcementId: 'announcement-1' },
      onOpenSystemChat,
      onOpenConversation,
    })).toBe('pulse_system_chat');
    expect(onOpenSystemChat).toHaveBeenCalledTimes(1);
    expect(onOpenConversation).not.toHaveBeenCalled();
  });

  test('opens a normal conversation from a message push', () => {
    const onOpenConversation = jest.fn();

    expect(routeNativePushAction({ data: { convId: 'conversation-1' }, onOpenConversation })).toBe('conversation');
    expect(onOpenConversation).toHaveBeenCalledWith('conversation-1');
  });

  test('ignores a push action without a supported target', () => {
    expect(routeNativePushAction({ data: {} })).toBeNull();
  });
});
