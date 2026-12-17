import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { apiFetch, getAccessToken } from '@/services/auth';

let listenersReady = false;
let currentToken: string | null = null;
let actionHandler: PushActionHandler | undefined;

type PushActionHandler = (data: Record<string, unknown>) => void;

export async function initializePushNotifications(
  onAction?: PushActionHandler,
): Promise<boolean> {
  actionHandler = onAction;
  // Las notificaciones push solo funcionan en Android e iOS.
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  const platform = Capacitor.getPlatform();

  if (platform !== 'android' && platform !== 'ios') {
    return false;
  }

  try {
    // Crear el canal predeterminado de Android.
    if (platform === 'android') {
      await PushNotifications.createChannel({
        id: 'hub_default',
        name: 'Notificaciones del Hub',
        description: 'Notificaciones de ProDev Hub',
        importance: 4,
        visibility: 1,
      });
    }

    // Registrar los listeners antes de solicitar el registro FCM.
    if (!listenersReady) {
      await PushNotifications.addListener('registration', async (token) => {
        const previousToken = currentToken;
        currentToken = token.value;

        try {
          await apiFetch('/push/devices', {
            method: 'POST',
            body: JSON.stringify({
              token: token.value,
              platform,
              ...(previousToken && previousToken !== token.value
                ? { previousToken }
                : {}),
            }),
          });

          console.info('[Push] Dispositivo registrado correctamente.');
        } catch (error) {
          console.error('[Push] Error registrando dispositivo:', error);
        }
      });

      await PushNotifications.addListener('registrationError', (error) => {
        console.error('[Push] Error de registro FCM:', error);
      });

      await PushNotifications.addListener(
        'pushNotificationActionPerformed',
        (action) => {
          actionHandler?.(action.notification.data ?? {});
        },
      );

      await PushNotifications.addListener(
        'pushNotificationReceived',
        (notification) => {
          console.info('[Push] Notificación recibida:', notification.title);
        },
      );

      listenersReady = true;
    }

    // Comprobar y solicitar permisos.
    let permission = await PushNotifications.checkPermissions();

    if (permission.receive !== 'granted') {
      permission = await PushNotifications.requestPermissions();
    }

    if (permission.receive !== 'granted') {
      console.info('[Push] El usuario no concedió permisos.');
      return false;
    }

    // Solicitar el registro del dispositivo en FCM.
    await PushNotifications.register();

    return true;
  } catch (error) {
    console.error('[Push] No se pudo inicializar:', error);
    return false;
  }
}


