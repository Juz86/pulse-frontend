import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNativePulseEnvironment } from '../lib/platform/runtime';

const PulseNavigation = registerPlugin('PulseNavigation');

function isAndroidNative() {
  if (!isNativePulseEnvironment()) return false;
  try {
    return Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function setNativeChatBackEnabled(enabled) {
  if (!isAndroidNative()) return;
  try {
    await PulseNavigation.setBackNavigationEnabled({ enabled: Boolean(enabled) });
  } catch {
    // Browser navigation does not use the Android shell.
  }
}

export async function addNativeChatBackListener(callback) {
  if (!isAndroidNative() || typeof callback !== 'function') return { remove: async () => {} };
  try {
    return await PulseNavigation.addListener('backButton', callback);
  } catch {
    return { remove: async () => {} };
  }
}

export async function getNativeSystemBarOverlap() {
  if (!isAndroidNative()) return null;
  try {
    const result = await PulseNavigation.getSystemBarOverlap();
    const top = Number(result?.top);
    const bottom = Number(result?.bottom);
    const right = result?.right == null ? NaN : Number(result.right);
    return Number.isFinite(top) && Number.isFinite(bottom)
      ? { top: Math.max(0, top), bottom: Math.max(0, bottom), ...(Number.isFinite(right) ? { right: Math.max(0, right) } : {}) }
      : null;
  } catch {
    return null;
  }
}

export async function setNativeSystemBars({
  statusBarColor,
  navigationBarColor,
  lightStatusIcons = false,
  lightNavigationIcons = false,
} = {}) {
  if (!isAndroidNative()) return;
  try {
    await PulseNavigation.setSystemBars({
      statusBarColor,
      navigationBarColor,
      lightStatusIcons,
      lightNavigationIcons,
    });
  } catch {
    // Browsers do not expose Android system bars.
  }
}

export async function resetNativeSystemBars() {
  if (!isAndroidNative()) return;
  try {
    await PulseNavigation.resetSystemBars();
  } catch {
    // Browsers do not expose Android system bars.
  }
}
