import NetInfo from '@react-native-community/netinfo';
import { refreshRatesIfNeeded } from '../../services/rateService';
import { databaseService } from '../../services/databaseService';

const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * RateSyncManager — background job that keeps local gold_rates up to date.
 *
 * On startup and network reconnect it calls refreshRatesIfNeeded(), which
 * checks whether the backend-returned nextUpdate timestamp has expired before
 * making a network request — so it never over-fetches.
 *
 * Pattern mirrors DocumentSyncManager.
 */
class RateSyncManager {
  private isRunning = false;
  private unsubscribeNetInfo: (() => void) | null = null;
  private pollingTimer: any = null;

  /**
   * Start listening for network changes and trigger a rate check when online.
   * Called once during app startup by AutoSyncManager.
   */
  start() {
    if (this.unsubscribeNetInfo) return; // already started

    this.unsubscribeNetInfo = NetInfo.addEventListener(async (state) => {
      const isOnline = state.isConnected && state.isInternetReachable !== false;
      if (isOnline) {
        await this.run();
      }
    });

    // Also run immediately in case we are already online
    NetInfo.fetch().then(async (state) => {
      const isOnline = state.isConnected && state.isInternetReachable !== false;
      if (isOnline) {
        await this.run();
      }
    });

    this.pollingTimer = setInterval(async () => {
      const state = await NetInfo.fetch();
      const isOnline = state.isConnected && state.isInternetReachable !== false;
      if (isOnline) {
        await this.run();
      }
    }, POLL_INTERVAL_MS);
  }

  /** Stop all listeners and timers (e.g. on logout). */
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

  /** Guard against concurrent runs. */
  private async run() {
    if (this.isRunning) return;
    if (!databaseService.isInitialized()) return;

    this.isRunning = true;
    try {
      await refreshRatesIfNeeded();
    } catch (err) {
      console.warn('[RateSyncManager] unexpected error:', err);
    } finally {
      this.isRunning = false;
    }
  }

  /** Force a fetch regardless of nextUpdate (e.g. manual refresh button). */
  async forceRun() {
    if (!databaseService.isInitialized()) return;
    this.isRunning = false;
    await this.run();
  }
}

export const rateSyncManager = new RateSyncManager();
