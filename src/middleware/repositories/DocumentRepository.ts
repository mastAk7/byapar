import * as FileSystem from 'expo-file-system';
import { databaseService } from '../../services/databaseService';
import { blobService } from '../../services/blobService';
import {
  toAbsolutePath,
  toRelativePath,
  ensureDocumentsDir,
  buildRelativePath,
} from '../../utils/documentPath';
import type { Document } from '../types';

/**
 * Document Repository - Manages file uploads and local storage.
 *
 * Path strategy (cross-platform / cross-device):
 *   • DB stores RELATIVE paths:  "documents/doc-123_photo.jpg"
 *   • File I/O uses ABSOLUTE paths resolved via toAbsolutePath()
 *   • Legacy absolute paths in the DB are handled transparently by toAbsolutePath()
 *
 * Remote syncing (upload to Vercel Blob & download from remote) is handled
 * by DocumentSyncManager which runs as a background job.
 */
export class DocumentRepository {
  // ─────────────────────────────────────────────────────────────────
  // Private helpers
  // ─────────────────────────────────────────────────────────────────

  /**
   * Core: copy a file from a picked URI to the app's local documents folder
   * and insert a row into the `document` table.
   *
   * Stores a RELATIVE path in the DB so the record is portable across devices.
   * Returns the new document id.
   */
  /**
   * Upload a document to remote storage and update the database with the remote URL.
   * Used for both immediate (soft-failure) sync and background job sync.
   */
  public static async uploadDocument(
    id: string,
    absoluteLocal: string,
    fileName: string
  ): Promise<string> {
    const remoteUrl = await blobService.uploadToVercelBlob(
      absoluteLocal,
      fileName,
      id
    );

    const now = new Date().toISOString();
    await databaseService.execute(
      `UPDATE document SET document_path_remote = ?, updated_at = ? WHERE id = ?`,
      [remoteUrl, now, id]
    );

    return remoteUrl;
  }

  /**
   * Core: copy a file from a picked URI to the app's local documents folder
   * and insert a row into the `document` table.
   *
   * Stores a RELATIVE path in the DB so the record is portable across devices.
   * Returns the new document id.
   */
  private static async saveDocumentLocally(
    fileUri: string,
    fileName: string
  ): Promise<string> {
    const id = `doc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    // Build and resolve paths
    const relativePath = buildRelativePath(id, fileName);   // "documents/doc-123_photo.jpg"
    const absolutePath = toAbsolutePath(relativePath);      // full device path for file I/O

    await ensureDocumentsDir();
    await new FileSystem.File(fileUri).copy(new FileSystem.File(absolutePath));

    // 1. Initial local record (remote URL starts as NULL)
    await databaseService.execute(
      `INSERT INTO document (id, name, document_path_local, document_path_remote, created_at, updated_at)
       VALUES (?, ?, ?, NULL, ?, ?)`,
      [id, fileName, relativePath, now, now]   // ← relative path stored
    );

    // 2. Soft remote upload (immediate attempt)
    try {
      await DocumentRepository.uploadDocument(id, absolutePath, fileName);
    } catch (err) {
      console.log(`[DocumentRepository] soft remote upload failed for doc ${id}:`, err);
    }

    return id;
  }

  // ─────────────────────────────────────────────────────────────────
  // Bill documents
  // ─────────────────────────────────────────────────────────────────

  /**
   * Upload a bill document (local-first).
   * Saves file locally (relative path) and links it to the bill.
   * DocumentSyncManager will upload to Vercel Blob in the background.
   */
  static async uploadBillDocument(
    billId: string,
    fileUri: string,
    fileName: string
  ): Promise<string> {
    try {
      const documentId = await DocumentRepository.saveDocumentLocally(fileUri, fileName);

      const bdId = `bd-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const now = new Date().toISOString();
      await databaseService.execute(
        `INSERT INTO bill_documents (id, bill_id, document_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [bdId, billId, documentId, now, now]
      );

      return fileName;
    } catch (error) {
      console.error('[DocumentRepository] Failed to upload bill document:', error);
      throw error;
    }
  }

  /**
   * Retrieve documents for a bill.
   * Resolves relative DB paths to absolute paths before file I/O.
   */
  static async retrieveBillDocument(billId: string): Promise<any[]> {
    try {
      const docRows = await databaseService.query(
        `SELECT d.* FROM document d
         JOIN bill_documents bd ON d.id = bd.document_id
         WHERE bd.bill_id = ?`,
        [billId]
      );

      const results = [];

      for (const doc of docRows) {
        const absoluteLocal = toAbsolutePath(doc.document_path_local);
        const fileExists = new FileSystem.File(absoluteLocal).exists;

        if (fileExists) {
          results.push({ id: doc.id, uri: absoluteLocal, name: doc.name, remoteUrl: doc.document_path_remote ?? null });
        } else if (doc.document_path_remote) {
          // Best-effort inline fallback (rare; download job normally covers this)
          try {
            await ensureDocumentsDir();
            await FileSystem.File.downloadFileAsync(doc.document_path_remote, new FileSystem.File(absoluteLocal));
            results.push({ id: doc.id, uri: absoluteLocal, name: doc.name, remoteUrl: doc.document_path_remote });
          } catch (err) {
            console.error(`[DocumentRepository] inline download failed for doc ${doc.id}:`, err);
          }
        }
      }

      return results;
    } catch (error) {
      console.error('[DocumentRepository] Failed to retrieve bill documents:', error);
      return [];
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Branch logo
  // ─────────────────────────────────────────────────────────────────

  /**
   * Upload / replace a branch logo (local-first).
   * Stores a relative path so the record works on any device.
   * Returns the new document_id (stored in branch.shop_logo).
   */
  static async uploadBranchLogo(
    branchId: string,
    fileUri: string,
    fileName: string
  ): Promise<string> {
    try {
      const documentId = await DocumentRepository.saveDocumentLocally(fileUri, fileName);

      const now = new Date().toISOString();
      await databaseService.execute(
        `UPDATE branch SET shop_logo = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?`,
        [documentId, now, branchId]
      );

      return documentId;
    } catch (error) {
      console.error('[DocumentRepository] Failed to upload branch logo:', error);
      throw error;
    }
  }

  /**
   * Retrieve the branch logo as an absolute local URI for display.
   * Falls back to remote download if the local file is missing.
   * Returns null if no logo is configured.
   */
  static async retrieveBranchLogo(branchId: string): Promise<string | null> {
    try {
      const branchRows = await databaseService.query(
        'SELECT shop_logo FROM branch WHERE id = ?',
        [branchId]
      );

      const logoDocId = branchRows[0]?.shop_logo;
      if (!logoDocId) return null;

      // Legacy: shop_logo may store a raw URI instead of a document id
      if (logoDocId.startsWith('file://') || logoDocId.startsWith('content://') || logoDocId.startsWith('http')) {
        return logoDocId;
      }

      const docRows = await databaseService.query(
        'SELECT * FROM document WHERE id = ?',
        [logoDocId]
      );
      const doc = docRows[0];
      if (!doc) return null;

      const absoluteLocal = toAbsolutePath(doc.document_path_local);
      const fileExists = new FileSystem.File(absoluteLocal).exists;

      if (fileExists) return absoluteLocal;

      if (doc.document_path_remote) {
        try {
          await ensureDocumentsDir();
          await FileSystem.File.downloadFileAsync(doc.document_path_remote, new FileSystem.File(absoluteLocal));
          return absoluteLocal;
        } catch (err) {
          console.error('[DocumentRepository] logo download failed:', err);
        }
      }

      return null;
    } catch (error) {
      console.error('[DocumentRepository] Failed to retrieve branch logo:', error);
      return null;
    }
  }
}
