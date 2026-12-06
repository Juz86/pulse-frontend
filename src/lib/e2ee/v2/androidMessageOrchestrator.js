import {
  decryptNativeE2eeV2Text,
  encryptNativeE2eeV2Text,
  getNativeE2eeV2Status,
  invalidateNativeE2eeV2RemoteDevice,
  listNativeE2eeV2SessionDevices,
} from './nativeAndroidProvider';
import { v2ApiClient } from './v2ApiClient';

function requireReleasedProvider(status, errorCode = 'v2_native_provider_not_released') {
  if (status?.providerAvailable !== true || status?.privateMaterialExportable !== false) {
    throw new Error(errorCode);
  }
}

function createUuid() {
  const value = window.crypto?.randomUUID?.();
  if (!value) throw new Error('v2_secure_uuid_unavailable');
  return value;
}

function publicBundle(device) {
  return {
    registrationId: device.registrationId,
    signalDeviceId: device.signalDeviceId,
    identityKey: device.identityKey,
    identityVersion: device.identityVersion,
    signedPreKey: device.signedPreKey,
    kyberPreKey: device.kyberPreKey,
    oneTimePreKey: device.oneTimePreKey,
  };
}

function targetKey(target) {
  return `${target.userId}\u0000${target.deviceId}`;
}

function claimedTargets(claim) {
  return (claim?.devices || []).map((device) => ({
    userId: claim.recipientUserId,
    deviceId: device.deviceId,
    signalDeviceId: device.signalDeviceId,
    identityVersion: device.identityVersion,
    bundle: publicBundle(device),
  }));
}

function sessionTargets(userId, response) {
  return (response?.devices || []).map((device) => ({
    userId,
    deviceId: device.deviceId,
    signalDeviceId: device.signalDeviceId,
    identityVersion: device.identityVersion,
    bundle: null,
  }));
}

function ensureUniqueTargets(targets) {
  const seen = new Set();
  targets.forEach((target) => {
    const key = targetKey(target);
    if (seen.has(key)) throw new Error('v2_duplicate_target_device');
    seen.add(key);
  });
  return targets;
}

async function claimAllTargets({
  user,
  conversationId,
  recipientUserId,
  localDeviceId,
  api,
  nextUuid,
}) {
  const [recipientClaim, ownClaim] = await Promise.all([
    api.claimRecipientBundles(user, {
      conversationId,
      recipientUserId,
      requesterDeviceId: localDeviceId,
      claimId: nextUuid(),
    }),
    api.claimOwnDeviceBundles(user, {
      conversationId,
      requesterDeviceId: localDeviceId,
      claimId: nextUuid(),
    }),
  ]);
  return ensureUniqueTargets([
    ...claimedTargets(recipientClaim),
    ...claimedTargets(ownClaim),
  ]);
}

async function encryptTargets({
  user,
  localSignalDeviceId,
  plaintext,
  contentVersion,
  targets,
  existingEnvelopes = new Map(),
  encryptText,
  operationIdForTarget,
}) {
  const envelopes = [];
  for (const target of targets) {
    const key = targetKey(target);
    const existing = existingEnvelopes.get(key);
    if (existing) {
      if (existing.signalDeviceId !== target.signalDeviceId) {
        throw new Error('v2_remote_device_mapping_changed');
      }
      if (existing.identityVersion !== target.identityVersion) {
        throw new Error('v2_remote_identity_version_changed');
      }
      envelopes.push(existing.envelope);
      continue;
    }
    const encrypted = await encryptText({
      operationId: operationIdForTarget(target),
      userId: user.uid,
      localSignalDeviceId,
      remoteUserId: target.userId,
      remoteDeviceId: target.deviceId,
      remoteSignalDeviceId: target.signalDeviceId,
      remoteIdentityVersion: target.identityVersion,
      plaintext,
      ...(target.bundle ? { remoteBundle: target.bundle } : {}),
    });
    envelopes.push({
      recipientUserId: target.userId,
      recipientDeviceId: target.deviceId,
      envelopeType: encrypted.envelopeType,
      ciphertext: encrypted.ciphertext,
    });
  }
  return envelopes;
}

function envelopeMap(targets, envelopes) {
  return new Map(targets.map((target, index) => [targetKey(target), {
    signalDeviceId: target.signalDeviceId,
    identityVersion: target.identityVersion,
    envelope: envelopes[index],
  }]));
}

async function rebuildCachedTargets({
  user,
  localSignalDeviceId,
  previousTargets,
  currentTargets,
  invalidateRemoteDevice,
}) {
  const currentByDevice = new Map(
    currentTargets.map(target => [targetKey(target), target])
  );

  for (const previous of previousTargets) {
    const current = currentByDevice.get(targetKey(previous));
    if (current && (
      current.signalDeviceId !== previous.signalDeviceId
      || current.identityVersion !== previous.identityVersion
    )) {
      throw new Error('v2_remote_identity_changed');
    }
    await invalidateRemoteDevice({
      userId: user.uid,
      localSignalDeviceId,
      remoteUserId: previous.userId,
      remoteDeviceId: previous.deviceId,
      remoteSignalDeviceId: previous.signalDeviceId,
      remoteIdentityVersion: previous.identityVersion,
      revoked: !current,
    });
  }
}

export async function sendAndroidE2eeV2Text({
  user,
  localDeviceId,
  localSignalDeviceId,
  conversationId,
  recipientUserId,
  plaintext,
  contentVersion,
  clientMessageId,
  api = v2ApiClient,
  getStatus = getNativeE2eeV2Status,
  listSessionDevices = listNativeE2eeV2SessionDevices,
  encryptText = encryptNativeE2eeV2Text,
  invalidateRemoteDevice = invalidateNativeE2eeV2RemoteDevice,
  nextUuid = createUuid,
  providerUnavailableCode,
  persistCiphertextOutbox,
  removeCiphertextOutbox,
} = {}) {
  if (!user?.uid) throw new Error('v2_auth_required');
  if (!plaintext) throw new Error('v2_plaintext_required');
  requireReleasedProvider(await getStatus(), providerUnavailableCode);

  const [recipientSessions, ownSessions] = await Promise.all([
    listSessionDevices({
      userId: user.uid,
      localSignalDeviceId,
      remoteUserId: recipientUserId,
    }),
    listSessionDevices({
      userId: user.uid,
      localSignalDeviceId,
      remoteUserId: user.uid,
    }),
  ]);
  let targets = ensureUniqueTargets([
    ...sessionTargets(recipientUserId, recipientSessions),
    ...sessionTargets(user.uid, ownSessions),
  ]);
  let claimed = false;
  let repairedEncryptionFailure = false;
  if (!targets.some((target) => target.userId === recipientUserId)) {
    targets = await claimAllTargets({
      user,
      conversationId,
      recipientUserId,
      localDeviceId,
      api,
      nextUuid,
    });
    claimed = true;
  }

  const messageId = clientMessageId || nextUuid();
  const operationIdForTarget = (target) => [
    'send',
    messageId,
    target.userId,
    target.deviceId,
  ].join(':');
  let envelopes;
  try {
    envelopes = await encryptTargets({
      user,
      localSignalDeviceId,
      plaintext,
      targets,
      encryptText,
      operationIdForTarget,
    });
  } catch (error) {
    // Native failures expose only stable protocol codes. Logging them here
    // lets Android QA distinguish a recoverable session rebuild from a real
    // device-identity change without exposing message contents or key data.
    console.warn('[Pulse E2EE] encrypt failed', {
      code: error?.code || null,
      detailCode: error?.detailCode || null,
      nativeCode: error?.cause?.code || null,
    });
    if (repairedEncryptionFailure || error?.code !== 'e2ee_encrypt_failed') throw error;
    const previousTargets = targets;
    targets = await claimAllTargets({
      user,
      conversationId,
      recipientUserId,
      localDeviceId,
      api,
      nextUuid,
    });
    await rebuildCachedTargets({
      user,
      localSignalDeviceId,
      previousTargets,
      currentTargets: targets,
      invalidateRemoteDevice,
    });
    envelopes = await encryptTargets({
      user,
      localSignalDeviceId,
      plaintext,
      targets,
      encryptText,
      operationIdForTarget,
    });
    repairedEncryptionFailure = true;
  }

  const send = async () => {
    const message = {
      conversationId,
      clientMessageId: messageId,
      senderDeviceId: localDeviceId,
      messageType: 'text',
      ...(contentVersion ? { contentVersion } : {}),
      recipientEnvelopes: envelopes,
    };
    const expectedRecipientDevices = targets.map((target) => ({
      userId: target.userId,
      deviceId: target.deviceId,
    }));
    await persistCiphertextOutbox?.({
      clientMessageId: messageId,
      message,
      expectedRecipientDevices,
    });
    const result = await api.sendMessage(user, message, expectedRecipientDevices);
    await removeCiphertextOutbox?.({ clientMessageId: messageId });
    return result;
  };

  try {
    return await send();
  } catch (error) {
    if (claimed || error?.code !== 'v2_recipient_set_mismatch') throw error;
    const previous = envelopeMap(targets, envelopes);
    targets = await claimAllTargets({
      user,
      conversationId,
      recipientUserId,
      localDeviceId,
      api,
      nextUuid,
    });
    envelopes = await encryptTargets({
      user,
      localSignalDeviceId,
      plaintext,
      targets,
      existingEnvelopes: previous,
      encryptText,
      operationIdForTarget,
    });
    return send();
  }
}

export async function receiveAndroidE2eeV2Text({
  user,
  localDeviceId,
  localSignalDeviceId,
  conversationId,
  messageId,
  api = v2ApiClient,
  getStatus = getNativeE2eeV2Status,
  decryptText = decryptNativeE2eeV2Text,
  providerUnavailableCode,
} = {}) {
  if (!user?.uid) throw new Error('v2_auth_required');
  requireReleasedProvider(await getStatus(), providerUnavailableCode);
  const envelope = await api.fetchEnvelope(user, {
    conversationId,
    messageId,
    deviceId: localDeviceId,
  });
  const decrypted = await decryptText({
    operationId: `receive:${conversationId}:${messageId}`,
    userId: user.uid,
    localSignalDeviceId,
    remoteUserId: envelope.senderUserId,
    remoteDeviceId: envelope.senderDeviceId,
    remoteSignalDeviceId: envelope.senderSignalDeviceId,
    remoteIdentityVersion: envelope.senderIdentityVersion,
    envelopeType: envelope.envelopeType,
    ciphertext: envelope.ciphertext,
  });
  return {
    ...envelope,
    plaintext: decrypted.plaintext,
  };
}
