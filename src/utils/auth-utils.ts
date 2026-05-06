/**
 * Utility functions for authentication-related operations
 */
import Cookies from 'js-cookie';

// Token refresh configuration
export const TOKEN_REFRESH_CONFIG = {
    maxRetries: 3,
    retryDelayMs: 1000,
    tokenExpirationThresholdMs: 5 * 60 * 1000, // Refresh 5 minutes before expiry
};

/**
 * Clears authentication data from local storage and reloads the page
 */
export const clearAuthData = (is_reload: boolean = true): void => {
    localStorage.removeItem('accountsList');
    localStorage.removeItem('clientAccounts');
    localStorage.removeItem('callback_token');
    localStorage.removeItem('authToken');
    localStorage.removeItem('active_loginid');
    localStorage.removeItem('client.accounts');
    localStorage.removeItem('client.country');
    localStorage.removeItem('token_expiry_time');
    sessionStorage.removeItem('query_param_currency');
    if (is_reload) {
        location.reload();
    }
};

/**
 * Store token expiry information for refresh checks
 */
export const setTokenExpiry = (expiresIn: number): void => {
    const expiryTime = Date.now() + expiresIn * 1000;
    localStorage.setItem('token_expiry_time', expiryTime.toString());
};

/**
 * Check if token needs refresh based on expiry threshold
 */
export const shouldRefreshToken = (): boolean => {
    const expiryTimeStr = localStorage.getItem('token_expiry_time');
    if (!expiryTimeStr) return false;
    const expiryTime = parseInt(expiryTimeStr, 10);
    return Date.now() > expiryTime - TOKEN_REFRESH_CONFIG.tokenExpirationThresholdMs;
};

/**
 * Validates token format (basic JWT structure check)
 */
export const isValidToken = (token: string): boolean => {
    if (!token || typeof token !== 'string') return false;
    // Basic JWT structure validation
    const jwtParts = token.split('.');
    return jwtParts.length === 3;
};

/**
 * Handles OIDC authentication failure by clearing auth data and showing logged out view
 * @param error - The error that occurred during OIDC authentication
 */
export const handleOidcAuthFailure = (error: any): void => {
    // Log the error
    const errorMessage = error?.message || JSON.stringify(error);
    console.error('[AUTH] OIDC authentication failed:', errorMessage);

    // Clear auth data
    localStorage.removeItem('authToken');
    localStorage.removeItem('active_loginid');
    localStorage.removeItem('clientAccounts');
    localStorage.removeItem('accountsList');
    localStorage.removeItem('token_expiry_time');

    // Set logged_state cookie to false
    Cookies.set('logged_state', 'false', {
        domain: window.location.hostname.split('.').slice(-2).join('.'),
        expires: 30,
        path: '/',
        secure: true,
    });

    // Reload the page to show the logged out view
    window.location.reload();
};

/**
 * Handles token expiration by clearing and triggering re-authentication
 */
export const handleTokenExpiration = (): void => {
    console.warn('[AUTH] Token has expired, clearing auth and requiring re-authentication');
    clearAuthData(false);
    handleOidcAuthFailure(new Error('Token expired'));
};

/**
 * Logs out user with graceful error handling
 */
export const handleLogoutError = (error: any): void => {
    const errorMessage = error?.message || JSON.stringify(error);
    console.error('[AUTH] Logout error:', errorMessage);
    // Clear auth data even if logout API call fails
    clearAuthData(true);
};
