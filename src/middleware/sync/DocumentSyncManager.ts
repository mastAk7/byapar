import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as FileSystem from 'expo-file-system';
import { databaseService } from '../../services/databaseService';
import { blobService } from '../../services/blobService';
import { toAbsolutePath, ensureDocumentsDir } from '../../utils/documentPath';
import { DocumentRepository } from '../repositories/DocumentRepository';

const UPLOAD_LAST_RUN_KEY = 'doc_upload_last_run';
const DOWNLOAD_LAST_RUN_KEY = 'doc_download_last_run';
const JOB_INTERVAL_MS = 1 * 60 * 1000; // 1 minute

/**
 * DocumentSyncManager — background upload and download jobs for documents.
 *
 * Upload job:  finds rows in `document` where document_path_remote IS NULL,
 *              reads the local file via toAbsolutePath(), uploads to Vercel Blob,
 *              and saves the remote URL.
 *
 * Download job: finds rows where document_path_remote IS NOT NULL,
 *               resolves the local path via toAbsolutePath(), downloads if missing.
 *
 * Both jobs guard against rapid re-runs using a 30-minute interval in AsyncStorage.
 * Jobs are triggered on network reconnect only — no polling interval.
 *
 * Path handling:
 *   DB stores relative paths ("documents/doc-123_photo.jpg").
 *   All file I/O uses toAbsolutePath() to get the device-specific absolute path.
 *   Old absolute paths in the DB are handled transparently by toAbsolutePath().
 */
class DocumentSyncManager {
  private isRunning = false;
  private unsubscribeNetInfo: (() => void) | null = null;
  private pollingTimer: any = null;

  /**
   * Start listening for network changes and trigger jobs when online.
   * Call once during app startup (AutoSyncManager.start calls this).
   */
  start() {
    if (this.unsubscribeNetInfo) return; // already started

    this.unsubscribeNetInfo = NetInfo.addEventListener(async (state) => {
      const isOnline = state.isConnected && state.isInternetReachable !== false;
      if (isOnline) {
        await this.runJobs();
      }
    });

    // Also run immediately in case we're already online
    NetInfo.fetch().then(async (state) => {
      const isOnline = state.isConnected && state.isInternetReachable !== false;
      if (isOnline) {
        await this.runJobs();
      }
    });

    // Start periodic polling
    this.startPolling();
  }

  /**
   * Start the periodic polling timer.
   */
  private startPolling() {
    if (this.pollingTimer) return;
    
    this.pollingTimer = setInterval(async () => {
      const state = await NetInfo.fetch();
      const isOnline = state.isConnected && state.isInternetReachable !== false;
      if (isOnline) {
        await this.runJobs();
      }
    }, JOB_INTERVAL_MS);
  }

  /**
   * Stop the network listener and polling timer (e.g. on logout).
   */
  stop() {
    if (this.unsubscribeNetInfo) {
      this.unsubscribeNetInfo();
      this.unsubscribeNetInfo = null;
    }
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
  }

  /**
   * Run both jobs sequentially. Guards against concurrent runs.
   */
  private async runJobs() {
    if (this.isRunning) return;
    if (!databaseService.isInitialized()) return;

    this.isRunning = true;
    try {
      await this.runUploadJob();
      await this.runDownloadJob();
    } finally {
      this.isRunning = false;
    }
  }

  // ──────────────────────────────────────────────────────────────────
  // Upload job
  // ──────────────────────────────────────────────────────────────────

  /**
   * Upload all documents that have no remote URL yet.
   * Resolves relative DB paths to absolute for file I/O.
   */
  async runUploadJob(): Promise<void> {
    if (await this.shouldSkip(UPLOAD_LAST_RUN_KEY)) {
      console.log('[DocumentSyncManager] upload job skipped – ran recently');
      return;
    }

    console.log('[DocumentSyncManager] upload job started');

    try {
      const rows = await databaseService.query(`
        SELECT id, name, document_path_local
        FROM document
        WHERE document_path_remote IS NULL
          AND document_path_local IS NOT NULL
      `);

      let uploaded = 0;
      for (const row of rows) {
        try {
          // Resolve stored relative path → device-specific absolute path
          const absoluteLocal = toAbsolutePath(row.document_path_local);
          const fileExists = new FileSystem.File(absoluteLocal).exists;

          if (!fileExists) {
            console.warn(`[DocumentSyncManager] local file missing for doc ${row.id}, skipping upload`);
            continue;
          }

          const remoteUrl = await DocumentRepository.uploadDocument(
            row.id,
            absoluteLocal,
            row.name ?? 'file'
          );

          uploaded++;
          console.log(`[DocumentSyncManager] uploaded doc ${row.id} → ${remoteUrl}`);
        } catch (err) {
          console.error(`[DocumentSyncManager] upload failed for doc ${row.id}:`, err);
        }
      }

      console.log(`[DocumentSyncManager] upload job done — ${uploaded}/${rows.length} uploaded`);
      await this.markLastRun(UPLOAD_LAST_RUN_KEY);
    } catch (error) {
      console.error('[DocumentSyncManager] upload job error:', error);
    }
  }

  // ──────────────────────────────────────────────────────────────────
  // Download job
  // ──────────────────────────────────────────────────────────────────

  /**
   * Re-download any document whose local file is missing on this device.
   * Resolves relative DB paths to absolute for file I/O.
   */
  async runDownloadJob(): Promise<void> {
    if (await this.shouldSkip(DOWNLOAD_LAST_RUN_KEY)) {
      console.log('[DocumentSyncManager] download job skipped – ran recently');
      return;
    }

    console.log('[DocumentSyncManager] download job started');

    try {
      const rows = await databaseService.query(`
        SELECT id, name, document_path_local, document_path_remote
        FROM document
        WHERE document_path_remote IS NOT NULL
          AND document_path_local IS NOT NULL
      `);

      let downloaded = 0;
      for (const row of rows) {
        try {
          // Resolve stored relative path → device-specific absolute path
          const absoluteLocal = toAbsolutePath(row.document_path_local);
          const fileExists = new FileSystem.File(absoluteLocal).exists;

          if (fileExists) continue; // already present locally

          await ensureDocumentsDir();
          await FileSystem.File.downloadFileAsync(row.document_path_remote, new FileSystem.File(absoluteLocal));
          downloaded++;
          console.log(`[DocumentSyncManager] downloaded doc ${row.id} → ${absoluteLocal}`);
        } catch (err) {
          console.error(`[DocumentSyncManager] download failed for doc ${row.id}:`, err);
        }
      }

      console.log(`[DocumentSyncManager] download job done — ${downloaded}/${rows.length} restored`);
      await this.markLastRun(DOWNLOAD_LAST_RUN_KEY);
    } catch (error) {
      console.error('[DocumentSyncManager] download job error:', error);
    }
  }

  // ──────────────────────────────────────────────────────────────────
  // Helpers
  // ──────────────────────────────────────────────────────────────────

  /** Returns true if the job ran less than JOB_INTERVAL_MS ago. */
  private async shouldSkip(key: string): Promise<boolean> {
    try {
      const lastRun = await AsyncStorage.getItem(key);
      if (!lastRun) return false;
      return Date.now() - parseInt(lastRun, 10) < JOB_INTERVAL_MS;
    } catch {
      return false;
    }
  }

  /** Save current timestamp as last run time for a job. */
  private async markLastRun(key: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, Date.now().toString());
    } catch (err) {
      console.warn('[DocumentSyncManager] failed to save last run time:', err);
    }
  }

  /**
   * Manually force both jobs to run, ignoring the 30-min guard.
   * Useful for a UI "sync now" button.
   */
  async forceRun(): Promise<void> {
    if (!databaseService.isInitialized()) return;
    this.isRunning = false;
    await this.runJobs();
  }
}

export const documentSyncManager = new DocumentSyncManager();
