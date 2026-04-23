import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { databaseService } from '../services/databaseService';
import { useDatabase } from '../context/DatabaseContext';

export function useBranchGuard() {
  const { isInitialized, syncStatus } = useDatabase();
  const [hasBranch, setHasBranch] = useState<boolean | null>(null); // null = loading
  const [showGate, setShowGate] = useState(false);

  const checkBranch = useCallback(async () => {
    if (!databaseService.isInitialized()) return;
    try {
      const branches = await BranchRepository.getActive();
      const has = branches.length > 0;
      setHasBranch(has);
      if (!has) setShowGate(true);
    } catch {
      setHasBranch(true); // fail open
    }
  }, []);

  // Re-check whenever the DB initialises or a sync completes (e.g. after DB reset
  // the remote data is pulled back and branches are restored).
  useEffect(() => {
    if (isInitialized) checkBranch();
  }, [isInitialized, syncStatus, checkBranch]);

  useFocusEffect(
    useCallback(() => {
      checkBranch();
    }, [checkBranch])
  );

  const onBranchAdded = () => {
    setHasBranch(true);
    setShowGate(false);
  };

  return { hasBranch, showGate, setShowGate, onBranchAdded };
}
