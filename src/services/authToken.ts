/**
 * Cross-platform auth token and user.
 * Web: Firebase JS SDK. Native: @react-native-firebase/auth.
 */
import { Platform } from 'react-native';
import { firebaseAuth } from './firebase';

export async function getAuthToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      const user = firebaseAuth.currentUser;
      // console.log('[AuthToken] Web user:', user ? user.uid : 'null');
      return user ? user.getIdToken() : null;
    }
    const auth = require('@react-native-firebase/auth').default;
    const user = auth().currentUser;
    // console.log('[AuthToken] Native user:', user ? user.uid : 'null');
    if (!user) return null;
    const token = await user.getIdToken();
    // console.log('[AuthToken] Token obtained:', token ? 'yes' : 'no');
    return token;
  } catch {
    // console.error('[AuthToken] Error');
    return null;
  }
}

export function getCurrentUser(): { uid: string; phoneNumber: string | null } | null {
  if (Platform.OS === 'web') {
    const user = firebaseAuth.currentUser;
    return user ? { uid: user.uid, phoneNumber: user.phoneNumber || null } : null;
  }
  const auth = require('@react-native-firebase/auth').default;
  const user = auth().currentUser;
  return user ? { uid: user.uid, phoneNumber: user.phoneNumber || null } : null;
}
