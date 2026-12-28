import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AccountDisplayNameEditor from './AccountDisplayNameEditor';

describe('weergavenaam op Account', () => {
  let node;
  let root;
  let onSave;
  const setInput = (value) => {
    const input = node.querySelector('input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    act(() => { setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
  };
  beforeEach(() => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    node = document.createElement('div');
    document.body.appendChild(node);
    root = createRoot(node);
    onSave = jest.fn().mockResolvedValue(true);
    act(() => root.render(<AccountDisplayNameEditor currentName="Yousef" busy={false} onSave={onSave} />));
  });
  afterEach(() => {
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('toont de huidige naam als placeholder en bewaart alleen een gewijzigde naam', async () => {
    expect(node.querySelector('input').placeholder).toBe('Yousef');
    expect(node.querySelector('[aria-label="Weergavenaam opslaan"]')).toBeNull();
    expect(node.querySelector('[aria-label="Naam wijzigen annuleren"]')).toBeNull();
    act(() => node.querySelector('input').focus());
    expect(node.querySelector('[aria-label="Weergavenaam opslaan"]')).toBeNull();
    setInput('Yousef');
    expect(node.querySelector('[aria-label="Weergavenaam opslaan"]')).toBeNull();
    setInput(' Nieuwe naam ');
    const save = node.querySelector('[aria-label="Weergavenaam opslaan"]');
    expect(save.disabled).toBe(false);
    await act(async () => { save.click(); });
    expect(onSave).toHaveBeenCalledWith('Nieuwe naam');
    expect(node.querySelector('input').value).toBe('');
    expect(node.querySelector('[role="status"]').textContent).toBe('Weergavenaam is gewijzigd.');
  });

  test('annuleren wist de invoer zonder op te slaan', () => {
    setInput('Andere naam');
    act(() => node.querySelector('[aria-label="Naam wijzigen annuleren"]').click());
    expect(node.querySelector('input').value).toBe('');
    expect(node.querySelector('[aria-label="Weergavenaam opslaan"]')).toBeNull();
    expect(node.querySelector('[aria-label="Naam wijzigen annuleren"]')).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });

  test('behoudt de scrollpositie tijdens het openen van het toetsenbord', () => {
    jest.useFakeTimers();
    node.className = 'profile-page-scroll-content';
    node.scrollTop = 90;
    act(() => node.querySelector('input').focus());
    node.scrollTop = 145;
    act(() => jest.advanceTimersByTime(700));
    expect(node.scrollTop).toBe(90);
    node.scrollTop = 160;
    act(() => jest.advanceTimersByTime(700));
    expect(node.scrollTop).toBe(160);
    jest.useRealTimers();
  });

  test('laat de invoer staan wanneer opslaan mislukt', async () => {
    onSave.mockResolvedValue(false);
    setInput('Andere naam');
    await act(async () => { node.querySelector('[aria-label="Weergavenaam opslaan"]').click(); });
    expect(node.querySelector('input').value).toBe('Andere naam');
    expect(node.querySelector('[role="status"]').textContent).toContain('niet gelukt');
  });
});
