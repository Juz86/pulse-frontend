import React, { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import useScrollNewSentMessage from './useScrollNewSentMessage';

function Harness({ conversationId, messages, area }) {
  const areaRef = useRef(area);
  useScrollNewSentMessage({ conversationId, messages, currentUserId: 'me', areaRef });
  return null;
}

describe('useScrollNewSentMessage', () => {
  let node;
  let root;
  let area;
  const render = (conversationId, messages) => act(() => root.render(<Harness conversationId={conversationId} messages={messages} area={area} />));

  beforeEach(() => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    node = document.createElement('div');
    root = createRoot(node);
    area = { scrollHeight: 950, scrollTo: jest.fn() };
  });
  afterEach(() => {
    act(() => root.unmount());
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('follows a newly sent local message after it renders without jumping on confirmation', () => {
    render('one', [{ id: 'existing', senderId: 'me' }]);
    expect(area.scrollTo).not.toHaveBeenCalled();
    render('one', [{ id: 'existing', senderId: 'me' }, { id: 'temp-1', _key: 'temp-1', senderId: 'me' }]);
    expect(area.scrollTo).toHaveBeenCalledWith({ top: 950, behavior: 'instant' });
    area.scrollTo.mockClear();
    render('one', [{ id: 'existing', senderId: 'me' }, { id: 'confirmed', _key: 'temp-1', senderId: 'me' }]);
    expect(area.scrollTo).not.toHaveBeenCalled();
  });

  test('does not force a scroll for incoming messages or when changing conversations', () => {
    render('one', []);
    render('one', [{ id: 'temp-other', senderId: 'other' }]);
    render('two', [{ id: 'temp-old', senderId: 'me' }]);
    expect(area.scrollTo).not.toHaveBeenCalled();
  });

  test('measures a resized composer before scrolling to the new message', () => {
    const setProperty = jest.fn();
    area.closest = () => ({
      style: { setProperty },
      querySelector: () => ({ getBoundingClientRect: () => ({ height: 118 }) }),
    });
    area.scrollTo.mockImplementation(() => expect(setProperty).toHaveBeenCalledWith('--chat-floating-composer-height', '118px'));
    render('one', []);
    render('one', [{ id: 'temp-1', senderId: 'me' }]);
    expect(area.scrollTo).toHaveBeenCalledTimes(1);
  });

  test('realigns after a viewport resize and stops following when the user interacts', () => {
    jest.useFakeTimers();
    const listeners = {};
    area.addEventListener = jest.fn((type, callback) => { listeners[type] = callback; });
    area.removeEventListener = jest.fn();
    render('one', []);
    render('one', [{ id: 'temp-1', senderId: 'me' }]);
    expect(area.scrollTo).toHaveBeenCalledTimes(1);
    act(() => {
      window.dispatchEvent(new Event('resize'));
      jest.advanceTimersByTime(80);
    });
    expect(area.scrollTo).toHaveBeenCalledTimes(2);
    act(() => {
      listeners.pointerdown();
      window.dispatchEvent(new Event('resize'));
      jest.advanceTimersByTime(80);
    });
    expect(area.scrollTo).toHaveBeenCalledTimes(2);
    jest.useRealTimers();
  });
});
