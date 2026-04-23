/**
 * SMS Reading Hook for OTP Auto-fill
 *
 * Currently disabled — firebase-auth@24.0.1 has an NPE bug that crashes the app
 * when SMS User Consent broadcasts are received. Re-enable once Firebase fixes
 * the bug in a future release.
 *
 * iOS: Handled in OTPInput.tsx via textContentType="oneTimeCode"
 */

interface UseSMSReaderOptions {
  onOTPReceived: (otp: string) => void;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function useSMSReader({ onOTPReceived }: UseSMSReaderOptions) {
  // no-op until firebase-auth NPE bug is fixed
}
