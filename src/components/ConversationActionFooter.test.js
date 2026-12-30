import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ConversationActionFooter from './ConversationActionFooter';

describe('gespreksacties in de footer', () => {
  let node;
  let root;
  const handlers = { onRead: jest.fn(), onPin: jest.fn(), onClear: jest.fn(), onDelete: jest.fn(), onProfile: jest.fn() };

  beforeEach(() => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    node = document.createElement('div');
    document.body.appendChild(node);
    root = createRoot(node);
    Object.values(handlers).forEach((handler) => handler.mockClear());
  });
  afterEach(() => {
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('toont de gespreksacties en voert de gekozen actie uit', () => {
    act(() => root.render(<ConversationActionFooter name="Kamilah" unread={false} pinned={false} canRead canPin {...handlers} />));
    expect(node.querySelector('[role="toolbar"]').getAttribute('aria-label')).toBe('Acties voor Kamilah');
    expect(Array.from(node.querySelectorAll('button')).map((button) => button.getAttribute('aria-label'))).toEqual(['Ongelezen', 'Maak vast', 'Chat wissen', 'Chat verwijderen', 'Profiel']);
    act(() => node.querySelector('[aria-label="Chat verwijderen"]').click());
    expect(handlers.onDelete).toHaveBeenCalledTimes(1);
    act(() => node.querySelector('[aria-label="Profiel"]').click());
    expect(handlers.onProfile).toHaveBeenCalledTimes(1);
  });

  test('gebruikt de juiste labels en blokkeert niet-beschikbare acties', () => {
    act(() => root.render(<ConversationActionFooter name="Groep" unread pinned canRead={false} canPin={false} {...handlers} />));
    expect(node.querySelector('[aria-label="Gelezen"]').disabled).toBe(true);
    expect(node.querySelector('[aria-label="Maak los"]').disabled).toBe(true);
  });
});
