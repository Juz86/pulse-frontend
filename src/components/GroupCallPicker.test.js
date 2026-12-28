import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import GroupCallPicker, { getGroupCallMembers } from './GroupCallPicker';

describe('groepslid kiezen voor een individuele oproep', () => {
  test('toont alleen andere groepsleden, ook als zij geen contact zijn', () => {
    const members = getGroupCallMembers(
      { members: ['me', 'a', 'b', 'a'], memberNames: { b: 'Fatima' } },
      'me',
      [{ uid: 'a', displayName: 'Kamilah', photoURL: 'avatar.png' }],
      (contact) => contact.displayName,
    );
    expect(members).toEqual([
      { uid: 'a', displayName: 'Kamilah', photoURL: 'avatar.png' },
      { uid: 'b', displayName: 'Fatima', photoURL: null },
    ]);
  });

  test.each(['audio', 'video'])('selecteert precies één persoon voor %s', (mediaType) => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    const node = document.createElement('div');
    document.body.appendChild(node);
    const root = createRoot(node);
    const onSelect = jest.fn();
    const member = { uid: 'a', displayName: 'Kamilah', photoURL: null };
    act(() => root.render(<GroupCallPicker mediaType={mediaType} members={[member]} onSelect={onSelect} onClose={() => {}} />));
    expect(node.querySelector('h2').textContent).toBe(mediaType === 'video' ? 'Videobel een groepslid' : 'Bel een groepslid');
    act(() => node.querySelector('.group-call-picker__member').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(member);
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('sluit buiten de belpil of met Escape, maar niet bij een tik op de belpil', () => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    const node = document.createElement('div');
    document.body.appendChild(node);
    const root = createRoot(node);
    const onClose = jest.fn();
    act(() => root.render(<div className="call-pill"><button type="button">Bellen</button><GroupCallPicker mediaType="audio" members={[]} onSelect={() => {}} onClose={onClose} /></div>));
    act(() => node.querySelector('.call-pill button').dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(onClose).not.toHaveBeenCalled();
    act(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(onClose).toHaveBeenCalledTimes(2);
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });
});
