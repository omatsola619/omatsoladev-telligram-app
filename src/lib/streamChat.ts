import { StreamChat, type OwnUserResponse } from 'stream-chat';
import { supabase } from './supabase';

// ─── Singleton client ────────────────────────────────────────────────────────
// StreamChat.getInstance() ensures only one WS connection is ever open,
// even if this module is imported multiple times.
const STREAM_API_KEY = process.env.EXPO_PUBLIC_STREAM_APIKEY ?? '';

// ⚠️ Never pass the secret key here — this runs on the client (React Native).
// Token signing happens server-side in the get-stream-token edge function.
export const chatClient = StreamChat.getInstance(STREAM_API_KEY);

// ─── Token fetcher ───────────────────────────────────────────────────────────
/**
 * Calls the `get-stream-token` Supabase Edge Function and returns the
 * signed Stream Chat JWT for the currently authenticated user.
 *
 * Throws if the user is not authenticated or the edge function returns an error.
 */
async function fetchStreamToken(): Promise<string> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session) {
    throw new Error('No active Supabase session – user must be logged in.');
  }

  // Use raw fetch to prevent Supabase's invoke() from swallowing the actual HTTP 400 error JSON payload.
  const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/get-stream-token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  const responseText = await response.text();
  console.log("⬅️ [fetchStreamToken] Raw HTTP Response State:", response.status);
  console.log("   - Response Body:", responseText);

  if (!response.ok) {
    console.error("❌ Edge Function returned a non-2xx HTTP code:", response.status, responseText);
    throw new Error(`Edge function error (HTTP ${response.status}): ${responseText}`);
  }

  const data = JSON.parse(responseText);

  if (!data?.token) {
    console.error("❌ Edge Function returned no token in JSON object:", data);
    throw new Error('Edge function returned no token.');
  }

  return data.token;
}

// ─── Connect ─────────────────────────────────────────────────────────────────
/**
 * Fetches a Stream Chat token from the edge function and connects the user
 * to Stream Chat.
 *
 * Safe to call multiple times – skips the connection if the same user is
 * already connected.
 *
 * @param userId   - Supabase user UUID (used as the Stream user id)
 * @param userName - Display name shown in chat (falls back to userId)
 * @param imageUrl - Optional avatar URL
 * @returns The connected `OwnUserResponse` from Stream
 */
export async function connectStreamUser(
  userId: string,
  userName?: string,
  imageUrl?: string
): Promise<OwnUserResponse> {
  // Already connected as the same user – nothing to do.
  if (chatClient.userID && chatClient.userID === userId) {
    return chatClient.user as OwnUserResponse;
  }

  // If a *different* user was previously connected, disconnect first.
  if (chatClient.userID) {
    await chatClient.disconnectUser();
  }

  const token = await fetchStreamToken();
  console.log("✅ Stream Token successfully fetched from Edge Function:", token);

  await chatClient.connectUser(
    {
      id: userId,
      name: userName ?? userId,
      ...(imageUrl ? { image: imageUrl } : {}),
    },
    token
  );

  return chatClient.user as OwnUserResponse;
}

// ─── Disconnect ───────────────────────────────────────────────────────────────
/**
 * Disconnects the current user from Stream Chat and closes the WebSocket.
 * Call this when the user signs out of the app.
 */
export async function disconnectStreamUser(): Promise<void> {
  if (chatClient.userID) {
    await chatClient.disconnectUser();
  }
}
