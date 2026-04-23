import * as FileSystem from 'expo-file-system';
import Constants from 'expo-constants';

/**
 * BlobService — uploads files to Vercel Blob storage.
 *
 * Requires env var: EXPO_PUBLIC_VERCEL_BLOB_TOKEN
 */
export const blobService = {
  /**
   * Upload a local file to Vercel Blob.
   * @param localUri   - absolute local file path (expo-file-system URI)
   * @param fileName   - original file name (used in the blob key)
   * @param documentId - document id (used in the blob key to ensure uniqueness)
   * @returns          - public remote URL of the uploaded blob
   */
  async uploadToVercelBlob(
    localUri: string,
    fileName: string,
    documentId: string
  ): Promise<string> {
    const token =
      Constants.expoConfig?.extra?.VERCEL_DOCUMENT_BLOB_READ_WRITE_TOKEN ||
      process.env.EXPO_PUBLIC_VERCEL_DOCUMENT_BLOB_READ_WRITE_TOKEN;

    if (!token) {
      throw new Error(
        'Missing Vercel Blob token. Set EXPO_PUBLIC_VERCEL_BLOB_TOKEN in .env.local'
      );
    }

    // Read file as base64 using the new SDK 54 File API
    const base64 = await new FileSystem.File(localUri).base64();

    // Derive MIME type from extension
    const ext = fileName.split('.').pop()?.toLowerCase() ?? 'bin';
    const mimeMap: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      pdf: 'application/pdf',
    };
    const contentType = mimeMap[ext] ?? 'application/octet-stream';

    // Convert base64 to binary string for fetch body
    const blobKey = `documents/${documentId}_${fileName}`;
    const url = `https://blob.vercel-storage.com/${blobKey}`;

    // Vercel Blob PUT upload
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': contentType,
        'x-content-type': contentType,
        'cache-control': 'public, max-age=31536000, immutable',
      },
      body: base64ToUint8Array(base64),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Vercel Blob upload failed (${response.status}): ${errText}`);
    }

    const json = await response.json();
    if (!json.url) {
      throw new Error('Vercel Blob response missing url field');
    }

    return json.url as string;
  },
};

/**
 * Convert a base64 string to Uint8Array for fetch body.
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}
