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

  test('keeps the newest message visible when the keyboard closes later', () => {
    jest.useFakeTimers();
    area.clientHeight = 400;
    area.scrollTop = 550;
    area.addEventListener = jest.fn();
    area.removeEventListener = jest.fn();
    render('one', [{ id: 'existing', senderId: 'me' }]);
    act(() => jest.advanceTimersByTime(5000));
    area.clientHeight = 700;
    act(() => {
      window.dispatchEvent(new Event('resize'));
      jest.advanceTimersByTime(300);
    });
    expect(area.scrollTo).toHaveBeenCalledWith({ top: 950, behavior: 'instant' });
    jest.useRealTimers();
  });

  test('does not jump to the bottom after the keyboard closes while reading older messages', () => {
    jest.useFakeTimers();
    area.clientHeight = 400;
    area.scrollTop = 100;
    area.addEventListener = jest.fn();
    area.removeEventListener = jest.fn();
    render('one', [{ id: 'existing', senderId: 'me' }]);
    area.clientHeight = 700;
    act(() => {
      window.dispatchEvent(new Event('resize'));
      jest.advanceTimersByTime(300);
    });
    expect(area.scrollTo).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  test('ignores a layout scroll event while the keyboard-close alignment is pending', () => {
    jest.useFakeTimers();
    const listeners = {};
    area.clientHeight = 400;
    area.scrollTop = 550;
    area.addEventListener = jest.fn((type, callback) => { listeners[type] = callback; });
    area.removeEventListener = jest.fn();
    render('one', [{ id: 'existing', senderId: 'me' }]);
    area.clientHeight = 700;
    act(() => {
      window.dispatchEvent(new Event('resize'));
      area.scrollTop = 0;
      listeners.scroll();
      jest.advanceTimersByTime(300);
    });
    expect(area.scrollTo).toHaveBeenCalledWith({ top: 950, behavior: 'instant' });
    jest.useRealTimers();
  });

  test('does not override a user gesture during keyboard-close alignment', () => {
    jest.useFakeTimers();
    const listeners = {};
    area.clientHeight = 400;
    area.scrollTop = 550;
    area.addEventListener = jest.fn((type, callback) => { listeners[type] = callback; });
    area.removeEventListener = jest.fn();
    render('one', [{ id: 'existing', senderId: 'me' }]);
    area.clientHeight = 700;
    act(() => {
      window.dispatchEvent(new Event('resize'));
      listeners.pointerdown();
      jest.advanceTimersByTime(300);
    });
    expect(area.scrollTo).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});
