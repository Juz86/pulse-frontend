import React, { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import ChatInput from './ChatInput';

jest.mock('../services/socket', () => ({ getSocket: () => null }));

describe('chat emoji picker', () => {
  let node;
  let root;
  let setText;

  const click = (element) => act(() => element.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  const pointerDown = (element) => act(() => element.dispatchEvent(new Event('pointerdown', { bubbles: true })));

  beforeEach(() => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    node = document.createElement('div');
    node.className = 'chat-main';
    document.body.appendChild(node);
    root = createRoot(node);
    setText = jest.fn();
    const textareaRef = createRef();
    act(() => root.render(<ChatInput
      text="" setText={setText} editingMsg={null} setEditingMsg={jest.fn()}
      replyTo={null} setReplyTo={jest.fn()} mentionSuggestions={[]} setMentionSuggestions={jest.fn()}
      setMentionSelIdx={jest.fn()} setPendingMentions={jest.fn()} pausedFeatures={{ chat: false }}
      activeConv={{ id: 'chat' }} user={{ uid: 'user', displayName: 'Gebruiker' }} contacts={[]}
      textareaRef={textareaRef} activeConvRef={{ current: null }} typingTimerRef={{ current: null }}
      stopTyping={jest.fn()} onSend={jest.fn()} onFocus={jest.fn()}
    />));
  });
  afterEach(() => {
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('closes on an outside press while still allowing the toggle button', () => {
    const toggle = node.querySelector('.composer-emoji-btn');
    click(toggle);
    expect(node.querySelector('.composer-emoji-picker')).not.toBeNull();
    pointerDown(toggle);
    expect(node.querySelector('.composer-emoji-picker')).not.toBeNull();
    pointerDown(document.body);
    expect(node.querySelector('.composer-emoji-picker')).toBeNull();
    click(toggle);
    click(toggle);
    expect(node.querySelector('.composer-emoji-picker')).toBeNull();
  });

  test('selecting an emoji inserts it and closes the picker', () => {
    click(node.querySelector('.composer-emoji-btn'));
    const emoji = node.querySelector('.composer-emoji-picker button');
    pointerDown(emoji);
    expect(node.querySelector('.composer-emoji-picker')).not.toBeNull();
    click(emoji);
    expect(setText).toHaveBeenCalledWith('😀');
    expect(node.querySelector('.composer-emoji-picker')).toBeNull();
  });

  test('Escape closes the picker and returns focus to its button', () => {
    const toggle = node.querySelector('.composer-emoji-btn');
    click(toggle);
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(node.querySelector('.composer-emoji-picker')).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  test('sending by pointer keeps focus in the message field without blocking the click', () => {
    const textareaRef = createRef();
    const onSend = jest.fn();
    act(() => root.render(<ChatInput
      text="Hallo" setText={setText} editingMsg={null} setEditingMsg={jest.fn()}
      replyTo={null} setReplyTo={jest.fn()} mentionSuggestions={[]} setMentionSuggestions={jest.fn()}
      setMentionSelIdx={jest.fn()} setPendingMentions={jest.fn()} pausedFeatures={{ chat: false }}
      activeConv={{ id: 'chat' }} user={{ uid: 'user', displayName: 'Gebruiker' }} contacts={[]}
      textareaRef={textareaRef} activeConvRef={{ current: null }} typingTimerRef={{ current: null }}
      stopTyping={jest.fn()} onSend={onSend} onFocus={jest.fn()}
    />));
    const send = node.querySelector('.send-btn');
    act(() => textareaRef.current.focus());
    const press = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    act(() => send.dispatchEvent(press));
    expect(press.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(textareaRef.current);
    click(send);
    expect(onSend).toHaveBeenCalledTimes(1);

    act(() => send.focus());
    const keyboardFocusPress = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    act(() => send.dispatchEvent(keyboardFocusPress));
    expect(keyboardFocusPress.defaultPrevented).toBe(false);
  });
});
