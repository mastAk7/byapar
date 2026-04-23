import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { apiService } from './apiService';

/**
 * Native Firebase Auth Service for React Native Android
 * Uses @react-native-firebase/auth (native modules)
 * Configured to use native-only phone verification without web redirects
 */

/**
 * Initialize Firebase Auth Settings
 * Disables reCAPTCHA verification for testing in development builds
 * 
 * ⚠️ IMPORTANT: This speeds up testing but should ONLY be enabled in development
 * Set to false or remove for production builds
 * 
 * TROUBLESHOOTING:
 * If you still get reCAPTCHA errors:
 * 1. Rebuild the app completely: npx expo run:android --clear
 * 2. Or add test phone numbers in Firebase Console (recommended)
 */
// const DISABLE_RECAPTCHA_FOR_TESTING = true; // Force disable for now

// Initialize auth settings immediately
const initializeAuthSettings = () => {
  try {
    const authInstance = auth();
    
    // // Always disable for now to bypass reCAPTCHA
    // // authInstance.settings.appVerificationDisabledForTesting = DISABLE_RECAPTCHA_FOR_TESTING;
    
    // console.log('[AuthService] ========================================');
    // console.log('[AuthService] 🔥 Firebase Auth Initialization');
    // console.log('[AuthService] appVerificationDisabledForTesting:', DISABLE_RECAPTCHA_FOR_TESTING);
    // console.log('[AuthService] __DEV__:', __DEV__);
    // console.log('[AuthService] ========================================');
    
    return authInstance;
  } catch (error) {
    console.error('[AuthService] ⚠️ Could not initialize auth settings:', error);
    return auth();
  }
};

// Initialize on module load
const firebaseAuth = initializeAuthSettings();

/**
 * Converts Firebase auth error codes to human-readable messages
 */
function getHumanReadableError(error: any): string {
  const errorCode = error?.code || '';
  const errorMessage = error?.message || '';

  switch (errorCode) {
    // Phone number errors
    case 'auth/invalid-phone-number':
      return 'Invalid phone number. Please check and try again.';
    case 'auth/missing-phone-number':
      return 'Phone number is required. Please enter a valid number.';
    
    // OTP/Verification errors
    case 'auth/invalid-verification-code':
      return 'Invalid OTP code. Please check and try again.';
    case 'auth/invalid-verification-id':
      return 'Verification session expired. Please request a new OTP.';
    case 'auth/code-expired':
      return 'OTP code has expired. Please request a new one.';
    case 'auth/session-expired':
      return 'Verification session expired. Please start over.';
    
    // Rate limiting errors
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    case 'auth/quota-exceeded':
      return 'SMS quota exceeded. Please try again tomorrow.';
    
    // Account errors
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/operation-not-allowed':
      return 'Phone authentication is not enabled. Please contact support.';
    
    // Network errors
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection and try again.';
    case 'auth/timeout':
      return 'Request timed out. Please try again.';
    
    // Captcha errors
    case 'auth/captcha-check-failed':
      return 'Verification failed. Please try again.';
    case 'auth/missing-app-credential':
      return 'App verification failed. Please try again.';
    case 'auth/missing-recaptcha-token':
      return 'Authentication setup incomplete. Please contact support or restart the app.';
    
    // Generic errors
    case 'auth/internal-error':
      return 'An internal error occurred. Please try again.';
    case 'auth/app-not-authorized':
      return 'App not authorized for Firebase. Please contact support.';
    
    default:
      // If error message contains helpful info, use it
      if (errorMessage.includes('network')) {
        return 'Network error. Please check your connection.';
      }
      if (errorMessage.includes('quota')) {
        return 'Service limit reached. Please try again later.';
      }
      if (errorMessage.includes('timeout')) {
        return 'Request timed out. Please try again.';
      }
      
      // Fallback to a generic message
      return 'Authentication failed. Please try again.';
  }
}

export interface UserDetails {
  id: number;
  phone_number: string;
  name: string;
  role: string;
  user_status: string;
}

export interface Business {
  id: number;
  name: string;
  business_type: string;
  db_name: string;
}

export interface GetUserResponse {
  new_user: boolean;
  user_details?: UserDetails;
  associated_businesses: Business[];
  selectedBusiness?: Business;
  shouldNavigateToCreateBusiness?: boolean;
}

class AuthService {
  private confirmResult: FirebaseAuthTypes.ConfirmationResult | null = null;
  private phoneNumber: string | null = null;

  /**
   * Step 1: Request OTP for a phone number (native Firebase)
   * @param phoneNumber - Full phone number in E.164 format (e.g., +919876543210)
   */
  async signInWithPhoneNumber(phoneNumber: string): Promise<void> {
    try {
      console.log('[AuthService] Sending OTP to:', phoneNumber);
      this.phoneNumber = phoneNumber; // Store for resend

      // Use the pre-initialized auth instance with settings applied
      this.confirmResult = await firebaseAuth.signInWithPhoneNumber(phoneNumber);
      console.log('[AuthService] ✅ OTP sent successfully via native method');
    } catch (error: any) {
      console.error('[AuthService] ❌ Firebase Phone Auth Error:', error);

      // Detailed error logging for debugging
      if (error.code) {
        console.error('[AuthService] Firebase Error Code:', error.code);
      }
      if (error.message) {
        console.error('[AuthService] Firebase Error Message:', error.message);
      }
      if (error.nativeErrorMessage) {
        console.error('[AuthService] Native Error:', error.nativeErrorMessage);
      }

      // Throw human-readable error
      const humanError = new Error(getHumanReadableError(error));
      (humanError as any).originalError = error;
      throw humanError;
    }
  }

  /**
   * Resend OTP to the current phone number
   */
  async resendOTP(): Promise<void> {
    if (!this.phoneNumber) {
      throw new Error('No phone number stored. Call signInWithPhoneNumber first.');
    }

    try {
      console.log('[AuthService] Resending OTP to:', this.phoneNumber);
      this.confirmResult = await firebaseAuth.signInWithPhoneNumber(this.phoneNumber);
      console.log('[AuthService] ✅ OTP resent successfully');
    } catch (error: any) {
      console.error('[AuthService] ❌ Resend OTP Error:', error);

      // Throw human-readable error
      const humanError = new Error(getHumanReadableError(error));
      (humanError as any).originalError = error;
      throw humanError;
    }
  }

  /**
   * Get stored phone number
   */
  getStoredPhoneNumber(): string | null {
    return this.phoneNumber;
  }

  /**
   * Step 2: Confirm the OTP code (native Firebase)
   * @param code - 6-digit OTP code received via SMS
   */
  async confirmCode(code: string): Promise<GetUserResponse> {
    if (!this.confirmResult) {
      throw new Error('No pending confirmation. Call signInWithPhoneNumber first.');
    }

    try {
      console.log('[AuthService] Confirming code with length:', code.length);
      const userCredential = await this.confirmResult.confirm(code);

      if (!userCredential || !userCredential.user) {
        throw new Error('Verification failed. Please try again.');
      }

      console.log('[AuthService] OTP verified successfully, user:', userCredential.user.phoneNumber);

      // Get Firebase ID token and sync with backend
      return await this.syncUserWithBackend();
    } catch (error: any) {
      console.error('[AuthService] Verification Error:', error);

      // Throw human-readable error
      const humanError = new Error(getHumanReadableError(error));
      (humanError as any).originalError = error;
      throw humanError;
    }
  }

  /**
   * Syncs the Firebase ID token with our backend to get user/business details
   */
  async syncUserWithBackend(): Promise<GetUserResponse> {
    const { data, error } = await apiService.getUser();
    // console.log('[AuthService] User data:', data);
    
    if (error) {
      throw new Error(`Backend sync failed: ${error}`);
    }

    const response = data as GetUserResponse;
    
    // Auto-select first business if available
    if (response.associated_businesses && response.associated_businesses.length > 0) {
      const selectedBusiness = response.associated_businesses[0];
      // console.log('[AuthService] Auto-selected business:', selectedBusiness);
      
      return {
        ...response,
        selectedBusiness,
        shouldNavigateToCreateBusiness: false,
      };
    }

    // No businesses found - user should create one
    return {
      ...response,
      shouldNavigateToCreateBusiness: true,
    };
  }

  /**
   * Checks if user is already logged in (uses native Firebase auth state)
   */
  async checkAuthState(): Promise<GetUserResponse | null> {
    const user = auth().currentUser;
    
    if (!user) {
      return null;
    }

    // console.log('[AuthService] User already authenticated:', user.uid);

    // Return a partial structure to indicate authed state
    return {
      new_user: false,
      user_details: {
        id: 0,
        phone_number: user.phoneNumber || '',
        name: user.displayName || '',
        role: '',
        user_status: 'active'
      },
      associated_businesses: []
    };
  }

  /**
   * Sign out from Firebase (native)
   */
  async signOut(): Promise<void> {
    await auth().signOut();
    // console.log('[AuthService] User signed out');
  }
}

export const authService = new AuthService();
