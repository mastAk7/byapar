import * as FileSystem from 'expo-file-system';

/**
 * Documents subdirectory relative to the app's document directory (Paths.document).
 * All user documents are stored here.
 */
const DOC_SUBDIR = 'documents/';

/**
 * Returns the absolute path to the app's documents directory on the current device.
 * Android: /data/user/0/<bundle>/files/documents/
 * iOS:     /var/mobile/Containers/Data/Application/<UUID>/Documents/documents/
 */
export function getDocumentsDir(): string {
  return `${FileSystem.Paths.document.uri}${DOC_SUBDIR}`;
}

/**
 * Convert an absolute local file path to a device-agnostic relative path.
 *
 * Examples:
 *   "/data/user/0/com.byapar/files/documents/doc-123_photo.jpg"
 *   → "documents/doc-123_photo.jpg"
 *
 * If the input is already relative (no leading "/" or "file://"), it is
 * returned unchanged so this function is safe to call multiple times.
 */
export function toRelativePath(absolutePath: string): string {
  const base = FileSystem.Paths.document.uri ?? '';

  if (absolutePath.startsWith(base)) {
    return absolutePath.slice(base.length); // e.g. "documents/doc-123_photo.jpg"
  }

  // Already relative — return as-is
  return absolutePath;
}

/**
 * Resolve a stored relative path to an absolute path for the current device.
 *
 * Examples:
 *   "documents/doc-123_photo.jpg"
 *   → "/data/user/0/com.byapar/files/documents/doc-123_photo.jpg"   (Android)
 *   → "/var/mobile/.../Documents/documents/doc-123_photo.jpg"        (iOS)
 *
 * Backward-compatible: if the input is already an absolute path (starts with
 * "/" or "file://"), it is returned unchanged so old DB rows still work.
 */
export function toAbsolutePath(relativePath: string): string {
  if (relativePath.startsWith('/') || relativePath.startsWith('file://')) {
    // Legacy absolute path — return as-is for backward compatibility
    return relativePath;
  }
  return `${FileSystem.Paths.document.uri}${relativePath}`;
}

/**
 * Ensure the documents directory exists on the device.
 * Call this before any FileSystem write operation.
 */
export async function ensureDocumentsDir(): Promise<void> {
  // Use the new SDK 54 Directory API to avoid deprecation warnings
  const dir = new FileSystem.Directory(getDocumentsDir());
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
}

/**
 * Build a unique relative document path for a new document.
 * Format: "documents/{documentId}_{fileName}"
 */
export function buildRelativePath(documentId: string, fileName: string): string {
  return `${DOC_SUBDIR}${documentId}_${fileName}`;
}
