import { firebaseAuth } from './firebase';
import { CONFIG } from '../config/constants';

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  status: number;
}

/**
 * Highly reusable HTTP request helper.
 * Handles:
 * - Bearer token injection (Native SDK)
 * - Auto token refresh (Native SDK)
 * - Rate limiting (429) handling with retries
 * - Standardized error responses
 */
async function makeRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  retryCount = 0
): Promise<ApiResponse<T>> {
  try {
    const skipAuth = CONFIG.SKIP_AUTH;
    let token: string | null = null;

    if (!skipAuth) {
      const user = firebaseAuth.currentUser;
      // Check if user is logged in natively
      if (!user) {
        return {
          data: null,
          error: 'Authentication required. Please log in.',
          status: 401,
        };
      }
      // get fresh token (may throw when key is suspended)
      token = await user.getIdToken();
    }

    // Construct URL ensuring no double slashes
    const baseUrl = CONFIG.BACKEND_URL.endsWith('/') 
      ? CONFIG.BACKEND_URL.slice(0, -1) 
      : CONFIG.BACKEND_URL;
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tunnel-Skip-Anti-Phish': 'true', // Required for VS Code Dev Tunnels
      ...(options.headers as Record<string, string>),
      ...(skipAuth ? {} : { Authorization: `Bearer ${token}` }),
    };

    const response = await fetch(`${baseUrl}${cleanEndpoint}`, {
      ...options,
      headers,
    });

    // 1. Handle Rate Limiting (429)
    if (response.status === 429 && retryCount < CONFIG.RETRY_LIMIT) {
      const waitTime = Math.min(
        CONFIG.INITIAL_RETRY_DELAY * Math.pow(2, retryCount),
        CONFIG.MAX_RETRY_DELAY
      );
      // console.warn(`Rate limited. Retrying in ${waitTime}ms...`);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      return makeRequest<T>(endpoint, options, retryCount + 1);
    }

    // 2. Handle Other Errors
    if (!response.ok) {
      let errorMessage = `HTTP Error ${response.status}`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.error || errorData.message || errorMessage;
      } catch {
        // Fallback to status text
        errorMessage = response.statusText || errorMessage;
      }
      return { data: null, error: errorMessage, status: response.status };
    }

    // 3. Success
    const data = await response.json();
    return { data, error: null, status: response.status };
  } catch (error: any) {
    console.error(`API Request Failed [${endpoint}]:`, error);
    return {
      data: null,
      error: error.message || 'Network error occurred',
      status: 0,
    };
  }
}

/**
 * Domain-specific abstraction functions
 */
export const apiService = {
  /**
   * Fetches current user details and their associated businesses.
   */
  getUser: async () => {
    return makeRequest<any>('/get-user', { method: 'GET' });
  },

  /**
   * Registers a new user profiles.
   */
  createUser: async (name: string) => {
    return makeRequest<any>('/create-user', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  /**
   * Provisions a new business database.
   */
  createBusiness: async (name: string, type: string) => {
    return makeRequest<any>('/create-business', {
      method: 'POST',
      body: JSON.stringify({
        business_name: name,
        business_type: type,
      }),
    });
  },

  /**
   * Gets list of businesses for the current user.
   */
  getBusinesses: async () => {
    return makeRequest<any>('/get-business-info', { method: 'GET' });
  },

  /**
   * Invites a new user to the platform.
   */
  inviteUser: async (name: string, phoneNumber: string, businessId: number) => {
    return makeRequest<any>('/invite-user', {
      method: 'POST',
      body: JSON.stringify({
        name,
        phone_number: phoneNumber,
        business_id: businessId,
      }),
    });
  },

  /**
   * Accepts a business invitation.
   */
  acceptInvite: async (inviteId: number) => {
    return makeRequest<any>('/accept-invite', {
      method: 'POST',
      body: JSON.stringify({
        invite_id: inviteId,
      }),
    });
  },

  /**
   * Fetches live gold/silver rates from the backend.
   * Pass metalType = 'GOLD' | 'SILVER' | 'ALL'
   */
  getMetalRates: async (metalType: 'GOLD' | 'SILVER' | 'ALL' = 'ALL') => {
    return makeRequest<any>(`/live-metal-rate?metal_type=${metalType}`, { method: 'GET' });
  },

  /**
   * Generates a PDF invoice for a bill.
   * Returns the public blob URL, the base64-encoded PDF, and the filename.
   */
  generateInvoice: async (businessId: number, billId: string) => {
    return makeRequest<{ url: string; pathname: string; pdf_base64: string; filename: string }>('/generate-invoice', {
      method: 'POST',
      body: JSON.stringify({ business_id: businessId, bill_id: billId }),
    });
  },

  /**
   * Generic request if needed.
   */
  customRequest: makeRequest,
};
