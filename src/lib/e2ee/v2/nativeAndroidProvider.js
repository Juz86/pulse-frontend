import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNativePulseEnvironment } from '../../platform/runtime';

const PulseE2eeV2 = registerPlugin('PulseE2eeV2');

function requireAndroidProvider() {
  if (!isNativePulseEnvironment() || Capacitor.getPlatform() !== 'android') {
    const error = new Error('e2ee_native_provider_unavailable');
    error.code = 'e2ee_native_provider_unavailable';
    throw error;
  }
}

export async function getNativeE2eeV2Status() {
  if (!isNativePulseEnvironment() || Capacitor.getPlatform() !== 'android') {
    return {
      providerAvailable: false,
      provider: 'unavailable',
      privateMaterialExportable: false,
    };
  }
  return PulseE2eeV2.getStatus();
}

export async function bootstrapNativeE2eeV2Device(options) {
  requireAndroidProvider();
  return PulseE2eeV2.bootstrapDevice(options);
}

export async function bindNativeE2eeV2LocalDeviceRegistration(options) {
  requireAndroidProvider();
  return PulseE2eeV2.bindLocalDeviceRegistration(options);
}

export async function encryptNativeE2eeV2Text(options) {
  requireAndroidProvider();
  try {
    return await PulseE2eeV2.encryptText(options);
  } catch (error) {
    const normalized = new Error('e2ee_encrypt_failed');
    normalized.code = 'e2ee_encrypt_failed';
    // Capacitor exposes the plugin's public error code as `code` and the
    // native, non-sensitive cause as `message`. Keep that cause available to
    // the session-recovery layer without ever retaining plaintext or keys.
    normalized.detailCode = error?.code && error.code !== 'e2ee_encrypt_failed'
      ? error.code
      : (/^e2ee_[a-z0-9_]+$/i.test(String(error?.message || ''))
        ? error.message
        : null);
    normalized.cause = error;
    throw normalized;
  }
}

export async function decryptNativeE2eeV2Text(options) {
  requireAndroidProvider();
  return PulseE2eeV2.decryptText(options);
}

export async function createNativeE2eeV2GroupSenderKeyDistribution(options) {
  requireAndroidProvider();
  return PulseE2eeV2.createGroupSenderKeyDistribution(options);
}

export async function processNativeE2eeV2GroupSenderKeyDistribution(options) {
  requireAndroidProvider();
  return PulseE2eeV2.processGroupSenderKeyDistribution(options);
}

export async function encryptNativeE2eeV2GroupText(options) {
  requireAndroidProvider();
  return PulseE2eeV2.encryptGroupText(options);
}

export async function decryptNativeE2eeV2GroupText(options) {
  requireAndroidProvider();
  return PulseE2eeV2.decryptGroupText(options);
}

export async function invalidateNativeE2eeV2GroupSenderKey(options) {
  requireAndroidProvider();
  return PulseE2eeV2.invalidateGroupSenderKey(options);
}

export async function signNativeE2eeV2CallIdentityBinding(options) {
  requireAndroidProvider();
  return PulseE2eeV2.signCallIdentityBinding(options);
}

export async function verifyNativeE2eeV2CallIdentityBinding(options) {
  requireAndroidProvider();
  return PulseE2eeV2.verifyCallIdentityBinding(options);
}

export async function listNativeE2eeV2SessionDevices(options) {
  requireAndroidProvider();
  return PulseE2eeV2.listSessionDevices(options);
}

export async function invalidateNativeE2eeV2RemoteDevice(options) {
  requireAndroidProvider();
  return PulseE2eeV2.invalidateRemoteDevice(options);
}

export async function storeNativeE2eeV2TextMessage(options) {
  requireAndroidProvider();
  return PulseE2eeV2.storeTextMessage(options);
}

export async function listNativeE2eeV2TextMessages(options) {
  requireAndroidProvider();
  const result = await PulseE2eeV2.listTextMessages(options);
  return Array.isArray(result?.messages) ? result.messages : [];
}

export async function clearNativeE2eeV2TextMessageHistory(options) {
  requireAndroidProvider();
  return PulseE2eeV2.clearTextMessageHistory(options);
}

export async function removeNativeE2eeV2TextMessage(options) {
  requireAndroidProvider();
  return PulseE2eeV2.removeTextMessage(options);
}

export async function clearNativeE2eeV2UserState(userId) {
  requireAndroidProvider();
  return PulseE2eeV2.clearUserState({ userId });
}
