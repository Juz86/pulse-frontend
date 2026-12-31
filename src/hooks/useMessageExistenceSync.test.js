import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import useMessageExistenceSync, { persistedMessageIds } from './useMessageExistenceSync';

function Harness(props) { useMessageExistenceSync(props); return null; }

test('only checks persistent identifiers and excludes pending or transient messages', () => {
  expect(persistedMessageIds([{ id: 'm1' }, { id: 'temp-1' }, { id: 'transient_1' }, { id: 'm1' }])).toEqual(['m1']);
});

describe('message existence sync', () => {
  let container; let root; let removeMessages;
  beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    jest.useFakeTimers();
    container = document.createElement('div'); document.body.appendChild(container);
    root = createRoot(container);
    removeMessages = jest.fn().mockResolvedValue(undefined);
  });
  afterEach(() => {
    act(() => root.unmount()); container.remove();
    jest.useRealTimers(); delete global.fetch;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  });
  async function renderAndCheck(response) {
    global.fetch = jest.fn().mockResolvedValue(response);
    await act(async () => {
      root.render(<Harness user={{ uid: 'a', getIdToken: async () => 'token' }} socket={null}
        conversationId="c1" messages={[{ id: 'kept' }, { id: 'removed' }]} removeMessages={removeMessages} />);
    });
    await act(async () => { jest.advanceTimersByTime(300); await Promise.resolve(); await Promise.resolve(); });
  }
  test('removes only ids explicitly reported missing by the server', async () => {
    await renderAndCheck({ ok: true, json: async () => ({ missingMessageIds: ['removed', 'not-requested'] }) });
    expect(removeMessages).toHaveBeenCalledWith('c1', ['removed']);
  });
  test('retains all local messages when the server check fails', async () => {
    await renderAndCheck({ ok: false });
    expect(removeMessages).not.toHaveBeenCalled();
  });
  test('checks again after reconnect and then removes a missing message', async () => {
    const listeners = new Map();
    const socket = { on: (name, fn) => listeners.set(name, fn), off: (name) => listeners.delete(name) };
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ missingMessageIds: ['removed'] }) });
    const user = { uid: 'a', getIdToken: async () => 'token' };
    await act(async () => { root.render(<Harness user={user} socket={socket} conversationId="c1"
      messages={[{ id: 'removed' }]} removeMessages={removeMessages} />); });
    await act(async () => { jest.advanceTimersByTime(300); await Promise.resolve(); await Promise.resolve(); });
    expect(removeMessages).not.toHaveBeenCalled();
    await act(async () => { listeners.get('connect')(); jest.advanceTimersByTime(300); await Promise.resolve(); await Promise.resolve(); });
    expect(removeMessages).toHaveBeenCalledWith('c1', ['removed']);
  });
  test('passes a live deletion event to the conversation cache', async () => {
    const listeners = new Map();
    const socket = { on: (name, fn) => listeners.set(name, fn), off: (name) => listeners.delete(name) };
    await act(async () => { root.render(<Harness user={{ uid: 'a', getIdToken: async () => 'token' }} socket={socket}
      conversationId="c1" messages={[]} removeMessages={removeMessages} />); });
    await act(async () => { listeners.get('message:deleted')({ convId: 'c1', msgId: 'expired' }); await Promise.resolve(); });
    expect(removeMessages).toHaveBeenCalledWith('c1', ['expired']);
  });
});
