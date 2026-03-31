import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, TextInput, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '../theme/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { fetchChannels } from '../lib/chatService';
import { chatClient } from '../lib/streamChat';
import type { Channel } from 'stream-chat';
import TypingIndicator from '../components/TypingIndicator';

interface Chat {
  id: string;
  name: string;
  message: string;
  time: string;
  avatarIcon?: string;
  avatarColor?: string;
  avatarImage?: string;
  unreadCount?: number;
  isPinned?: boolean;
  isMuted?: boolean;
  hasRead?: boolean;
  typingUsers?: string[];
  lastMessageRead?: boolean;
  isOnline?: boolean;
}

export default function ChatsScreen() {
  const { colors, theme } = useTheme();
  const navigation = useNavigation<any>();
  const [chatsList, setChatsList] = useState<Chat[]>([]);
  const [typingState, setTypingState] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let unmounted = false;

    const loadChannels = async () => {
      if (!chatClient.userID) return;
      try {
        const channels = await fetchChannels();
        if (unmounted) return;

        const mappedChats = channels.map((channel: Channel) => {
          const messages = channel.state.messages;
          const lastMessage = messages[messages.length - 1];

          let chatName = ((channel.data as any)?.name as string) || 'Unknown Chat';
          let avatarImage = ((channel.data as any)?.image as string) || undefined;

          // If no explicitly named group, name it after the other participant
          if (!(channel.data as any)?.name) {
            const otherMembers = Object.values(channel.state.members || {}).filter(m => m.user?.id !== chatClient.userID);
            if (otherMembers.length > 0) {
              chatName = otherMembers[0].user?.name || otherMembers[0].user?.id || 'User';
              avatarImage = otherMembers[0].user?.image;
            }
          }

          let timeStr = '';
          if (lastMessage?.created_at) {
            const d = new Date(lastMessage.created_at);
            timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          }

          const unreadCount = channel.countUnread();
          
          let lastMessageRead = false;
          if (lastMessage && lastMessage.user?.id === chatClient.userID) {
            const readStates = channel.state.read;
            const messageDate = new Date(lastMessage.created_at);
            lastMessageRead = Object.values(readStates).some(
              readState => readState.user.id !== chatClient.userID && readState.last_read >= messageDate
            );
          }

          let isOnline = false;
          if (!(channel.data as any)?.name) {
            const otherMembers = Object.values(channel.state.members || {}).filter(m => m.user?.id !== chatClient.userID);
            if (otherMembers.length > 0) {
              isOnline = otherMembers[0].user?.online || false;
            }
          }

          return {
            id: channel.id || '',
            name: chatName,
            message: lastMessage?.text || 'No messages...',
            time: timeStr,
            avatarImage,
            avatarIcon: 'person-circle-outline',
            avatarColor: colors.accent,
            unreadCount: unreadCount > 0 ? unreadCount : undefined,
            lastMessageRead,
            isOnline,
          } as Chat;
        });

        setChatsList(mappedChats);
      } catch (err) {
        console.error('Failed to load channels:', err);
      }
    };

    loadChannels();

    const handleNewMessage = () => {
      // Re-fetch channels when a message arrives across any channel to update sorting and bolding
      loadChannels();
    };

    chatClient.on('message.new', handleNewMessage);
    chatClient.on('notification.message_new', handleNewMessage);

    const handleTypingStart = (event: any) => {
      if (event.user?.id !== chatClient.userID && event.cid) {
        setTypingState(prev => {
          const channelId = event.cid!;
          const name = event.user?.name || event.user?.id || 'Someone';
          const current = prev[channelId] || [];
          if (!current.includes(name)) {
            return { ...prev, [channelId]: [...current, name] };
          }
          return prev;
        });
      }
    };

    const handleTypingStop = (event: any) => {
      if (event.user?.id !== chatClient.userID && event.cid) {
        setTypingState(prev => {
          const channelId = event.cid!;
          const name = event.user?.name || event.user?.id || 'Someone';
          const current = prev[channelId] || [];
          const updated = current.filter(u => u !== name);
          if (updated.length === 0) {
            const newState = { ...prev };
            delete newState[channelId];
            return newState;
          }
          return { ...prev, [channelId]: updated };
        });
      }
    };

    chatClient.on('typing.start', handleTypingStart);
    chatClient.on('typing.stop', handleTypingStop);
    chatClient.on('message.read', handleNewMessage); // Re-fetch on read
    chatClient.on('user.presence.changed', handleNewMessage);
    chatClient.on('user.updated', handleNewMessage);

    return () => {
      unmounted = true;
      chatClient.off('message.new', handleNewMessage);
      chatClient.off('notification.message_new', handleNewMessage);
      chatClient.off('typing.start', handleTypingStart);
      chatClient.off('typing.stop', handleTypingStop);
      chatClient.off('message.read', handleNewMessage);
      chatClient.off('user.presence.changed', handleNewMessage);
      chatClient.off('user.updated', handleNewMessage);
    };
  }, [colors.accent]);

  const archiveChannel = async (channelId: string) => {
    try {
      const channel = chatClient.channel('messaging', channelId);
      await channel.hide();
      setChatsList(prev => prev.filter(chat => chat.id !== channelId));
    } catch (err) {
      console.error('Failed to archive channel:', err);
    }
  };

  const deleteChannel = async (channelId: string) => {
    Alert.alert(
      'Delete Chat',
      'Are you sure you want to delete this chat?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              const channel = chatClient.channel('messaging', channelId);
              await channel.hide(null, true);
              setChatsList(prev => prev.filter(chat => chat.id !== channelId));
            } catch (err) {
              console.error('Failed to delete channel:', err);
            }
          }
        }
      ]
    );
  };

  const renderRightActions = (item: Chat) => {
    return (
      <View style={styles.rightActionContainer}>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#E68A2E' }]}>
          <Ionicons name="volume-mute" size={24} color="#fff" />
          <Text style={styles.actionText}>Mute</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.actionBtn, { backgroundColor: '#FF3B30' }]}
          onPress={() => deleteChannel(item.id)}
        >
          <Ionicons name="trash" size={24} color="#fff" />
          <Text style={styles.actionText}>Delete</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.actionBtn, { backgroundColor: '#A2A8B3' }]}
          onPress={() => archiveChannel(item.id)}
        >
          <Ionicons name="archive" size={24} color="#fff" />
          <Text style={styles.actionText}>Archive</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderLeftActions = () => {
    return (
      <View style={styles.leftActionContainer}>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.accent }]}>
          <Ionicons name="chatbubble" size={24} color="#fff" />
          <Text style={styles.actionText}>Unread</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#34A853' }]}>
          <Ionicons name="pin" size={24} color="#fff" />
          <Text style={styles.actionText}>Pin</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderChatItem = ({ item }: { item: Chat }) => {
    return (
      <Swipeable
        renderRightActions={() => renderRightActions(item)}
        renderLeftActions={renderLeftActions}
        overshootRight={false}
        overshootLeft={false}
      >
        <TouchableOpacity 
          style={[styles.chatItem, { backgroundColor: colors.background }]}
          onPress={() => navigation.navigate('ChatScreen', { channelId: item.id })}
          activeOpacity={0.7}
        >
          <View style={[styles.avatar, { backgroundColor: item.avatarColor || '#007AFF', justifyContent: 'center', alignItems: 'center' }]}>
            <Text style={{ color: '#fff', fontSize: 20, fontWeight: 'bold' }}>
              {item.name.charAt(0).toUpperCase()}
            </Text>
            {item.isOnline && (
              <View style={[styles.onlineDot, { borderColor: colors.background }]} />
            )}
          </View>

          <View style={styles.chatDetailsContainer}>
            <View style={styles.chatHeaderRow}>
              <Text style={[styles.chatName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
              <View style={styles.chatHeaderRight}>
                {item.lastMessageRead && (
                  <Ionicons name="checkmark-done" size={16} color={colors.accent} style={{ marginRight: 4 }} />
                )}
                {!item.lastMessageRead && item.message !== 'No messages...' && !item.unreadCount && (
                   <Ionicons name="checkmark" size={16} color={colors.textSecondary} style={{ marginRight: 4 }} />
                )}
                {item.isMuted && <Ionicons name="volume-mute" size={12} color={colors.textSecondary} style={styles.muteIcon} />}
                <Text style={[styles.chatTime, { color: colors.textSecondary }]}>{item.time}</Text>
              </View>
            </View>
            
            <View style={styles.chatMessageRow}>
              {typingState[`messaging:${item.id}`] ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Text style={[styles.chatMessage, { color: colors.accent }]} numberOfLines={1}>
                    {typingState[`messaging:${item.id}`]!.length === 1 
                      ? `${typingState[`messaging:${item.id}`]![0]} is typing` 
                      : `${typingState[`messaging:${item.id}`]!.length} people are typing`}
                  </Text>
                  <TypingIndicator color={colors.accent} dotSize={3} spacing={2} />
                </View>
              ) : (
                <Text style={[styles.chatMessage, { color: colors.textSecondary }]} numberOfLines={2}>{item.message}</Text>
              )}
              {item.unreadCount ? (
                <View style={[styles.unreadBadge, { backgroundColor: colors.accent }]}>
                  <Text style={styles.unreadCount}>{item.unreadCount}</Text>
                </View>
              ) : item.isPinned ? (
                <Ionicons name="pin" size={16} color={colors.textSecondary} />
              ) : null}
            </View>
          </View>
        </TouchableOpacity>
      </Swipeable>
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.separator }]}>
          <TouchableOpacity>
            <Text style={[styles.headerBtnText, { color: colors.accent }]}>Edit</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Chats</Text>
          <TouchableOpacity onPress={() => navigation.navigate('NewChatScreen')}>
            <Ionicons name="create-outline" size={26} color={colors.accent} />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={[styles.searchContainer, { backgroundColor: colors.searchBarBg }]}>
          <View style={[styles.searchBar, { backgroundColor: colors.searchBar }]}>
            <Ionicons name="search" size={20} color={colors.textSecondary} />
            <TextInput 
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Search for messages or users"
              placeholderTextColor={colors.textSecondary}
            />
          </View>
        </View>

        {/* List */}
        <FlatList 
          data={chatsList}
          keyExtractor={(item) => item.id}
          renderItem={renderChatItem}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
        />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtnText: {
    fontSize: 17,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
  },
  searchInput: {
    flex: 1,
    marginLeft: 6,
    fontSize: 17,
  },
  listContent: {
    paddingBottom: 110,
  },
  chatItem: {
    flexDirection: 'row',
    paddingLeft: 16,
    paddingVertical: 8,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatDetailsContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 16,
  },
  chatHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatName: {
    fontSize: 17,
    fontWeight: '600',
    flex: 1,
    marginRight: 10,
  },
  chatHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  muteIcon: {
    marginRight: 4,
  },
  chatTime: {
    fontSize: 14,
  },
  chatMessageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chatMessage: {
    fontSize: 15,
    flex: 1,
    marginRight: 10,
    lineHeight: 20,
  },
  unreadBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 12,
    minWidth: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadCount: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 88, 
  },
  rightActionContainer: {
    flexDirection: 'row',
  },
  leftActionContainer: {
    flexDirection: 'row',
  },
  actionBtn: {
    width: 74,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    color: '#fff',
    fontSize: 14,
    marginTop: 4,
  },
  onlineDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#34A853',
    position: 'absolute',
    bottom: 2,
    right: 2,
    borderWidth: 2,
  },
});
