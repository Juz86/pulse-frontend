import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ConversationItem from './ConversationItem';

test('het geselecteerde gesprek krijgt en verliest zijn highlight zonder andere wijzigingen', () => {
  window.IS_REACT_ACT_ENVIRONMENT = true;
  const node = document.createElement('div');
  document.body.appendChild(node);
  const root = createRoot(node);
  const conv = { id: 'one', name: 'Kamilah', lastMessage: 'Hallo' };
  const render = (actionSelected) => act(() => root.render(
    <ConversationItem conv={conv} actionSelected={actionSelected} onOpen={() => {}} />
  ));

  try {
    render(false);
    expect(node.querySelector('.conv-item--action-selected')).toBeNull();
    render(true);
    expect(node.querySelector('.conv-item--action-selected')).not.toBeNull();
    expect(node.querySelector('.conv-item-swipe-shell--action-selected')).not.toBeNull();
    render(false);
    expect(node.querySelector('.conv-item--action-selected')).toBeNull();
  } finally {
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  }
});
