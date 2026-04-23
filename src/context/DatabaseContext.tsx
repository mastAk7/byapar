import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { Database } from '@tursodatabase/sync-react-native';
import { databaseService } from '../services/databaseService';
import { autoSyncManager } from '../middleware/sync/AutoSyncManager';
import { rateSyncManager } from '../middleware/sync/RateSyncManager';

interface DatabaseContextType {
  database: Database | null;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'failed';
  initializeDatabase: (dbName: string) => Promise<void>;
  sync: () => Promise<void>;
  pull: () => Promise<void>;
  push: () => Promise<void>;
}

const DatabaseContext = createContext<DatabaseContextType | undefined>(undefined);

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [database, setDatabase] = useState<Database | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'failed'>('idle');

  useEffect(() => {
    // Listen to auto-sync status changes
    const handleSyncStatus = (status: 'syncing' | 'synced' | 'failed') => {
      setSyncStatus(status);
      if (status === 'synced') {
        // Reset to idle after 2 seconds
        setTimeout(() => setSyncStatus('idle'), 2000);
      }
    };

    autoSyncManager.addListener(handleSyncStatus);

    return () => {
      autoSyncManager.removeListener(handleSyncStatus);
      autoSyncManager.stop();
    };
  }, []);

  const initializeDatabase = async (dbName: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await databaseService.initDatabase(dbName);
      setDatabase(databaseService.getDatabase());
      setIsInitialized(true);
      
      // Start auto-sync + RateSyncManager after database is ready
      autoSyncManager.start();
      // Force an immediate rate check on every DB init (handles post-reset case
      // where rateSyncManager.start() is a no-op because it's already running)
      rateSyncManager.forceRun();

      console.log('✅ DatabaseContext: Database initialized with auto-sync enabled');
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to initialize database';
      setError(errorMessage);
      console.error('❌ DatabaseContext: Initialization failed:', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const sync = async () => {
    if (!database) {
      console.warn('Cannot sync: Database not initialized');
      return;
    }
    try {
      await databaseService.sync();
      console.log('✅ DatabaseContext: Sync completed');
    } catch (err: any) {
      console.error('❌ DatabaseContext: Sync failed:', err.message);
    }
  };

  const pull = async () => {
    if (!database) {
      console.warn('Cannot pull: Database not initialized');
      return;
    }
    try {
      await databaseService.pull();
      console.log('✅ DatabaseContext: Pull completed');
    } catch (err: any) {
      console.error('❌ DatabaseContext: Pull failed:', err.message);
    }
  };

  const push = async () => {
    if (!database) {
      console.warn('Cannot push: Database not initialized');
      return;
    }
    try {
      await databaseService.push();
      console.log('✅ DatabaseContext: Push completed');
    } catch (err: any) {
      console.error('❌ DatabaseContext: Push failed:', err.message);
    }
  };

  return (
    <DatabaseContext.Provider
      value={{
        database,
        isInitialized,
        isLoading,
        error,
        syncStatus,
        initializeDatabase,
        sync,
        pull,
        push,
      }}
    >
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase() {
  const context = useContext(DatabaseContext);
  if (context === undefined) {
    throw new Error('useDatabase must be used within a DatabaseProvider');
  }
  return context;
}
