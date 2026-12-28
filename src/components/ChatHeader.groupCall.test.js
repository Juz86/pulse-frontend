import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ChatHeader from './ChatHeader';

test('de belknoppen in een groep openen de kiezer met het juiste oproeptype', () => {
  window.IS_REACT_ACT_ENVIRONMENT = true;
  const node = document.createElement('div');
  document.body.appendChild(node);
  const root = createRoot(node);
  const onSelectGroupCall = jest.fn();
  const directCall = jest.fn();
  act(() => root.render(<ChatHeader
    activeConv={{ id: 'group', isGroup: true }}
    onlineUsers={new Set()}
    inactiveUsers={new Set()}
    unreadCounts={{}}
    getConvName={() => 'broers'}
    getOtherUid={() => null}
    getConvPhoto={() => null}
    audioCallingAvailable
    videoCallingAvailable
    onStartAudioCall={directCall}
    onStartVideoCall={directCall}
    onSelectGroupCall={onSelectGroupCall}
  />));
  act(() => node.querySelector('[aria-label="Bel een groepslid"]').click());
  act(() => node.querySelector('[aria-label="Videobel een groepslid"]').click());
  expect(onSelectGroupCall.mock.calls).toEqual([['audio'], ['video']]);
  expect(directCall).not.toHaveBeenCalled();
  act(() => root.unmount());
  node.remove();
  delete window.IS_REACT_ACT_ENVIRONMENT;
});
