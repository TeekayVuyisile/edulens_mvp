import { useCallback, useEffect, useMemo, useState } from 'react';
import http, { errorMessage, setUnauthorizedHandler, tokenStore } from '../lib/http';
import { clearOffline } from '../lib/offlineStore';
import { rememberSession, replayOutbox, sessionCacheExpired } from '../lib/offlineSync';
import { AuthContext } from './useAuth';
import FullPageLoader from '../components/ui/FullPageLoader';

/**
 * Session state for the whole app.
 *
 * status: 'loading' while a stored token is being checked, then 'ready'.
 * user:   the signed-in user, or null.
 * notice: why the user was signed out (expired session, server unreachable),
 *         shown once on the login page.
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'loading' : 'ready'));
  const [notice, setNotice] = useState(null);
  // True after the user signs out themselves, so the next sign-in (perhaps as
  // someone else) starts on their own dashboard instead of the page left behind.
  const [signedOut, setSignedOut] = useState(false);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Any API call answered with 401 ends the session.
  useEffect(() => {
    setUnauthorizedHandler((message) => {
      if (!tokenStore.get()) return;
      clearSession();
      setNotice(message || 'Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore the session from a stored token.
  useEffect(() => {
    if (!tokenStore.get()) return undefined;

    let cancelled = false;
    (async () => {
      if (await sessionCacheExpired()) {
        await clearOffline();
        if (cancelled) return;
        clearSession();
        setNotice('Learner records on this device are removed after 14 days. Sign in again to continue.');
        setStatus('ready');
        return;
      }
      try {
        const res = await http.get('/api/auth/profile');
        if (cancelled) return;
        setUser(res.data.data.user);
        await rememberSession(res.data.data.user.user_id);
        replayOutbox();
      } catch (error) {
        // 401s are handled by the interceptor above; anything else means the
        // server couldn't be reached, so keep the token for the next attempt.
        if (!cancelled && !error.response) setNotice(errorMessage(error));
      } finally {
        if (!cancelled) setStatus('ready');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    try {
      const res = await http.post('/api/auth/login', { email, password });
      const { token, user: signedIn } = res.data.data;
      tokenStore.set(token);
      setUser(signedIn);
      setNotice(null);
      setSignedOut(false);
      await rememberSession(signedIn.user_id);
      replayOutbox();
      return { ok: true, user: signedIn };
    } catch (error) {
      return { ok: false, message: errorMessage(error, 'Sign in failed. Please try again.') };
    }
  }, []);

  // One-click sign-in to a demo account (only offered when the server allows it).
  const demoLogin = useCallback(async (account) => {
    try {
      const res = await http.post('/api/auth/demo-login', { account });
      const { token, user: signedIn } = res.data.data;
      tokenStore.set(token);
      setUser(signedIn);
      setNotice(null);
      setSignedOut(false);
      await rememberSession(signedIn.user_id);
      replayOutbox();
      return { ok: true, user: signedIn };
    } catch (error) {
      return { ok: false, message: errorMessage(error, 'Couldn’t open the demo. Please try again.') };
    }
  }, []);

  const logout = useCallback(async () => {
    // The server call is fire and forget. The local copy is deleted before the token goes,
    // so a shared device does not keep the previous teacher's records.
    if (tokenStore.get()) http.post('/api/auth/logout').catch(() => {});
    await clearOffline();
    clearSession();
    setNotice(null);
    setSignedOut(true);
  }, [clearSession]);

  const forgotPassword = useCallback(async (email) => {
    try {
      const res = await http.post('/api/auth/forgot-password', { email });
      return { ok: true, message: res.data.message };
    } catch (error) {
      return { ok: false, message: errorMessage(error) };
    }
  }, []);

  const resetPassword = useCallback(async (token, password) => {
    try {
      const res = await http.post('/api/auth/reset-password', { token, password });
      return { ok: true, message: res.data.message };
    } catch (error) {
      return { ok: false, message: errorMessage(error) };
    }
  }, []);

  const updateProfile = useCallback(async (data) => {
    const res = await http.put('/api/auth/profile', data);
    setUser((current) => ({ ...current, ...res.data.data.user }));
    return res;
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      notice,
      isAuthenticated: Boolean(user),
      signedOut,
      login,
      demoLogin,
      logout,
      forgotPassword,
      resetPassword,
      updateProfile,
      dismissNotice: () => setNotice(null),
    }),
    [user, status, notice, signedOut, login, demoLogin, logout, forgotPassword, resetPassword, updateProfile]
  );

  return (
    <AuthContext.Provider value={value}>
      {status === 'loading' ? <FullPageLoader label="Restoring your session…" /> : children}
    </AuthContext.Provider>
  );
};
