import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';

/**
 * Native Firebase Auth for React Native (Android)
 * Uses @react-native-firebase/auth instead of the web SDK
 */

// Export the native auth instance
export const firebaseAuth = auth();

// Helper to get current user
export const getCurrentUser = (): FirebaseAuthTypes.User | null => {
  return firebaseAuth.currentUser;
};

// Helper to sign out
export const signOut = async (): Promise<void> => {
  return firebaseAuth.signOut();
};

// No more web SDK config needed - native modules use google-services.json
// console.log('[firebase] Using React Native Firebase (native modules)');
