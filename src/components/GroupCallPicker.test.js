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
});
