import { isNativePulseEnvironment } from '../lib/platform/runtime';
import { getOrCreatePushInstallationId } from './pushInstallation';

function logInfo(...args) {
  console.info('[Pulse][Push]', ...args);
}

function logWarn(...args) {
  console.warn('[Pulse][Push]', ...args);
}

async function postToken({ backendUrl, authHeader, uid, token, transport }) {
  if (!backendUrl || !authHeader?.Authorization || !uid || !token) return false;

  try {
    const response = await fetch(`${backendUrl}/api/fcm-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({
        uid,
        token,
        installationId: getOrCreatePushInstallationId(),
        transport,
        platform: isNativePulseEnvironment() ? 'android' : 'web',
      }),
    });

    if (!response.ok) {
      logWarn('Token registratie mislukt met status', response.status);
      return false;
    }

    return true;
  } catch (error) {
    logWarn('Token registratie request fout:', error?.message || error);
    return false;
  }
}

async function registerWebPush({ messaging, vapidKey, backendUrl, authHeader, uid }) {
  if (!messaging || typeof window === 'undefined' || typeof Notification === 'undefined') {
    return null;
  }

  if (!vapidKey || !navigator.serviceWorker) {
    logWarn('Web push overgeslagen: VAPID key of serviceWorker ontbreekt.');
    return null;
  }

  const permission = Notification.permission === 'granted'
    ? 'granted'
    : await Notification.requestPermission();

  if (permission !== 'granted') {
    logInfo('Web notificatie-toestemming niet verleend:', permission);
    return null;
  }

  const { getToken } = await import('firebase/messaging');
  const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: swReg,
  });

  if (!token) {
    logWarn('Web FCM token leeg ontvangen.');
    return null;
  }

  await postToken({ backendUrl, authHeader, uid, token, transport: 'fcm_web' });
  logInfo('Web FCM token geregistreerd.');
  return { token, transport: 'fcm_web' };
}

async function registerNativePush({ onOpenConversation, onOpenSystemChat }) {
  const [{ Capacitor }, { PushNotifications }] = await Promise.all([
    import('@capacitor/core'),
    import('@capacitor/push-notifications'),
  ]);

  if (!Capacitor.isNativePlatform()) return null;

  const listeners = [];
  const clearDeliveredNotifications = () => {
    // Android launchers derive their app-icon counter from notifications that
    // are still in the system tray. Zodra Pulse weer zichtbaar is, zijn die
    // meldingen niet langer een goede indicatie van ongelezen activiteit.
    PushNotifications.removeAllDeliveredNotifications().catch((error) => {
      logWarn('Afgeleverde Android-meldingen opruimen mislukt:', error?.message || error);
    });
  };
  const clearOnForeground = () => {
    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      clearDeliveredNotifications();
    }
  };

  const addListener = async (eventName, callback) => {
    const handle = await PushNotifications.addListener(eventName, callback);
    listeners.push(handle);
  };

  await addListener('registration', ({ value }) => {
    if (!value) return;
    logInfo('Native push token ontvangen; native registrar synchroniseert het apparaat.');
  });

  await addListener('registrationError', (error) => {
    logWarn('Native push registratie fout:', error?.error || error);
  });

  await addListener('pushNotificationReceived', (notification) => {
    logInfo('Push ontvangen (foreground):', notification?.id || 'no-id');
  });

  await addListener('pushNotificationActionPerformed', (event) => {
    routeNativePushAction({
      data: event?.notification?.data,
      onOpenConversation,
      onOpenSystemChat,
    });
  });

  const permission = await PushNotifications.checkPermissions();
  if (permission.receive !== 'granted') {
    const requestResult = await PushNotifications.requestPermissions();
    if (requestResult.receive !== 'granted') {
      logInfo('Native push toestemming geweigerd.');
      return {
        cleanup: async () => {
          await Promise.all(listeners.map((handle) => handle?.remove?.() || Promise.resolve()));
        },
      };
    }
  }

  await PushNotifications.createChannel({
    id: 'pulse_messages',
    name: 'Pulse berichten',
    description: 'Meldingen voor nieuwe chatberichten',
    importance: 5,
    visibility: 1,
    sound: 'default',
  }).catch(() => {});

  // Een heropende Capacitor WebView hervat vanuit de achtergrond zonder dat
  // Android de eerder bezorgde FCM-notificaties automatisch verwijdert.
  // Ruim ze bij zowel de eerste start als elke foreground-transitie op, zodat
  // de teller op het Pulse-appicoon niet achterblijft.
  clearOnForeground();
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', clearOnForeground);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', clearOnForeground);
  }

  await PushNotifications.register();

  return {
    cleanup: async () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', clearOnForeground);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', clearOnForeground);
      }
      await Promise.all(listeners.map((handle) => handle?.remove?.() || Promise.resolve()));
    },
  };
}

export function routeNativePushAction({ data, onOpenConversation, onOpenSystemChat }) {
  if (data?.open === 'pulse_system_chat' && typeof onOpenSystemChat === 'function') {
    onOpenSystemChat();
    return 'pulse_system_chat';
  }
  const convId = typeof data?.convId === 'string' ? data.convId.trim() : '';
  if (convId && typeof onOpenConversation === 'function') {
    onOpenConversation(convId);
    return 'conversation';
  }
  return null;
}

export async function setupPulsePushNotifications({
  messaging,
  vapidKey,
  backendUrl,
  authHeader,
  uid,
  onOpenConversation,
  onOpenSystemChat,
}) {
  if (!uid || !authHeader?.Authorization) return () => {};

  if (isNativePulseEnvironment()) {
    try {
      // Pulse Preview deliberately has no Firebase configuration: it is a
      // separate, USB-only debug application that loads its web UI from the
      // local development server. Calling the native Capacitor push plugin in
      // that variant would make FirebaseMessaging throw and terminate the
      // whole app. Production builds do not have a localhost server URL and
      // therefore retain their normal native push registration.
      const { Capacitor } = await import('@capacitor/core');
      const nativeServerUrl = typeof Capacitor.getServerUrl === 'function'
        ? Capacitor.getServerUrl()
        : '';
      if (/^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(nativeServerUrl || '')) {
        logInfo('Native push overgeslagen in USB Pulse Preview.');
        return () => {};
      }

      const nativeSetup = await registerNativePush({ onOpenConversation, onOpenSystemChat });
      return async () => {
        await nativeSetup?.cleanup?.();
      };
    } catch (error) {
      logWarn('Native push setup mislukt, fallback naar web push:', error?.message || error);
    }
  }

  try {
    await registerWebPush({ messaging, vapidKey, backendUrl, authHeader, uid });
  } catch (error) {
    logWarn('Web push setup mislukt:', error?.message || error);
  }

  return () => {};
}
