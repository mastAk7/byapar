/**
 * OTP Extraction Utility
 * Extracts OTP codes from SMS messages in various formats
 */

/**
 * Extract OTP from SMS message text
 * Supports multiple OTP formats:
 * - Plain 6 digits: "123456"
 * - Spaced digits: "123 456"
 * - Labeled: "OTP: 123456", "Code: 123 456"
 * - Full messages: "Your code is 123456"
 * - Byapar branded: "Your Byapar verification code is 123456"
 */
export function extractOTPFromMessage(message: string): string | null {
  if (!message || typeof message !== 'string') return null;

  // Pattern 1: Direct 6 consecutive digits
  // Matches: "123456" or standalone digits
  const pattern1 = message.match(/\b(\d{6})\b/);
  if (pattern1) {
    const otp = pattern1[1];
    if (isValidOTP(otp)) return otp;
  }

  // Pattern 2: Digits with spaces (e.g., "123 456" or "123  456")
  // Matches: "Your code is 123 456" or "OTP 123 456"
  const pattern2 = message.match(/(\d)\s*(\d)\s*(\d)\s+(\d)\s*(\d)\s*(\d)/);
  if (pattern2) {
    const otp = pattern2.slice(1, 7).join('');
    if (isValidOTP(otp)) return otp;
  }

  // Pattern 3: OTP/Code label with number
  // Matches: "OTP: 123456", "Code: 123 456", "code 123456"
  const pattern3 = message.match(/(?:otp|code|pin)[:\s-]*(\d{6}|\d\s*\d\s*\d\s*\d\s*\d\s*\d)/i);
  if (pattern3) {
    const extracted = pattern3[1].replace(/\s/g, '');
    if (isValidOTP(extracted)) return extracted;
  }

  // Pattern 4: "is" followed by digits
  // Matches: "Your code is 123456", "verification is 123456"
  const pattern4 = message.match(/\bis\s+(\d{6}|\d\s*\d\s*\d\s*\d\s*\d\s*\d)/i);
  if (pattern4) {
    const extracted = pattern4[1].replace(/\s/g, '');
    if (isValidOTP(extracted)) return extracted;
  }

  // Pattern 5: Verification code specific format
  // Matches: "Your Byapar verification code is 123456"
  const pattern5 = message.match(/verification\s+code[^\d]*(\d{6}|\d\s*\d\s*\d\s*\d\s*\d\s*\d)/i);
  if (pattern5) {
    const extracted = pattern5[1].replace(/\s/g, '');
    if (isValidOTP(extracted)) return extracted;
  }

  // Pattern 6: "Enter" followed by digits
  // Matches: "Enter this code: 123456" or "Enter 123456"
  const pattern6 = message.match(/enter[^\d]*(\d{6}|\d\s*\d\s*\d\s*\d\s*\d\s*\d)/i);
  if (pattern6) {
    const extracted = pattern6[1].replace(/\s/g, '');
    if (isValidOTP(extracted)) return extracted;
  }

  // Last resort: Find first occurrence of 6 digits anywhere (with or without spaces)
  const allDigits = message.match(/\d[\d\s]*/);
  if (allDigits) {
    const cleaned = allDigits[0].replace(/\s/g, '');
    // Take first 6 consecutive digits
    const match = cleaned.match(/\d{6}/);
    if (match && isValidOTP(match[0])) return match[0];
  }

  return null;
}

/**
 * Convert OTP string to array of digits
 * Example: "123456" → ['1', '2', '3', '4', '5', '6']
 */
export function otpStringToArray(otp: string): string[] {
  if (!otp || typeof otp !== 'string') return [];
  
  // Remove any spaces or non-digit characters
  const clean = otp.replace(/\D/g, '');
  
  // Return first 6 digits as array
  return clean.substring(0, 6).split('');
}

/**
 * Validate OTP format
 * Returns true if string is exactly 6 digits
 */
export function isValidOTP(otp: string | unknown): boolean {
  if (typeof otp !== 'string') return false;
  return /^\d{6}$/.test(otp.trim());
}

/**
 * Format OTP array to string
 * Example: ['1', '2', '3', '4', '5', '6'] → "123456"
 */
export function formatOTPFromArray(otpArray: string[]): string {
  return otpArray.join('');
}
