/**
 * Error Handler Utility
 * Humanizes error messages from API responses and exceptions
 */

interface ErrorContext {
  endpoint?: string;
  method?: string;
  status?: number;
}

const ERROR_MESSAGES: Record<string, Record<number, string>> = {
  'get-user': {
    401: 'Session expired. Please log in again.',
    403: 'You don\'t have permission to access this resource.',
    404: 'User profile not found.',
    500: 'We\'re having trouble fetching your profile. Please try again.',
  },
  'create-user': {
    400: 'Please provide a valid name.',
    409: 'This account already exists.',
    500: 'Failed to create account. Please try again later.',
  },
  'create-business': {
    400: 'Please provide a valid business name and type.',
    409: 'A business with this name already exists.',
    500: 'Failed to create business. Please try again later.',
  },
  'get-business-info': {
    401: 'Please log in to view your businesses.',
    500: 'Failed to load business information.',
  },
  'invite-user': {
    400: 'Please provide valid contact information.',
    404: 'Invalid business.',
    409: 'This user is already part of your business.',
    500: 'Failed to send invitation. Please try again.',
  },
  'accept-invite': {
    400: 'Invalid invitation.',
    404: 'Invitation not found.',
    410: 'This invitation has expired.',
    500: 'Failed to accept invitation.',
  },
};

/**
 * Humanize API error messages based on endpoint and status code
 */
export function humanizeError(
  error: any,
  context?: ErrorContext
): string {
  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }

  // Handle Firebase auth errors
  if (error?.code) {
    return handleFirebaseError(error.code, error.message);
  }

  // Handle API errors with status codes
  if (context?.endpoint && context?.status && ERROR_MESSAGES[context.endpoint]) {
    const endpointErrors = ERROR_MESSAGES[context.endpoint];
    if (endpointErrors[context.status]) {
      return endpointErrors[context.status];
    }
  }

  // Generic HTTP error handling
  if (context?.status) {
    return handleHttpStatusError(context.status);
  }

  // Handle error object with message
  if (error?.message) {
    return error.message;
  }

  // Fallback
  return 'Something went wrong. Please try again.';
}

/**
 * Handle Firebase Authentication errors
 */
function handleFirebaseError(code: string, message: string): string {
  const firebaseErrors: Record<string, string> = {
    'auth/user-not-found': 'No account found with this phone number.',
    'auth/invalid-phone-number': 'Invalid phone number. Please check and try again.',
    'auth/invalid-verification-code': 'Invalid OTP. Please check and try again.',
    'auth/too-many-requests': 'Too many verification attempts. Please try again later.',
    'auth/credential-already-in-use': 'This phone number is already registered.',
    'auth/session-expired': 'Verification session expired. Please start over.',
    'auth/network-request-failed': 'Network error. Please check your connection.',
    'auth/internal-error': 'An error occurred. Please try again.',
  };

  return firebaseErrors[code] || message || 'Authentication failed. Please try again.';
}

/**
 * Handle generic HTTP status errors
 */
function handleHttpStatusError(status: number): string {
  const statusErrors: Record<number, string> = {
    400: 'Invalid request. Please check your input.',
    401: 'Your session has expired. Please log in again.',
    403: 'You don\'t have permission to perform this action.',
    404: 'The resource you\'re looking for wasn\'t found.',
    409: 'This resource already exists.',
    429: 'Too many requests. Please wait a moment and try again.',
    500: 'Server error. Please try again later.',
    502: 'Service temporarily unavailable. Please try again.',
    503: 'The service is under maintenance. Please try again later.',
    504: 'Request timeout. Please check your connection and try again.',
  };

  return statusErrors[status] || 'An error occurred. Please try again.';
}

/**
 * Validate and sanitize error message for display
 */
export function sanitizeErrorMessage(message: string): string {
  if (!message) {
    return 'Something went wrong. Please try again.';
  }

  // Remove technical prefixes
  const cleanMessage = message
    .replace(/^Error:\s*/i, '')
    .replace(/^FirebaseError:\s*/i, '')
    .replace(/^\[\w+\]\s*/i, '')
    .trim();

  // Capitalize first letter
  if (cleanMessage.length > 0) {
    return cleanMessage.charAt(0).toUpperCase() + cleanMessage.slice(1);
  }

  return cleanMessage;
}
