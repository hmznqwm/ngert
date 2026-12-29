import * as FileSystem from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export async function previewPdfFile(localPdfUri: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  if (Platform.OS === 'android') {
    const contentUri = await FileSystem.getContentUriAsync(localPdfUri);
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      flags: 1,
      type: 'application/pdf',
    });
    return;
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Penampil PDF tidak tersedia di perangkat ini');
  }
  await Sharing.shareAsync(localPdfUri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Lihat surat PDF',
    UTI: 'com.adobe.pdf',
  });
}

export async function sharePdfFile(localPdfUri: string, _filename: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Fitur bagikan tidak tersedia di perangkat ini');
  }
  await Sharing.shareAsync(localPdfUri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Bagikan surat PDF ke WhatsApp',
    UTI: 'com.adobe.pdf',
  });
}
