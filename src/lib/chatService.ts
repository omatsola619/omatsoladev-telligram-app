import { chatClient } from './streamChat';
import type { Channel, MessageResponse } from 'stream-chat';

/**
 * Creates or retrieves a channel between the current user and other members.
 * 
 * @param members - Array of user IDs to include in the channel (e.g., [otherUserId])
 * @param channelData - Optional extra data for the channel (e.g., { name: 'Chat Name' })
 * @param channelType - The type of channel (defaults to 'messaging')
 * @param channelId - Optional specific ID for the channel
 * @returns The initialized Channel object
 */
export async function createChannel(
  members: string[],
  channelData: Record<string, any> = {},
  channelType: string = 'messaging',
  channelId: string | null = null
): Promise<Channel> {
  if (!chatClient.userID) {
    throw new Error('User is not connected to Stream Chat. Cannot create channel.');
  }

  // Ensure the current user is in the members list to avoid errors
  const channelMembers = Array.from(new Set([chatClient.userID, ...members]));

  // If a specific channelId is provided, use it.
  // Otherwise, if we pass members and no ID, Stream Auto-generates an ID that represents the 1-on-1 or group chat.
  const channel = channelId
    ? chatClient.channel(channelType, channelId, { members: channelMembers, ...channelData })
    : chatClient.channel(channelType, { members: channelMembers, ...channelData });

  // .watch() is crucial: it physically creates the channel on Stream's servers if it doesn't exist,
  // and subscribes the current user to real-time events on it.
  await channel.watch(); 
  
  return channel;
}

/**
 * Sends a message to a specific channel.
 * 
 * @param channel - The Channel object to send the message to
 * @param text - The written message text
 * @param extraData - Optional extra data (e.g., attachments, custom fields)
 * @returns The message response from Stream
 */
export async function sendMessage(
  channel: Channel,
  text: string,
  extraData: Record<string, any> = {}
): Promise<MessageResponse> {
  if (!chatClient.userID) {
    throw new Error('User is not connected to Stream Chat. Cannot send message.');
  }

  const response = await channel.sendMessage({ text, ...extraData });
  return response.message as MessageResponse;
}

/**
 * Fetches the list of channels that the currently logged-in user is a member of.
 * 
 * @param limit - Maximum number of channels to retrieve (default 20)
 * @param offset - Offset for pagination
 * @returns Array of Channel objects
 */
export async function fetchChannels(
  limit: number = 20,
  offset: number = 0
): Promise<Channel[]> {
  if (!chatClient.userID) {
    throw new Error('User is not connected to Stream Chat. Cannot fetch channels.');
  }

  // Filter query: only fetch 'messaging' type channels where the current user is listed as a member.
  const filter = { type: 'messaging', members: { $in: [chatClient.userID] } };
  
  // Sort query: most recent messages jump to the top of the list.
  const sort: any = [{ last_message_at: -1 }];
  
  const channels = await chatClient.queryChannels(filter, sort, {
    watch: true,   // Keeps the channels updated in real-time
    state: true,   // Preloads the messages and member state
    limit,
    offset,
  });

  return channels;
}
