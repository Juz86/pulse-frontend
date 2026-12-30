import React, { act, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import InlineConversationSearch from './InlineConversationSearch';

function Harness({ onClose, hasMore = false }) {
  const [query, setQuery] = useState('Hallo');
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);
  return <div className="chat-main"><InlineConversationSearch query={query} setQuery={setQuery} index={index} setIndex={setIndex} count={3} hasMore={hasMore} inputRef={inputRef} onClose={onClose} /></div>;
}

describe('inline conversation search', () => {
  let node;
  let root;
  let onClose;
  const button = (label) => node.querySelector(`button[aria-label="${label}"]`);
  const click = (element) => act(() => element.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  beforeEach(() => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    node = document.createElement('div');
    document.body.appendChild(node);
    root = createRoot(node);
    onClose = jest.fn();
  });
  afterEach(() => {
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('navigates older and newer results and clears the query', () => {
    act(() => root.render(<Harness onClose={onClose} />));
    expect(node.querySelector('[role="status"]').textContent).toBe('1 van 3 resultaten');
    expect(button('Nieuwer resultaat').disabled).toBe(true);
    click(button('Ouder resultaat'));
    expect(node.querySelector('[role="status"]').textContent).toBe('2 van 3 resultaten');
    click(button('Ouder resultaat'));
    expect(button('Ouder resultaat').disabled).toBe(true);
    click(button('Nieuwer resultaat'));
    expect(node.querySelector('[role="status"]').textContent).toBe('2 van 3 resultaten');
    click(button('Zoekterm wissen'));
    expect(node.querySelector('input').value).toBe('');
    expect(node.querySelector('[role="status"]').textContent).toBe('Zoek in dit gesprek');
  });

  test('indicates when older messages have not yet been loaded and closes on Escape', () => {
    act(() => root.render(<Harness onClose={onClose} hasMore />));
    expect(node.querySelector('[role="status"]').textContent).toBe('1 van 3 geladen resultaten');
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a tap outside the search controls closes search, while the controls remain usable', () => {
    act(() => root.render(<Harness onClose={onClose} />));
    expect(button('Zoeken sluiten')).toBeNull();
    act(() => node.querySelector('input').dispatchEvent(new Event('pointerdown', { bubbles: true })));
    act(() => button('Ouder resultaat').dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(onClose).not.toHaveBeenCalled();
    act(() => {
      node.querySelector('.chat-main').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 20, clientY: 20 }));
      node.querySelector('.chat-main').dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 20, clientY: 20 }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('scrolling or a cancelled gesture keeps the search and query open', () => {
    act(() => root.render(<Harness onClose={onClose} />));
    const target = node.querySelector('.chat-main');
    act(() => {
      target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 30, clientY: 100 }));
      target.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 30, clientY: 45 }));
      target.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 30, clientY: 45 }));
      target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 30, clientY: 100 }));
      target.dispatchEvent(new Event('pointercancel', { bubbles: true }));
      target.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 30, clientY: 100 }));
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(node.querySelector('input').value).toBe('Hallo');
    expect(node.querySelector('[role="status"]').textContent).toBe('1 van 3 resultaten');
  });
});
