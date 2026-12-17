import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
} from '@capacitor/local-notifications';

export async function sendTestNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Las notificaciones locales requieren una plataforma nativa.');
  }

  let permission = await LocalNotifications.checkPermissions();

  if (permission.display !== 'granted') {
    permission = await LocalNotifications.requestPermissions();
  }

  if (permission.display !== 'granted') {
    throw new Error('No se concedió permiso para mostrar notificaciones.');
  }

  await LocalNotifications.schedule({
    notifications: [
      {
        id: 1001,
        title: 'ProDev Hub',
        body: '¡Las notificaciones de tu dispositivo están funcionando correctamente!',
        channelId: 'hub_default',
        schedule: { at: new Date(Date.now() + 3000) },
        extra: {
          type: 'test',
          source: 'local',
        },
      },
    ],
  });

  console.info('[Local Notifications] Prueba programada correctamente.');
}
