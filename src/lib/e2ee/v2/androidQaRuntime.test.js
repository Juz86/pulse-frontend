import {
  clearAndroidE2eeV2QaBinding,
  createAndroidE2eeV2QaBinding,
  readAndroidE2eeV2QaBinding,
  resetAndroidE2eeV2LocalBinding,
  startAndroidE2eeV2QaRuntime,
} from './androidQaRuntime';

function createStorage() {
  const values = new Map();
  return {
    getItem: jest.fn((key) => values.get(key) || null),
    setItem: jest.fn((key, value) => values.set(key, value)),
    removeItem: jest.fn((key) => values.delete(key)),
    key: jest.fn((index) => [...values.keys()][index] || null),
    get length() { return values.size; },
  };
}

describe('Android E2EE v2 QA runtime', () => {
  test('persists public device routing metadata before registration retries', () => {
    const storage = createStorage();
    const first = createAndroidE2eeV2QaBinding({
      userId: 'user-a',
      registeredDevices: [{ signalDeviceId: 1 }, { signalDeviceId: 2 }],
      storage,
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
    });
    const second = createAndroidE2eeV2QaBinding({
      userId: 'user-a',
      registeredDevices: [],
      storage,
      randomUuid: () => 'unused',
    });

    expect(first).toEqual({
      deviceId: 'qa-123e4567-e89b-42d3-a456-426614174000',
      signalDeviceId: 3,
    });
    expect(second).toEqual(first);
    expect(readAndroidE2eeV2QaBinding('user-a', storage)).toEqual(first);
    clearAndroidE2eeV2QaBinding('user-a', storage);
    expect(readAndroidE2eeV2QaBinding('user-a', storage)).toBeNull();
  });

  test('keeps production pilot bindings separate from QA bindings', () => {
    const storage = createStorage();
    const pilot = createAndroidE2eeV2QaBinding({
      userId: 'user-a',
      storage,
      bindingNamespace: 'pilot',
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
    });
    expect(pilot.deviceId).toBe('pilot-123e4567-e89b-42d3-a456-426614174000');
    expect(readAndroidE2eeV2QaBinding('user-a', storage)).toBeNull();
    expect(readAndroidE2eeV2QaBinding('user-a', storage, 'pilot')).toEqual(pilot);
  });

  test('does not block secure sends for a legacy pending device status', async () => {
    const sendMessage = jest.fn().mockResolvedValue({ messageId: 'message-1' });
    const runtime = await startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api: { listDevices: jest.fn().mockResolvedValue([]) },
      registerDevice: jest.fn().mockResolvedValue({
        deviceId: 'qa-device-a',
        signalDeviceId: 1,
        identityVersion: 1,
        status: 'PENDING_APPROVAL',
      }),
      storage: createStorage(),
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice: jest.fn(),
      assertConfiguration: jest.fn(),
      sendMessage,
      storeMessage: jest.fn(),
    });

    expect(runtime.approvalPending).toBeUndefined();
    await expect(runtime.sendText({
      conversationId: 'conversation-1', recipientUserId: 'user-b', plaintext: 'Hallo',
    })).resolves.toEqual({ messageId: 'message-1' });
    expect(sendMessage).toHaveBeenCalled();
  });

  test('invalidates the local binding and disconnects its socket audience', async () => {
    const storage = createStorage();
    const bindSocketDevice = jest.fn();
    const runtime = await startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api: { listDevices: jest.fn().mockResolvedValue([]) },
      registerDevice: jest.fn().mockResolvedValue({
        deviceId: 'qa-device-a',
        signalDeviceId: 1,
        identityVersion: 1,
      }),
      storage,
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice,
      assertConfiguration: jest.fn(),
    });

    storage.setItem('pulse_e2ee_v2_qa_group_user-a_group-1_2', 'distribution-id');

    expect(runtime.invalidateLocalDevice({ reason: 'device_revoked' })).toEqual({
      invalidated: true,
      reason: 'device_revoked',
    });
    expect(readAndroidE2eeV2QaBinding('user-a', storage)).toBeNull();
    expect(storage.getItem('pulse_e2ee_v2_qa_group_user-a_group-1_2')).toBeNull();
    expect(bindSocketDevice).toHaveBeenLastCalledWith(null);
  });

  test('only resets native E2EE state through an explicit local recovery action', async () => {
    const storage = createStorage();
    const clearNativeState = jest.fn().mockResolvedValue({ removedRecords: 4 });
    const bindSocketDevice = jest.fn();
    storage.setItem('pulse_e2ee_v2_qa_binding_user-a', JSON.stringify({
      deviceId: 'qa-device-a', signalDeviceId: 1,
    }));
    storage.setItem('pulse_e2ee_v2_qa_group_user-a_group-1_2', 'distribution-id');

    await expect(resetAndroidE2eeV2LocalBinding({
      userId: 'user-a', storage, clearNativeState, bindSocketDevice,
    })).resolves.toEqual({ reset: true });

    expect(clearNativeState).toHaveBeenCalledWith('user-a');
    expect(readAndroidE2eeV2QaBinding('user-a', storage)).toBeNull();
    expect(storage.getItem('pulse_e2ee_v2_qa_group_user-a_group-1_2')).toBeNull();
    expect(bindSocketDevice).toHaveBeenCalledWith(null);
  });

  test('registers, binds the socket and exposes v2 send and receive functions', async () => {
    const storage = createStorage();
    const user = { uid: 'user-a' };
    const api = {
      listDevices: jest.fn().mockResolvedValue([]),
      acknowledgeMessage: jest.fn().mockResolvedValue({ ok: true }),
      listMessageFeed: jest.fn().mockResolvedValue([{
        conversationId: 'conversation-1',
        messageId: 'message-1',
        createdAt: '2026-10-19T12:00:00.000Z',
      }]),
    };
    const registerDevice = jest.fn().mockResolvedValue({
      deviceId: 'qa-device-a',
      signalDeviceId: 1,
      identityVersion: 1,
      status: 'REGISTERED',
    });
    const bindSocketDevice = jest.fn();
    const assertConfiguration = jest.fn();
    const listStoredMessages = jest.fn().mockResolvedValue([]);
    const storeMessage = jest.fn().mockResolvedValue({ stored: true });
    const receiveMessage = jest.fn().mockResolvedValue({
      conversationId: 'conversation-1',
      messageId: 'message-1',
      plaintext: 'veilig bericht',
      createdAt: '2026-10-19T12:00:00.000Z',
    });

    const runtime = await startAndroidE2eeV2QaRuntime({
      user,
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api,
      registerDevice,
      storage,
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice,
      assertConfiguration,
      receiveMessage,
      listStoredMessages,
      storeMessage,
    });

    expect(assertConfiguration).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
    expect(registerDevice).toHaveBeenCalledWith(expect.objectContaining({
      user,
      deviceId: 'qa-123e4567-e89b-42d3-a456-426614174000',
      signalDeviceId: 1,
      api,
    }));
    expect(bindSocketDevice).toHaveBeenCalledWith('qa-device-a');
    expect(runtime).toMatchObject({
      deviceId: 'qa-device-a',
      signalDeviceId: 1,
      status: 'REGISTERED',
    });
    expect(typeof runtime.sendText).toBe('function');
    expect(typeof runtime.receiveTextMessage).toBe('function');
    await expect(runtime.fetchTextMessages({
      conversationId: 'conversation-1',
      limit: 30,
      offset: 0,
    })).resolves.toEqual([expect.objectContaining({
      messageId: 'message-1',
      plaintext: 'veilig bericht',
    })]);
    expect(api.listMessageFeed).toHaveBeenCalledWith(user, {
      conversationId: 'conversation-1',
      deviceId: 'qa-device-a',
      limit: 30,
      offset: 0,
    });
    expect(receiveMessage).toHaveBeenCalledWith(expect.objectContaining({
      localDeviceId: 'qa-device-a',
      localSignalDeviceId: 1,
      conversationId: 'conversation-1',
      messageId: 'message-1',
      api,
    }));
    expect(api.acknowledgeMessage).toHaveBeenCalledWith(user, {
      conversationId: 'conversation-1',
      messageId: 'message-1',
      deviceId: 'qa-device-a',
    });
    expect(storeMessage).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'user-a',
      messageId: 'message-1',
      plaintext: 'veilig bericht',
    }));
    expect(storeMessage.mock.invocationCallOrder[0])
      .toBeLessThan(api.acknowledgeMessage.mock.invocationCallOrder[0]);

    await runtime.receiveTextMessage({
      conversationId: 'conversation-1',
      messageId: 'message-1',
    });
    expect(receiveMessage).toHaveBeenCalledTimes(1);
    expect(api.acknowledgeMessage).toHaveBeenCalledTimes(1);
  });

  test('removes one expired message from native history', async () => {
    const removeStoredMessage = jest.fn().mockResolvedValue({ removed: true });
    const runtime = await startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' }, backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api: { listDevices: jest.fn().mockResolvedValue([]) },
      registerDevice: jest.fn().mockResolvedValue({ deviceId: 'qa-device-a', signalDeviceId: 1 }),
      storage: createStorage(), randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice: jest.fn(), assertConfiguration: jest.fn(), removeStoredMessage,
    });
    await expect(runtime.removeTextMessage({ conversationId: 'conversation-1', messageId: 'message-1' }))
      .resolves.toEqual({ removed: true });
    expect(removeStoredMessage).toHaveBeenCalledWith({ userId: 'user-a', conversationId: 'conversation-1', messageId: 'message-1' });
  });

  test('restores encrypted native history without decrypting it again', async () => {
    const user = { uid: 'user-a' };
    const storedMessage = {
      conversationId: 'conversation-1',
      messageId: 'message-stored',
      clientMessageId: 'client-stored',
      senderUserId: 'user-b',
      senderDeviceId: 'device-b',
      messageType: 'text',
      plaintext: 'hersteld bericht',
      createdAt: '2026-10-19T12:00:00.000Z',
    };
    const api = {
      listDevices: jest.fn().mockResolvedValue([]),
      listMessageFeed: jest.fn().mockResolvedValue([]),
      acknowledgeMessage: jest.fn(),
    };
    const receiveMessage = jest.fn();
    const runtime = await startAndroidE2eeV2QaRuntime({
      user,
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api,
      registerDevice: jest.fn().mockResolvedValue({
        deviceId: 'qa-device-a',
        signalDeviceId: 1,
      }),
      storage: createStorage(),
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice: jest.fn(),
      assertConfiguration: jest.fn(),
      receiveMessage,
      listStoredMessages: jest.fn().mockResolvedValue([storedMessage]),
      storeMessage: jest.fn(),
    });

    await expect(runtime.fetchTextMessages({ conversationId: 'conversation-1' }))
      .resolves.toEqual([storedMessage]);
    expect(receiveMessage).not.toHaveBeenCalled();
    expect(api.acknowledgeMessage).not.toHaveBeenCalled();
  });

  test('uses native history when the message feed is offline but not on authorization errors', async () => {
    const storedMessage = {
      conversationId: 'conversation-1',
      messageId: 'message-stored',
      senderUserId: 'user-b',
      senderDeviceId: 'device-b',
      messageType: 'text',
      plaintext: 'offline beschikbaar',
      createdAt: '2026-10-19T12:00:00.000Z',
    };
    const setup = async (feedError) => startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api: {
        listDevices: jest.fn().mockResolvedValue([]),
        listMessageFeed: jest.fn().mockRejectedValue(feedError),
      },
      registerDevice: jest.fn().mockResolvedValue({
        deviceId: 'qa-device-a',
        signalDeviceId: 1,
      }),
      storage: createStorage(),
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice: jest.fn(),
      assertConfiguration: jest.fn(),
      listStoredMessages: jest.fn().mockResolvedValue([storedMessage]),
      storeMessage: jest.fn(),
    });

    const offlineRuntime = await setup(new TypeError('Failed to fetch'));
    await expect(offlineRuntime.fetchTextMessages({ conversationId: 'conversation-1' }))
      .resolves.toEqual([storedMessage]);

    const forbidden = new Error('v2_forbidden');
    forbidden.status = 403;
    const forbiddenRuntime = await setup(forbidden);
    await expect(forbiddenRuntime.fetchTextMessages({ conversationId: 'conversation-1' }))
      .rejects.toBe(forbidden);
  });

  test('starts a cached device binding offline and restores native history', async () => {
    const storage = createStorage();
    storage.setItem('pulse_e2ee_v2_qa_binding_user-a', JSON.stringify({
      deviceId: 'qa-123e4567-e89b-42d3-a456-426614174000',
      signalDeviceId: 1,
      identityVersion: 1,
    }));
    const storedMessage = {
      conversationId: 'conversation-1',
      messageId: 'message-stored',
      senderUserId: 'user-b',
      senderDeviceId: 'device-b',
      messageType: 'text',
      plaintext: 'koude start',
      createdAt: '2026-10-19T12:00:00.000Z',
    };
    const api = {
      listDevices: jest.fn().mockRejectedValue(new TypeError('Failed to fetch')),
      listMessageFeed: jest.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    };
    const registerDevice = jest.fn();
    const bindCachedDevice = jest.fn().mockResolvedValue({
      deviceId: 'qa-123e4567-e89b-42d3-a456-426614174000',
      signalDeviceId: 1,
      identityVersion: 1,
    });
    const runtime = await startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api,
      registerDevice,
      bindCachedDevice,
      storage,
      bindSocketDevice: jest.fn(),
      assertConfiguration: jest.fn(),
      listStoredMessages: jest.fn().mockResolvedValue([storedMessage]),
      storeMessage: jest.fn(),
    });

    expect(runtime.status).toBe('REGISTERED_CACHED');
    expect(api.listDevices).toHaveBeenCalledWith({ uid: 'user-a' });
    expect(registerDevice).not.toHaveBeenCalled();
    expect(bindCachedDevice).toHaveBeenCalledWith({
      userId: 'user-a',
      deviceId: 'qa-123e4567-e89b-42d3-a456-426614174000',
      signalDeviceId: 1,
      identityVersion: 1,
    });
    await expect(runtime.fetchTextMessages({ conversationId: 'conversation-1' }))
      .resolves.toEqual([storedMessage]);
  });

  test('fails closed when a cached server binding does not match native secure storage', async () => {
    const storage = createStorage();
    storage.setItem('pulse_e2ee_v2_qa_binding_user-a', JSON.stringify({
      deviceId: 'qa-active-device',
      signalDeviceId: 6,
      identityVersion: 1,
    }));
    const bindingError = new Error('e2ee_local_device_binding_failed');
    const bindCachedDevice = jest.fn().mockRejectedValue(bindingError);
    const bindSocketDevice = jest.fn();

    await expect(startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api: { listDevices: jest.fn().mockResolvedValue([{
        deviceId: 'qa-active-device',
        signalDeviceId: 6,
        identityVersion: 1,
        status: 'active',
      }]) },
      registerDevice: jest.fn(),
      bindCachedDevice,
      storage,
      bindSocketDevice,
      assertConfiguration: jest.fn(),
    })).rejects.toBe(bindingError);

    expect(bindSocketDevice).not.toHaveBeenCalled();
  });

  test('replaces a cached binding that is no longer active on the server', async () => {
    const storage = createStorage();
    storage.setItem('pulse_e2ee_v2_qa_binding_user-a', JSON.stringify({
      deviceId: 'qa-revoked-device',
      signalDeviceId: 1,
      identityVersion: 1,
    }));
    storage.setItem('pulse_e2ee_v2_qa_group_user-a_group-1_2', 'old-distribution');
    const api = {
      listDevices: jest.fn().mockResolvedValue([
        { deviceId: 'qa-revoked-device', signalDeviceId: 1, identityVersion: 1, status: 'revoked' },
        { deviceId: 'qa-other-device', signalDeviceId: 2, identityVersion: 1, status: 'revoked' },
      ]),
    };
    const registerDevice = jest.fn().mockImplementation(async ({ deviceId, signalDeviceId }) => ({
      deviceId,
      signalDeviceId,
      identityVersion: 1,
      status: 'REGISTERED',
    }));

    const runtime = await startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api,
      registerDevice,
      storage,
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice: jest.fn(),
      assertConfiguration: jest.fn(),
    });

    expect(registerDevice).toHaveBeenCalledWith(expect.objectContaining({
      deviceId: 'qa-123e4567-e89b-42d3-a456-426614174000',
      signalDeviceId: 3,
    }));
    expect(runtime).toMatchObject({
      deviceId: 'qa-123e4567-e89b-42d3-a456-426614174000',
      signalDeviceId: 3,
      status: 'REGISTERED',
    });
    expect(storage.getItem('pulse_e2ee_v2_qa_group_user-a_group-1_2')).toBeNull();
  });

  test('stores sent plaintext in native encrypted history', async () => {
    const storeMessage = jest.fn().mockResolvedValue({ stored: true });
    const sendResult = {
      messageId: 'message-sent',
      clientMessageId: 'client-sent',
      acceptedAt: '2026-10-19T13:00:00.000Z',
    };
    const sendMessage = jest.fn().mockResolvedValue(sendResult);

    const runtimeWithSend = await startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api: { listDevices: jest.fn().mockResolvedValue([]) },
      registerDevice: jest.fn().mockResolvedValue({
        deviceId: 'qa-device-a',
        signalDeviceId: 1,
      }),
      storage: createStorage(),
      randomUuid: () => '123e4567-e89b-42d3-a456-426614174000',
      bindSocketDevice: jest.fn(),
      assertConfiguration: jest.fn(),
      sendMessage,
      storeMessage,
      listStoredMessages: jest.fn(),
    });

    await expect(runtimeWithSend.sendText({
      conversationId: 'conversation-1',
      recipientUserId: 'user-b',
      plaintext: 'uitgaand bericht',
      clientMessageId: 'client-sent',
    })).resolves.toEqual(sendResult);
    expect(storeMessage).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'user-a',
      messageId: 'message-sent',
      plaintext: 'uitgaand bericht',
    }));
  });

  test('prepares, sends and catches up a group epoch through the isolated runtime', async () => {
    const storage = createStorage();
    storage.setItem('pulse_e2ee_v2_qa_binding_user-a', JSON.stringify({
      deviceId: 'qa-device-a', signalDeviceId: 1, identityVersion: 2,
    }));
    const ids = [
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      '44444444-4444-4444-8444-444444444444',
      '55555555-5555-4555-8555-555555555555',
    ];
    const distributionId = ids[3];
    const messageId = ids[4];
    const device = (deviceId, signalDeviceId) => ({
      deviceId, signalDeviceId, identityVersion: 1, registrationId: 40,
      identityKey: 'AQIDBA==',
      signedPreKey: { keyId: 1, publicKey: 'AQIDBA==', signature: 'AQIDBA==' },
      kyberPreKey: { keyId: 2, publicKey: 'AQIDBA==', signature: 'AQIDBA==' },
      oneTimePreKey: { keyId: 3, publicKey: 'AQIDBA==' },
    });
    const api = {
      claimRecipientBundles: jest.fn(({ uid }, { recipientUserId }) => Promise.resolve({
        recipientUserId,
        devices: [device(`device-${recipientUserId}`, recipientUserId === 'user-b' ? 2 : 3)],
      })),
      claimOwnDeviceBundles: jest.fn().mockResolvedValue({
        recipientUserId: 'user-a', devices: [],
      }),
      listGroupDistributions: jest.fn().mockResolvedValue([{
        conversationId: 'group-1', epoch: 3, distributionId,
      }]),
      listGroupMessages: jest.fn().mockResolvedValue([{
        conversationId: 'group-1', messageId,
      }]),
    };
    const distributeGroupKey = jest.fn().mockResolvedValue({ ok: true });
    const sendGroupMessage = jest.fn().mockResolvedValue({
      messageId, clientMessageId: messageId,
    });
    const receiveGroupKey = jest.fn().mockResolvedValue({ processed: true });
    const receiveGroupMessage = jest.fn().mockImplementation(async ({ commitPlaintext }) => {
      const message = {
        conversationId: 'group-1', messageId, senderUserId: 'user-b',
        senderDeviceId: 'device-user-b', messageType: 'text', plaintext: 'groep',
      };
      await commitPlaintext(message);
      return message;
    });
    const storeMessage = jest.fn().mockResolvedValue({ stored: true });
    const runtime = await startAndroidE2eeV2QaRuntime({
      user: { uid: 'user-a' },
      backendUrl: 'https://e2ee-qa.example.test',
      runtimeBackendUrl: 'https://e2ee-qa.example.test',
      api,
      storage,
      randomUuid: () => ids.shift(),
      bindSocketDevice: jest.fn(),
      bindCachedDevice: jest.fn().mockResolvedValue({
        deviceId: 'qa-device-a', signalDeviceId: 1, identityVersion: 2,
      }),
      assertConfiguration: jest.fn(),
      distributeGroupKey,
      sendGroupMessage,
      receiveGroupKey,
      receiveGroupMessage,
      storeMessage,
      listStoredMessages: jest.fn().mockResolvedValue([]),
    });

    const prepared = await runtime.prepareGroupEpoch({
      conversationId: 'group-1', epoch: 3, memberUserIds: ['user-a', 'user-b', 'user-c'],
    });
    expect(prepared.reused).toBe(false);
    expect(distributeGroupKey).toHaveBeenCalledWith(expect.objectContaining({
      localIdentityVersion: 2,
      recipientTargets: expect.arrayContaining([
        expect.objectContaining({ userId: 'user-b', deviceId: 'device-user-b' }),
        expect.objectContaining({ userId: 'user-c', deviceId: 'device-user-c' }),
      ]),
    }));

    await runtime.sendGroupText({
      conversationId: 'group-1', epoch: 3, plaintext: 'uitgaand', clientMessageId: messageId,
    });
    expect(sendGroupMessage).toHaveBeenCalledWith(expect.objectContaining({
      distributionId: prepared.distributionId,
      plaintext: 'uitgaand',
    }));

    await expect(runtime.fetchGroupMessages({ conversationId: 'group-1', epoch: 3 }))
      .resolves.toEqual([expect.objectContaining({ plaintext: 'groep' })]);
    expect(receiveGroupKey.mock.invocationCallOrder[0])
      .toBeLessThan(receiveGroupMessage.mock.invocationCallOrder[0]);
    expect(storeMessage).toHaveBeenCalledWith(expect.objectContaining({ plaintext: 'groep' }));
  });
});
