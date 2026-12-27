import React, { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import MessageList from './MessageList';

jest.mock('./useAttachmentMessageRuntime', () => () => ({ presentation: {} }));

describe('starred messages in the conversation', () => {
  let node;
  let root;
  const user = { uid: 'me', displayName: 'Ik' };
  const messages = [
    { id: 'one', type: 'text', senderId: 'me', text: 'Hallo', createdAt: '2026-12-27T18:00:00Z' },
    { id: 'two', type: 'text', senderId: 'other', text: 'Hoi', createdAt: '2026-12-27T18:01:00Z' },
  ];
  const render = (starredMessageIds) => act(() => root.render(<MessageList
    user={user} currentUid="me" activeConv={{ id: 'chat', name: 'Kamilah', members: ['me', 'other'] }}
    messages={messages} starredMessageIds={starredMessageIds} chatSearch="" chatSearchIdx={0}
    msgsAreaRef={createRef()} msgEndRef={createRef()} onCloseSearch={() => {}}
  />));

  beforeEach(() => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    node = document.createElement('div');
    document.body.appendChild(node);
    root = createRoot(node);
  });
  afterEach(() => {
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('shows a star beside the marked message and removes it when unstarred', () => {
    render(['one']);
    expect(node.querySelectorAll('.msg-starred-indicator')).toHaveLength(1);
    expect(node.querySelector('.msg-group.out .msg-starred-indicator').getAttribute('aria-label')).toBe('Gemarkeerd met ster');
    expect(node.querySelector('.msg-group.in .msg-starred-indicator')).toBeNull();
    render([]);
    expect(node.querySelector('.msg-starred-indicator')).toBeNull();
    render(['two']);
    expect(node.querySelector('.msg-group.in .msg-starred-indicator')).not.toBeNull();
  });

  test('phone search starts at the newest match while the existing tablet order is preserved', () => {
    const scrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = jest.fn();
    const renderSearch = (inlineSearch, index) => act(() => root.render(<MessageList
      user={user} currentUid="me" activeConv={{ id: 'chat', name: 'Kamilah', members: ['me', 'other'] }}
      messages={messages} chatSearch="o" chatSearchIdx={index} inlineSearch={inlineSearch}
      msgsAreaRef={createRef()} msgEndRef={createRef()} onCloseSearch={() => {}}
    />));
    try {
      renderSearch(true, 0);
      expect(node.querySelector('.msg-group.in .msg-bubble').style.outline).toContain('solid');
      expect(node.querySelector('.msg-group.out .msg-bubble').style.outline).toBe('');
      expect(node.querySelector('.msg-group.in mark').textContent.toLowerCase()).toBe('o');
      renderSearch(true, 1);
      expect(node.querySelector('.msg-group.out .msg-bubble').style.outline).toContain('solid');
      renderSearch(false, 0);
      expect(node.querySelector('.msg-group.out .msg-bubble').style.outline).toContain('solid');
    } finally {
      HTMLElement.prototype.scrollIntoView = scrollIntoView;
    }
  });
});
