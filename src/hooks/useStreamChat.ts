import { useEffect, useState } from 'react';
import type { OwnUserResponse } from 'stream-chat';
import { useAuth } from '../theme/AuthContext';
import { connectStreamUser, disconnectStreamUser } from '../lib/streamChat';

interface StreamChatState {
  /** True while the initial connection is being established */
  isConnecting: boolean;
  /** True once the user is successfully connected to Stream Chat */
  isConnected: boolean;
  /** Populated if the connection attempt fails */
  error: Error | null;
  /** The Stream Chat user object returned after a successful connect */
  streamUser: OwnUserResponse | null;
}

/**
 * Automatically connects the signed-in Supabase user to Stream Chat when
 * they log in, and disconnects them when they log out.
 *
 * Usage:
 * ```tsx
 * const { isConnected, isConnecting, error } = useStreamChat();
 * ```
 */
export function useStreamChat(): StreamChatState {
  const { user, session, loading: authLoading } = useAuth();

  const [state, setState] = useState<StreamChatState>({
    isConnecting: false,
    isConnected: false,
    error: null,
    streamUser: null,
  });

  useEffect(() => {
    // Wait until the AuthContext has finished its initial session check.
    if (authLoading) return;

    // ── User signed out ────────────────────────────────────────────────────
    if (!user || !session) {
      disconnectStreamUser().catch(console.warn);
      setState({ isConnecting: false, isConnected: false, error: null, streamUser: null });
      return;
    }

    // ── User signed in – connect to Stream ─────────────────────────────────
    let cancelled = false;

    setState((prev) => ({ ...prev, isConnecting: true, error: null }));

    connectStreamUser(
      user.id,
      user.user_metadata?.full_name ?? user.email ?? user.id,
      user.user_metadata?.avatar_url
    )
      .then((streamUser) => {
        if (cancelled) return;
        setState({ isConnecting: false, isConnected: true, error: null, streamUser });
      })
      .catch((err: Error) => {
        if (cancelled) return;
        console.error('[useStreamChat] Connection failed:', err.message);
        setState({ isConnecting: false, isConnected: false, error: err, streamUser: null });
      });

    // Cleanup: if the user/session changes before the async resolves, ignore stale result.
    return () => {
      cancelled = true;
    };
  }, [user?.id, session?.access_token, authLoading]);

  return state;
}
