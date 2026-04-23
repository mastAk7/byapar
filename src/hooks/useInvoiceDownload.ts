import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useToast } from '../context/ToastContext';
import { apiService } from '../services/apiService';

export interface ShareModalData {
  url: string;
  filename: string;
}

const DOWNLOAD_FOLDER_KEY = 'invoice_download_folder_uri';

/**
 * Saves a cached PDF to the user's chosen Downloads folder via SAF.
 * Returns the destination content:// URI on success, or null on cancel/failure.
 * - First call: shows folder picker (user picks Downloads once).
 * - Every subsequent call: writes silently, no picker shown.
 * - If permission revoked: shows picker once more.
 */
async function saveToDownloads(cacheUri: string, filename: string): Promise<string | null> {
  let folderUri: string | null = null;
  try { folderUri = await AsyncStorage.getItem(DOWNLOAD_FOLDER_KEY); } catch {}

  const write = async (dir: string): Promise<string> => {
    const dest = await FileSystem.StorageAccessFramework.createFileAsync(
      dir, filename, 'application/pdf',
    );
    const base64 = await FileSystem.readAsStringAsync(cacheUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    await FileSystem.writeAsStringAsync(dest, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return dest;
  };

  // Already have a saved folder — write silently
  if (folderUri) {
    try {
      return await write(folderUri);
    } catch {
      // Permission revoked — fall through to re-request
      try { await AsyncStorage.removeItem(DOWNLOAD_FOLDER_KEY); } catch {}
    }
  }

  // First time (or revoked): explain once, then show picker
  return new Promise((resolve) => {
    Alert.alert(
      'Save to Downloads',
      'Select your Downloads folder once. All future invoices will save there automatically.',
      [
        {
          text: 'Choose Folder',
          onPress: async () => {
            try {
              const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
              if (!perm.granted) { resolve(null); return; }
              try { await AsyncStorage.setItem(DOWNLOAD_FOLDER_KEY, perm.directoryUri); } catch {}
              const dest = await write(perm.directoryUri);
              resolve(dest);
            } catch (err: any) {
              console.error('[saveToDownloads] write error:', err);
              Alert.alert('Save Error', err?.message ?? 'Could not save file.');
              resolve(null);
            }
          },
        },
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
      ],
    );
  });
}

export function useInvoiceDownload() {
  const { showToast } = useToast();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [shareModalData, setShareModalData] = useState<ShareModalData | null>(null);

  const businessIdRef = useRef<number | null>(null);

  useEffect(() => {
    apiService.getUser().then(({ data, error }) => {
      if (!error && data?.associated_businesses?.length > 0) {
        businessIdRef.current = data.associated_businesses[0].id;
      } else if (error) {
        console.warn('[useInvoiceDownload] could not fetch businessId:', error);
      }
    });
  }, []);

  const fetchInvoice = useCallback(async (
    billId: string,
  ): Promise<{ url: string; filename: string } | null> => {
    const bId = businessIdRef.current;
    if (!bId) {
      Alert.alert('Not ready', 'Business info not loaded yet. Please try again.');
      return null;
    }

    const { data, error } = await apiService.generateInvoice(bId, billId);
    if (error) {
      console.error('[useInvoiceDownload] API error:', error);
      Alert.alert('Invoice Error', `Failed to generate invoice:\n${error}`);
      return null;
    }
    if (!data?.url) {
      console.error('[useInvoiceDownload] no URL in response:', JSON.stringify(data));
      Alert.alert('Invoice Error', 'Backend returned no URL. Please try again.');
      return null;
    }
    return { url: data.url, filename: data.filename ?? `invoice-${billId}.pdf` };
  }, []);

  // Download PDF → save to Downloads → show tappable "Open" toast
  const downloadInvoice = useCallback(async (billId: string) => {
    setDownloadingId(billId);
    try {
      const invoice = await fetchInvoice(billId);
      if (!invoice) return;

      const cacheUri = `${FileSystem.cacheDirectory}${invoice.filename}`;
      const result = await FileSystem.downloadAsync(invoice.url, cacheUri);

      if (result.status !== 200) {
        Alert.alert('Download Error', `Server returned status ${result.status}.`);
        return;
      }

      const destUri = await saveToDownloads(result.uri, invoice.filename);
      if (!destUri) return;

      // Tappable toast — tap "OPEN" to open the PDF directly
      showToast(
        `${invoice.filename} downloaded`,
        'success',
        6000,
        {
          label: 'OPEN',
          onPress: () => Linking.openURL(invoice.url).catch(console.error),
        },
      );
    } catch (err: any) {
      console.error('[useInvoiceDownload] download error:', err);
      Alert.alert('Download Error', err?.message ?? 'Could not download invoice.');
    } finally {
      setDownloadingId(null);
    }
  }, [fetchInvoice, showToast]);

  // Share: show URL modal with copy / open in browser
  const shareInvoice = useCallback(async (billId: string) => {
    setSharingId(billId);
    try {
      const invoice = await fetchInvoice(billId);
      if (!invoice) return;
      setShareModalData({ url: invoice.url, filename: invoice.filename });
    } catch (err: any) {
      console.error('[useInvoiceDownload] share error:', err);
      Alert.alert('Error', err?.message ?? 'Could not get invoice link.');
    } finally {
      setSharingId(null);
    }
  }, [fetchInvoice]);

  const dismissShareModal = useCallback(() => setShareModalData(null), []);

  return { downloadingId, sharingId, downloadInvoice, shareInvoice, shareModalData, dismissShareModal };
}
