import { useState } from 'react';
import { useEffect } from 'react';
import Cookies from 'js-cookie';
import RootStore from '@/stores/root-store';
import {
    handleOidcAuthFailure,
    handleLogoutError,
    handleTokenExpiration,
    shouldRefreshToken,
    TOKEN_REFRESH_CONFIG,
} from '@/utils/auth-utils';
import { Analytics } from '@deriv-com/analytics';
import { OAuth2Logout, requestOidcAuthentication } from '@deriv-com/auth-client';

/**
 * Provides an object with properties: `oAuthLogout`, `retriggerOAuth2Login`, and `isSingleLoggingIn`.
 *
 * `oAuthLogout` is a function that logs out the user of the OAuth2-enabled app.
 *
 * `retriggerOAuth2Login` is a function that retriggers the OAuth2 login flow to get a new token.
 *
 * `isSingleLoggingIn` is a boolean that indicates whether the user is currently logging in.
 *
 * The `handleLogout` argument is an optional function that will be called after logging out the user.
 * If `handleLogout` is not provided, the function will resolve immediately.
 *
 * @param {{ handleLogout?: () => Promise<void> }} [options] - An object with an optional `handleLogout` property.
 * @returns {{ oAuthLogout: () => Promise<void>; retriggerOAuth2Login: () => Promise<void>; isSingleLoggingIn: boolean }}
 */
export const useOauth2 = ({
    handleLogout,
    client,
}: {
    handleLogout?: () => Promise<void>;
    client?: RootStore['client'];
} = {}) => {
    const [isSingleLoggingIn, setIsSingleLoggingIn] = useState(false);
    const [tokenRefreshRetries, setTokenRefreshRetries] = useState(0);
    const accountsList = JSON.parse(localStorage.getItem('accountsList') ?? '{}');
    const isClientAccountsPopulated = Object.keys(accountsList).length > 0;
    const isSilentLoginExcluded =
        window.location.pathname.includes('callback') || window.location.pathname.includes('endpoint');

    const loggedState = Cookies.get('logged_state');

    // Handle unhandled promise rejections (token errors)
    useEffect(() => {
        const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
            const errorCode = event?.reason?.error?.code;
            
            if (errorCode === 'InvalidToken') {
                console.warn('[AUTH] Invalid token detected, attempting refresh');
                setIsSingleLoggingIn(false);
                if (tokenRefreshRetries < TOKEN_REFRESH_CONFIG.maxRetries) {
                    setTokenRefreshRetries(prev => prev + 1);
                } else {
                    console.error('[AUTH] Max token refresh retries exceeded');
                    handleTokenExpiration();
                }
            }
        };

        window.addEventListener('unhandledrejection', handleUnhandledRejection);
        return () => {
            window.removeEventListener('unhandledrejection', handleUnhandledRejection);
        };
    }, [tokenRefreshRetries]);

    // Monitor token expiry and refresh if needed
    useEffect(() => {
        if (!isClientAccountsPopulated) return;

        const tokenRefreshInterval = setInterval(() => {
            if (shouldRefreshToken() && tokenRefreshRetries < TOKEN_REFRESH_CONFIG.maxRetries) {
                console.log('[AUTH] Token approaching expiry, triggering refresh');
                setTokenRefreshRetries(prev => prev + 1);
            }
        }, 60000); // Check every minute

        return () => clearInterval(tokenRefreshInterval);
    }, [isClientAccountsPopulated, tokenRefreshRetries]);

    useEffect(() => {
        const willEventuallySSO = loggedState === 'true' && !isClientAccountsPopulated;
        const willEventuallySLO = loggedState === 'false' && isClientAccountsPopulated;

        if (!isSilentLoginExcluded && (willEventuallySSO || willEventuallySLO)) {
            setIsSingleLoggingIn(true);
        } else {
            setIsSingleLoggingIn(false);
        }
    }, [isClientAccountsPopulated, loggedState, isSilentLoginExcluded]);

    const logoutHandler = async () => {
        client?.setIsLoggingOut(true);
        try {
            await OAuth2Logout({
                redirectCallbackUri: `${window.location.origin}/callback`,
                WSLogoutAndRedirect: handleLogout ?? (() => Promise.resolve()),
                postLogoutRedirectUri: window.location.origin,
            }).catch(err => {
                console.warn('[AUTH] OAuth2Logout error:', err?.message);
                // Continue with cleanup even if OAuth2 logout fails
            });
            
            await client?.logout().catch(err => {
                console.warn('[AUTH] Client logout error:', err?.message);
                // Continue with cleanup even if client logout fails
            });

            // Reset token refresh state
            setTokenRefreshRetries(0);
            Analytics.reset();
        } catch (error) {
            console.error('[AUTH] Logout error:', error);
            handleLogoutError(error);
        }
    };
    const retriggerOAuth2Login = async (retryCount = 0) => {
        try {
            console.log(`[AUTH] Attempting OAuth2 login (attempt ${retryCount + 1}/${TOKEN_REFRESH_CONFIG.maxRetries + 1})`);
            
            await requestOidcAuthentication({
                redirectCallbackUri: `${window.location.origin}/callback`,
                postLogoutRedirectUri: window.location.origin,
            }).catch(async err => {
                // Retry on specific errors
                if (
                    retryCount < TOKEN_REFRESH_CONFIG.maxRetries &&
                    (err?.message?.includes('timeout') || err?.message?.includes('network'))
                ) {
                    console.warn(`[AUTH] Login failed with network error, retrying...`);
                    await new Promise(resolve => setTimeout(resolve, TOKEN_REFRESH_CONFIG.retryDelayMs));
                    return retriggerOAuth2Login(retryCount + 1);
                }
                handleOidcAuthFailure(err);
            });
        } catch (error) {
            console.error('[AUTH] OAuth2 login error:', error);
            handleOidcAuthFailure(error);
        }
    };

    return { oAuthLogout: logoutHandler, retriggerOAuth2Login, isSingleLoggingIn };
};
