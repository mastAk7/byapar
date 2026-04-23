/** Default price per gram (₹/g) for gold – used for bill items, payment screen placeholder, etc. */
export const DEFAULT_PRICE_PER_GRAM = 5000;

export const CONFIG = {
  // On Android emulator, 'localhost' refers to the device itself.
  // Use '10.0.2.2' to refer to the host machine's localhost.
  BACKEND_URL: 'https://bypar-backend.vercel.app',
  RETRY_LIMIT: 3,
  INITIAL_RETRY_DELAY: 1000, // 1 second
  MAX_RETRY_DELAY: 5000,     // 5 seconds

  // Development flag — flip SKIP_AUTH to true to bypass all Firebase auth
  // (OTP flow, auth state check, token injection). Set DEV_DB_NAME once
  // you find it from logs, then the app boots straight to the dashboard.
  // To re-enable auth: set SKIP_AUTH back to false.
  SKIP_AUTH: false,

  // Turso db_name used when SKIP_AUTH is true.
  // Find it by enabling auth once and checking the console log on app start,
  // then paste it here.
  DEV_DB_NAME: '',
};
