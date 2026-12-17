import { Platform } from 'react-native';
import notifee, { AndroidImportance, AndroidVisibility, TriggerType } from '@notifee/react-native';

// Timer de descanso na tela de bloqueio (Android).
// Uma notificação fixa com cronômetro regressivo nativo, que segue contando com o celular bloqueado,
// e um aviso agendado para o fim do descanso. Só mostra o que o treino já sabe: nada é salvo ou enviado.

const CANAL = 'descanso';
const ID_ATIVO = 'descanso-ativo';
const ID_FIM = 'descanso-fim';

let canalCriado = false;

async function garantirCanal() {
  if (canalCriado) return;
  await notifee.createChannel({ id: CANAL, name: 'Descanso entre séries', importance: AndroidImportance.DEFAULT, vibration: true });
  canalCriado = true;
}

// Pede permissão de notificação (Android 13+). Chame uma vez, ao iniciar o primeiro descanso.
export async function pedirPermissaoDescanso(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const { authorizationStatus } = await notifee.requestPermission();
  return authorizationStatus >= 1; // AUTHORIZED ou PROVISIONAL
}

export async function iniciarDescanso(fimMs: number, proximaSerie: string) {
  if (Platform.OS !== 'android') return;
  await garantirCanal();
  await notifee.displayNotification({
    id: ID_ATIVO,
    title: 'Descanso',
    body: proximaSerie,
    android: {
      channelId: CANAL,
      ongoing: true,
      onlyAlertOnce: true,
      autoCancel: false,
      showChronometer: true,
      chronometerDirection: 'down',
      timestamp: fimMs,
      visibility: AndroidVisibility.PUBLIC,
      pressAction: { id: 'default' },
    },
  });
  // Aviso no fim do descanso, mesmo com o app em segundo plano.
  await notifee.cancelTriggerNotification(ID_FIM);
  if (fimMs > Date.now()) {
    await notifee.createTriggerNotification(
      {
        id: ID_FIM,
        title: 'Descanso acabou',
        body: `Hora da próxima série: ${proximaSerie}`,
        android: { channelId: CANAL, visibility: AndroidVisibility.PUBLIC, pressAction: { id: 'default' } },
      },
      { type: TriggerType.TIMESTAMP, timestamp: fimMs },
    );
  }
}

export async function cancelarDescanso() {
  if (Platform.OS !== 'android') return;
  await notifee.cancelNotification(ID_ATIVO);
  await notifee.cancelTriggerNotification(ID_FIM);
}
