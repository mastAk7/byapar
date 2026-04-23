import NetInfo from '@react-native-community/netinfo';
import { databaseService } from '../../services/databaseService';
import { documentSyncManager } from './DocumentSyncManager';
import { rateSyncManager } from './RateSyncManager';

/**
 * Auto-sync manager - Automatically syncs local changes with remote Turso
 */
class AutoSyncManager {
  private syncInterval: any = null;
  private pendingSyncTimeout: any = null;
  private isSyncing = false;
  private isOnline = false;
  private listeners: ((status: 'syncing' | 'synced' | 'failed', error?: string) => void)[] = [];

  /**
   * Start auto-sync (call this once when database is initialized)
   */
  start() {
    // console.log('🔄 AutoSync: Starting...');

    // Monitor network changes
    NetInfo.addEventListener(state => {
      const wasOffline = !this.isOnline;
      this.isOnline = state.isConnected ?? false;

      // console.log(`🌐 Network: ${this.isOnline ? 'Online' : 'Offline'}`);

      // Sync immediately when coming back online
      if (wasOffline && this.isOnline) {
        // console.log('🔄 AutoSync: Detected online, syncing...');
        this.sync();
      }
    });

    // Periodic sync every 30 seconds when online
    this.syncInterval = setInterval(() => {
      if (this.isOnline && databaseService.isInitialized()) {
        this.sync();
      }
    }, 30000);

    // Initial sync
    this.sync();

    // Start document upload/download background jobs
    documentSyncManager.start();

    // Start rate refresh background job
    rateSyncManager.start();

    // console.log('✅ AutoSync: Started');
  }

  /**
   * Stop auto-sync
   */
  stop() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    
    if (this.pendingSyncTimeout) {
      clearTimeout(this.pendingSyncTimeout);
      this.pendingSyncTimeout = null;
    }

    documentSyncManager.stop();
    rateSyncManager.stop();

    // console.log('⏹️  AutoSync: Stopped');
  }

  /**
   * Trigger sync after local write (debounced to avoid excessive syncs)
   */
  scheduleSyncAfterWrite() {
    if (!this.isOnline) {
      // console.log('⏸️  AutoSync: Offline, queuing for later');
      return;
    }

    // Debounce: wait 2 seconds after last write before syncing
    if (this.pendingSyncTimeout) {
      clearTimeout(this.pendingSyncTimeout);
    }

    this.pendingSyncTimeout = setTimeout(() => {
      // console.log('🔄 AutoSync: Syncing after local writes...');
      this.sync();
    }, 2000);
  }

  /**
   * Perform sync
   */
  private async sync() {
    if (this.isSyncing) {
      // console.log('⏭️  AutoSync: Already syncing, skipping...');
      return;
    }

    if (!databaseService.isInitialized()) {
      // console.log('⚠️  AutoSync: Database not initialized, skipping sync');
      return;
    }

    // console.log('🔄 AutoSync: Starting sync cycle...');
    // console.log(`   - Online: ${this.isOnline}`);
    // console.log(`   - Time: ${new Date().toLocaleTimeString()}`);

    this.isSyncing = true;
    this.notifyListeners('syncing');

    try {
      await databaseService.sync();
      this.notifyListeners('synced');
    } catch (error: any) {
      console.error('❌ AutoSync: Failed:', error);
      console.error('   - Error message:', error.message);
      console.error('   - Stack:', error.stack);
      this.notifyListeners('failed', error.message);
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Add listener for sync status changes
   */
  addListener(callback: (status: 'syncing' | 'synced' | 'failed', error?: string) => void) {
    this.listeners.push(callback);
  }

  /**
   * Remove listener
   */
  removeListener(callback: (status: 'syncing' | 'synced' | 'failed', error?: string) => void) {
    this.listeners = this.listeners.filter(l => l !== callback);
  }

  /**
   * Notify all listeners
   */
  private notifyListeners(status: 'syncing' | 'synced' | 'failed', error?: string) {
    this.listeners.forEach(listener => listener(status, error));
  }

  /**
   * Manual sync (for UI buttons)
   */
  async manualSync(): Promise<void> {
    await this.sync();
  }
}

export const autoSyncManager = new AutoSyncManager();
