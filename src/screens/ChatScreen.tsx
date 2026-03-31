import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ImageBackground,
  FlatList,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Image,
  Keyboard,
  ScrollView,
  Linking,
  ActivityIndicator,
  Modal,
  ImageBackground as RNImageBackground,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import { GestureHandlerRootView, Swipeable, PanGestureHandler, State as GestureState } from 'react-native-gesture-handler';
import { chatClient } from '../lib/streamChat';
import { sendMessage } from '../lib/chatService';
import type { Channel } from 'stream-chat';
import TypingIndicator from '../components/TypingIndicator';
import VoiceNotePlayer from '../components/VoiceNotePlayer';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { BlurView } from 'expo-blur';
import Animated, { 
  FadeInDown, 
  CurvedTransition, 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withRepeat, 
  withTiming,
  FadeInUp,
  Layout
} from 'react-native-reanimated';
import { 
  useAudioRecorder, 
  RecordingOptions, 
  useAudioRecorderState, 
  requestRecordingPermissionsAsync,
  setAudioModeAsync 
} from 'expo-audio';

const lightBg = require('../../assets/images/light-bg.png');
const darkBg = require('../../assets/images/dark-bg.png');

const getAvatarInfo = (name?: string, id?: string) => {
  const initial = (name || id || 'U').charAt(0).toUpperCase();
  const colors = ['#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3', '#00BCD4', '#009688', '#4CAF50', '#8BC34A', '#CDDC39', '#FFEB3B', '#FFC107', '#FF9800', '#FF5722'];
  const index = (id || name || '').length % colors.length;
  return {
    initial,
    color: colors[index],
  };
};

const getReadStatus = (message: any, channel: Channel | null) => {
  if (!message.read_by || !channel) return false;
  const otherMemberIds = Object.keys(channel.state.members).filter(id => id !== chatClient.userID);
  return otherMemberIds.every(id => {
    const lastRead = channel.state.read[id]?.last_read;
    return lastRead && new Date(lastRead) >= new Date(message.created_at);
  });
};

const isEmojiOnly = (text: string) => {
  if (!text) return false;
  const emojiRegex = /^(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff]| )+$/;
  const cleaned = text.trim();
  return emojiRegex.test(cleaned) && cleaned.length <= 35; 
};

export default function ChatScreen() {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<any>();
  const channelId = route.params?.channelId;

  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [channelName, setChannelName] = useState('Chat');
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showCallMenu, setShowCallMenu] = useState(false);
  
  // Reaction State
  const [selectedMessageForReaction, setSelectedMessageForReaction] = useState<any | null>(null);
  const [reactionPosition, setReactionPosition] = useState<{ x: number, y: number, width: number, height: number } | null>(null);
  const [showReactionMenu, setShowReactionMenu] = useState(false);
  
  // Voice Note State
  const recorder = useAudioRecorder({
    extension: '.m4a',
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate: 128000,
    isMeteringEnabled: true,
    android: {
      extension: '.m4a',
      outputFormat: 'mpeg4',
      audioEncoder: 'aac',
    },
    ios: {
      extension: '.m4a',
      audioQuality: 127, // High quality
    },
    web: {
      mimeType: 'audio/webm',
    }
  });
  const recorderState = useAudioRecorderState(recorder, 100);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const channelRef = useRef<Channel | null>(null);

  const dotOpacity = useSharedValue(1);
  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
  }));

  useEffect(() => {
    if (isRecording) {
      dotOpacity.value = withRepeat(withTiming(0, { duration: 500 }), -1, true);
    } else {
      dotOpacity.value = 1;
    }
  }, [isRecording]);

  const getAvatarInfo = (name?: string, id?: string) => {
    const text = name || id || 'U';
    const initial = text.charAt(0).toUpperCase();
    const colors = ['#E68A2E', '#34A853', '#A2A8B3', '#007AFF', '#FF3B30', '#5856D6', '#FF9500'];
    const charCode = initial.charCodeAt(0);
    const color = colors[charCode % colors.length];
    return { initial, color };
  };

  useEffect(() => {
    if (isRecording && recorderState.metering !== undefined) {
      // Normalize metering (dB) to 0.1 - 1.0 range
      const normalized = Math.max(0.1, (recorderState.metering + 160) / 160);
      setWaveform(prev => [...prev.slice(-40), normalized]);
    }
  }, [isRecording, recorderState.metering]);

  React.useEffect(() => {
    if (!channelId) return;

    let unmounted = false;

    const handleNewMessage = (event: any) => {
      if (channelRef.current && !unmounted) {
        setMessages([...channelRef.current.state.messages]);
        // Also mark as read when a new message arrives if we are in the screen
        channelRef.current.markRead().catch(console.warn);
      }
    };

    const handleReadEvent = (event: any) => {
      if (!unmounted) {
        // Force refresh messages or just trigger re-render to update checkmarks
        setMessages(prev => [...prev]);
      }
    };
    
    const handleTypingStart = (event: any) => {
      if (event.user?.id !== chatClient.userID && event.cid === `messaging:${channelId}`) {
        setTypingUsers(prev => {
          const name = event.user?.name || event.user?.id || 'Someone';
          if (!prev.includes(name)) return [...prev, name];
          return prev;
        });
      }
    };

    const handleTypingStop = (event: any) => {
      if (event.user?.id !== chatClient.userID && event.cid === `messaging:${channelId}`) {
        setTypingUsers(prev => {
          const name = event.user?.name || event.user?.id || 'Someone';
          return prev.filter(u => u !== name);
        });
      }
    };

    const setupChannel = async () => {
      const activeChannel = chatClient.channel('messaging', channelId);
      channelRef.current = activeChannel;
      await activeChannel.watch();
      if (unmounted) return;

      setChannel(activeChannel);

      let name = (activeChannel.data as any)?.name as string;
      if (!name) {
        const otherMembers = Object.values(activeChannel.state.members || {}).filter(m => m.user?.id !== chatClient.userID);
        if (otherMembers.length > 0) {
          name = otherMembers[0].user?.name || otherMembers[0].user?.id || 'User';
        }
      }
      setChannelName(name || 'Chat');
      setMessages(activeChannel.state.messages || []);

      activeChannel.on('message.new', handleNewMessage);
      activeChannel.on('typing.start', handleTypingStart);
      activeChannel.on('typing.stop', handleTypingStop);
      activeChannel.on('message.read', handleReadEvent);

      // Mark the channel as read initially
      activeChannel.markRead().catch(console.warn);
    };

    setupChannel();

    return () => {
      unmounted = true;
      if (channelRef.current) {
        channelRef.current.off('message.new', handleNewMessage);
        channelRef.current.off('typing.start', handleTypingStart);
        channelRef.current.off('typing.stop', handleTypingStop);
        channelRef.current.off('message.read', handleReadEvent);
      }
    };
  }, [channelId]);

  const getReadStatus = (message: any) => {
    if (!channel || !message.created_at) return false;
    const readStates = channel.state.read;
    const messageDate = new Date(message.created_at);
    
    // Check if anyone else has read this message
    return Object.values(readStates).some(
      readState => readState.user.id !== chatClient.userID && readState.last_read >= messageDate
    );
  };

  const onSend = async () => {
    if (!inputText.trim() || !channel) return;
    const textToSend = inputText.trim();
    const quotedMessageId = replyingTo?.id;
    setInputText('');
    setReplyingTo(null);
    try {
      if (quotedMessageId) {
        await channel.sendMessage({
          text: textToSend,
          quoted_message_id: quotedMessageId,
        });
      } else {
        await channel.sendMessage({ text: textToSend });
      }
    } catch (e) {
      console.error('Failed to send message:', e);
    }
  };

  const startRecording = async () => {
    try {
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        interruptionMode: 'doNotMix',
      });

      const { status } = await requestRecordingPermissionsAsync();
      if (status !== 'granted') {
        alert('Microphone permission is required for voice notes');
        return;
      }

      setWaveform([]);
      setRecordingDuration(0);
      setIsRecording(true);
      
      await recorder.prepareToRecordAsync();
      recorder.record();

      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error('Start recording failed:', err);
      setIsRecording(false);
    }
  };

  const stopRecording = async (shouldSend: boolean) => {
    try {
      if (timerRef.current) clearInterval(timerRef.current);
      
      await recorder.stop();
      setIsRecording(false);
      setIsLocked(false);

      if (shouldSend && recorder.uri) {
        await uploadAndSend(recorder.uri, 'voice_note.m4a', 'audio/m4a', false, true, waveform);
      }
    } catch (err) {
      console.error('Stop recording failed:', err);
      setIsRecording(false);
    }
  };

  const cancelRecording = () => {
    stopRecording(false);
  };

  const formatTime = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  const addReaction = async (messageId: string, emoji: string) => {
    try {
      // Close menu
      setShowReactionMenu(false);

      const reactionType = EMOJI_MAP[emoji] || emoji;

      // Optimistic UI
      setMessages(prev => prev.map(msg => {
        if (msg.id === messageId) {
          const currentCounts = msg.reaction_counts || {};
          const currentOwnReactions = msg.own_reactions || [];
          
          // Check if user already reacted with this type
          const hasOwnReaction = currentOwnReactions.some((or: any) => or.type === reactionType);

          let newReactionCounts = { ...currentCounts };
          let newOwnReactions = [...currentOwnReactions];

          if (hasOwnReaction) {
            // If already reacted, remove reaction
            newReactionCounts[reactionType] = Math.max(0, (newReactionCounts[reactionType] || 1) - 1);
            if (newReactionCounts[reactionType] === 0) {
              delete newReactionCounts[reactionType];
            }
            newOwnReactions = newOwnReactions.filter((or: any) => or.type !== reactionType);
          } else {
            // If not reacted, add reaction
            newReactionCounts[reactionType] = (newReactionCounts[reactionType] || 0) + 1;
            newOwnReactions.push({ type: reactionType, user_id: chatClient.userID }); // Assuming user_id is available
          }

          return {
            ...msg,
            reaction_counts: newReactionCounts,
            own_reactions: newOwnReactions,
          };
        }
        return msg;
      }));

      if (channel) {
        await channel.sendReaction(messageId, { type: reactionType });
      }
    } catch (e) {
      console.error('Add reaction failed:', e);
      // Revert optimistic UI if API call fails
      setMessages(prev => prev.map(msg => {
        if (msg.id === messageId) {
          const currentCounts = msg.reaction_counts || {};
          const currentOwnReactions = msg.own_reactions || [];
          
          // This part would need to revert the specific change made
          // For simplicity, a full re-fetch or more complex state management might be needed here
          // For now, we'll just log the error.
        }
        return msg;
      }));
    }
  };

  const onEmojiSelect = (emoji: string) => {
    setInputText(prev => prev + emoji);
  };

  const toggleEmojiPicker = () => {
    if (!showEmojiPicker) {
      Keyboard.dismiss();
    }
    setShowEmojiPicker(!showEmojiPicker);
    setShowAttachmentMenu(false);
  };

  const uploadAndSend = async (uri: string, name: string, type: string, isImage: boolean, isVoice: boolean = false, waveformData: number[] = []) => {
    if (!channel) return;
    setIsUploading(true);
    try {
      let response;
      if (isImage) {
        response = await channel.sendImage(
          uri,
          name || 'image.jpg',
          type || 'image/jpeg',
        );
      } else {
        response = await channel.sendFile(
          uri,
          name || 'file',
          type || (isVoice ? 'audio/m4a' : 'application/octet-stream'),
        );
      }

      const fileUrl = response.file;
      console.log('✅ Uploaded to Stream CDN:', fileUrl);
      await channel.sendMessage({
        text: '',
        attachments: [
          {
            type: isVoice ? 'voice' : (isImage ? 'image' : 'file'),
            asset_url: fileUrl,
            image_url: isImage ? fileUrl : undefined,
            title: name,
            mime_type: type,
            waveform: isVoice ? waveformData : undefined,
          } as any,
        ],
      });
    } catch (e) {
      console.error('Upload failed:', e);
      alert('Failed to upload file');
    } finally {
      setIsUploading(false);
    }
  };

  const pickImage = async () => {
    setShowAttachmentMenu(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      await uploadAndSend(asset.uri, asset.fileName || 'image.jpg', asset.mimeType || 'image/jpeg', true);
    }
  };

  const pickDocument = async () => {
    setShowAttachmentMenu(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await uploadAndSend(asset.uri, asset.name, asset.mimeType || 'application/octet-stream', false);
      }
    } catch (err) {
      console.error('Document picker error:', err);
    }
  };


  const renderMessage = ({ item }: { item: any }) => {
    const isStreamMsg = item.created_at !== undefined;
    const isMe = isStreamMsg ? item.user?.id === chatClient.userID : item.isMe;
    
    let timeStr = item.time;
    if (isStreamMsg && item.created_at) {
      const d = new Date(item.created_at);
      timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    const hasImage = !isStreamMsg 
      ? item.type === 'image' 
      : (item.attachments && item.attachments.length > 0 && item.attachments[0].type === 'image');

    const hasFile = isStreamMsg && item.attachments && item.attachments.length > 0 && item.attachments[0].type === 'file';
    const hasVoice = isStreamMsg && item.attachments && item.attachments.length > 0 && (item.attachments[0].type === 'voice' || item.attachments[0].type === 'audio');

    const quotedMessage = item.quoted_message;

    const renderReplyPreview = (quoted: any) => {
      if (!quoted) return null;
      return (
        <View style={styles.replyPreviewInBubble}>
          <View style={styles.replyBarInline} />
          <View style={styles.replyContentInline}>
            <Text style={styles.replySenderInline} numberOfLines={1}>
              {quoted.user?.name || quoted.user?.id || 'User'}
            </Text>
            <Text style={styles.replyTextInline} numberOfLines={1}>
              {quoted.text}
            </Text>
          </View>
        </View>
      );
    };

    const renderSwipeAction = () => (
      <View style={styles.swipeReplyAction}>
        <Ionicons name="arrow-undo" size={24} color="#8E8E93" />
      </View>
    );


    return (
      <Animated.View
        entering={FadeInDown.duration(400)}
        layout={CurvedTransition.delay(100)}
      >
        <Swipeable
          renderLeftActions={renderSwipeAction}
          onSwipeableLeftOpen={() => setReplyingTo(item)}
          friction={2}
          leftThreshold={40}
        >
          <View style={[styles.messageRow, isMe ? styles.messageRowMe : styles.messageRowOther]}>
            {!isMe && (
              <View style={[styles.messageAvatar, { backgroundColor: getAvatarInfo(item.user?.name, item.user?.id).color }]}>
                <Text style={styles.avatarText}>{getAvatarInfo(item.user?.name, item.user?.id).initial}</Text>
              </View>
            )}
            <TouchableOpacity 
              onPress={(e) => {
                const target = e.currentTarget;
                (target as any).measureInWindow((x: number, y: number, width: number, height: number) => {
                  setReactionPosition({ x, y, width, height });
                  setSelectedMessageForReaction(item);
                  setShowReactionMenu(true);
                });
              }}
              delayLongPress={200}
              activeOpacity={0.9}
              style={[
                styles.messageBubble, 
                isMe ? [styles.bubbleMe, { backgroundColor: colors.bubbleMe }] : [styles.bubbleOther, { backgroundColor: colors.bubbleOther }], 
                hasImage || hasFile || hasVoice ? styles.imageBubble : null
              ]}
            >
              <MessageBubbleContent 
                item={item} 
                isMe={isMe} 
                isStreamMsg={isStreamMsg} 
                hasImage={hasImage} 
                hasFile={hasFile} 
                hasVoice={hasVoice}
                timeStr={timeStr}
                quotedMessage={quotedMessage}
                renderReplyPreview={renderReplyPreview}
                addReaction={addReaction}
                channel={channel}
              />
            </TouchableOpacity>
          </View>
        </Swipeable>
      </Animated.View>
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={Platform.OS === 'ios' ? ['top', 'bottom'] : ['top', 'left', 'right'] as any}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
      {/* HEADER */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.separator }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={28} color={colors.accent} />
          <Text style={[styles.backText, { color: colors.accent }]}>Chats</Text>
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{channelName}</Text>
          {typingUsers.length > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[styles.headerSubtitle, { color: colors.accent }]}>
                {typingUsers.length === 1 
                  ? `${typingUsers[0]} is typing` 
                  : `${typingUsers.length} people are typing`}
              </Text>
              <TypingIndicator color={colors.accent} dotSize={3} spacing={2} />
            </View>
          ) : (
            <Text style={styles.headerSubtitle}>last seen just now</Text>
          )}
        </View>

        <TouchableOpacity style={styles.profilePicContainer} onPress={() => setShowCallMenu(true)}>
          <Ionicons name="call-outline" size={26} color={colors.accent} />
        </TouchableOpacity>
      </View>

      {/* CHAT AREA */}
      <RNImageBackground source={isDark ? darkBg : lightBg} style={styles.chatBackground}>
        <FlatList
          data={[...messages].reverse()}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          inverted
          keyboardShouldPersistTaps="handled"
        />
      </RNImageBackground>

      {/* REPLY PREVIEW */}
      {replyingTo && (
        <View style={[styles.replyContainer, { backgroundColor: colors.surface, borderTopColor: colors.separator }]}>
          <View style={[styles.replyBar, { backgroundColor: colors.accent }]} />
          <View style={styles.replyContent}>
            <Text style={[styles.replySender, { color: colors.accent }]} numberOfLines={1}>
              {replyingTo.user?.name || replyingTo.user?.id || 'User'}
            </Text>
            <Text style={[styles.replyText, { color: colors.text }]} numberOfLines={1}>
              {replyingTo.text}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setReplyingTo(null)} style={styles.closeReply}>
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      )}

      {/* INPUT BAR */}
      {isRecording ? (
        <View style={[styles.recordingOverlay, { backgroundColor: colors.surface, borderTopColor: colors.separator }]}>
          <TouchableOpacity style={styles.cancelRecordingButton} onPress={cancelRecording}>
            <Ionicons name="trash-outline" size={24} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.recordingInfo}>
            <Animated.View style={[styles.recordingDot, animatedDotStyle]} />
            <Text style={[styles.recordingTimer, { color: colors.text }]}>{formatTime(recordingDuration)}</Text>
          </View>
          
          <View style={styles.recordingWaveform}>
            {waveform.map((h, i) => (
              <View 
                key={i} 
                style={[
                  styles.waveformBar, 
                  { height: Math.max(4, h * 30), backgroundColor: colors.destructive }
                ]} 
              />
            ))}
          </View>

          <TouchableOpacity style={styles.stopRecordingButton} onPress={() => stopRecording(true)}>
            <Ionicons name="send" size={24} color={colors.accent} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.inputContainer, { backgroundColor: colors.surface, borderTopColor: colors.separator }]}>
          <TouchableOpacity style={styles.attachButton} onPress={() => setShowAttachmentMenu(true)}>
            <Ionicons name="attach" size={28} color={colors.textSecondary} />
          </TouchableOpacity>
          
          <View style={[styles.textInputWrapper, { backgroundColor: colors.searchBar, borderColor: colors.separator }]}>
            <TextInput
              style={[styles.textInput, { color: colors.text }]}
              placeholder="Message"
              placeholderTextColor={colors.textSecondary}
              value={inputText}
              onChangeText={(text) => {
                setInputText(text);
                if (channel) {
                  channel.keystroke().catch(console.warn);
                }
              }}
              onFocus={() => setShowEmojiPicker(false)}
              multiline
            />
            <TouchableOpacity 
              style={styles.stickerButton}
              onPress={toggleEmojiPicker}
            >
              <Ionicons name="happy-outline" size={24} color={showEmojiPicker ? colors.accent : colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <PanGestureHandler
            enabled={!inputText.trim()}
            onGestureEvent={(event) => {
              if (!isRecording || isLocked) return;
              const { translationX, translationY } = event.nativeEvent;
              
              if (translationX < -150) {
                cancelRecording();
              } else if (translationY < -100) {
                setIsLocked(true);
              }
            }}
            onHandlerStateChange={(event) => {
              if (event.nativeEvent.state === GestureState.BEGAN) {
                startRecording();
              } else if (event.nativeEvent.state === GestureState.END || event.nativeEvent.state === GestureState.CANCELLED) {
                if (!isLocked && isRecording) {
                  stopRecording(true);
                }
              }
            }}
          >
            <TouchableOpacity 
              style={styles.micButton} 
              activeOpacity={0.7}
              onPress={inputText.trim() ? onSend : undefined}
            >
              <Ionicons 
                name={inputText.trim() ? "send" : "mic"} 
                size={28} 
                color={inputText.trim() ? colors.accent : (isRecording ? colors.destructive : colors.textSecondary)} 
              />
            </TouchableOpacity>
          </PanGestureHandler>
        </View>
      )}

      {/* EMOJI PICKER OVERLAY */}
      {showEmojiPicker && (
        <View style={[styles.emojiPickerContainer, { backgroundColor: colors.surface, borderTopColor: colors.separator }]}>
          <ScrollView contentContainerStyle={styles.emojiRow}>
            {['❤️', '👍', '🔥', '😂', '😮', '😢', '👏', '🙌', '✨', '🎉', '🚀', '💯', 
              '🤝', '🙏', '👀', '🤔', '😎', '🤩', '🥳', '😭', '😡', '😴', '💪', '🌈',
              '🍎', '🍕', '⚽', '🚗', '🎮', '💡', '🎵', '📍', '✅', '❌', '⚠️', '⭐'].map(emoji => (
              <TouchableOpacity key={emoji} onPress={() => onEmojiSelect(emoji)} style={styles.emojiItem}>
                <Text style={{ fontSize: 28 }}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      </KeyboardAvoidingView>

      {/* ATTACHMENT MENU */}
      <Modal
        visible={showAttachmentMenu}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowAttachmentMenu(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowAttachmentMenu(false)}
        >
          <BlurView intensity={20} style={StyleSheet.absoluteFill} tint="dark" />
          <View style={styles.attachmentMenu}>
            <TouchableOpacity style={styles.attachmentOption} onPress={pickImage}>
              <View style={[styles.optionIcon, { backgroundColor: '#007AFF' }]}>
                <Ionicons name="images" size={24} color="#fff" />
              </View>
              <Text style={styles.optionText}>Photo or Video</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.attachmentOption} onPress={pickDocument}>
              <View style={[styles.optionIcon, { backgroundColor: '#FF9500' }]}>
                <Ionicons name="document" size={24} color="#fff" />
              </View>
              <Text style={styles.optionText}>File</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* CALL MENU */}
      <Modal
        visible={showCallMenu}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowCallMenu(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowCallMenu(false)}
        >
          <BlurView intensity={20} style={StyleSheet.absoluteFill} tint="dark" />
          <View style={styles.callMenu}>
            <TouchableOpacity style={styles.callOption} onPress={() => setShowCallMenu(false)}>
              <Ionicons name="call" size={22} color="#000" style={styles.callOptionIcon} />
              <Text style={styles.callOptionText}>Audio call</Text>
            </TouchableOpacity>
            <View style={styles.callMenuSeparator} />
            <TouchableOpacity style={styles.callOption} onPress={() => setShowCallMenu(false)}>
              <Ionicons name="videocam" size={22} color="#000" style={styles.callOptionIcon} />
              <Text style={styles.callOptionText}>Video call</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* REACTION OVERLAY */}
      <Modal
        visible={showReactionMenu}
        transparent={true}
        animationType="none"
        onRequestClose={() => setShowReactionMenu(false)}
      >
        <TouchableOpacity 
          style={styles.reactionOverlayContainer} 
          activeOpacity={1} 
          onPress={() => setShowReactionMenu(false)}
        >
          <BlurView intensity={30} style={StyleSheet.absoluteFill} tint="dark" />
          
          {selectedMessageForReaction && reactionPosition && (
            <View style={{ flex: 1 }}>
              {/* EMOJI MENU */}
              <Animated.View 
                entering={FadeInUp.springify().mass(0.5)}
                style={[
                  styles.emojiMenu,
                  { 
                    backgroundColor: colors.surface,
                    top: reactionPosition.y - 60,
                    left: Math.min(Math.max(20, reactionPosition.x), 200)
                  }
                ]}
              >
                {EMOJIS.map((emoji, index) => (
                  <TouchableOpacity 
                    key={index}
                    style={styles.emojiMenuItem}
                    onPress={() => addReaction(selectedMessageForReaction.id, emoji)}
                  >
                    <Text style={styles.emojiMenuText}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </Animated.View>

              {/* CLONED BUBBLE */}
              <View 
                style={[
                  styles.messageBubble,
                  selectedMessageForReaction.user?.id === chatClient.userID 
                    ? [styles.bubbleMe, { backgroundColor: colors.bubbleMe }] 
                    : [styles.bubbleOther, { backgroundColor: colors.bubbleOther }],
                  {
                    position: 'absolute',
                    top: reactionPosition.y,
                    left: reactionPosition.x,
                    width: reactionPosition.width,
                    height: reactionPosition.height,
                  }
                ]}
              >
                <MessageBubbleContent 
                  item={selectedMessageForReaction}
                  isMe={selectedMessageForReaction.user?.id === chatClient.userID}
                  isStreamMsg={true}
                  hasImage={selectedMessageForReaction.attachments && selectedMessageForReaction.attachments.some((a: any) => a.type === 'image')}
                  hasFile={selectedMessageForReaction.attachments && selectedMessageForReaction.attachments.some((a: any) => a.type === 'file')}
                  hasVoice={selectedMessageForReaction.attachments && selectedMessageForReaction.attachments.some((a: any) => a.type === 'voice')}
                  timeStr={new Date(selectedMessageForReaction.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                  quotedMessage={null}
                  renderReplyPreview={() => null}
                  addReaction={addReaction}
                  channel={channel}
                />
              </View>
            </View>
          )}
        </TouchableOpacity>
      </Modal>

      {/* UPLOADING OVERLAY */}
      {isUploading && (
        <View style={styles.uploadingOverlay}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.uploadingText}>Uploading...</Text>
        </View>
      )}
    </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const EMOJIS = ['👍', '❤️', '🔥', '😂', '😮', '😢', '🙏'];
const EMOJI_MAP: { [key: string]: string } = {
  '👍': 'like',
  '❤️': 'love',
  '🔥': 'fire',
  '😂': 'joy',
  '😮': 'wow',
  '😢': 'sad',
  '🙏': 'pray',
};
const REVERSE_EMOJI_MAP: { [key: string]: string } = Object.fromEntries(
  Object.entries(EMOJI_MAP).map(([emoji, type]) => [type, emoji])
);

function MessageBubbleContent({ 
  item, isMe, isStreamMsg, hasImage, hasFile, hasVoice, 
  timeStr, quotedMessage, renderReplyPreview, addReaction, channel 
}: any) {
  const { colors, isDark } = useTheme();
  const reactions = item.reaction_counts ? Object.keys(item.reaction_counts) : [];
  const emojiOnly = !hasImage && isEmojiOnly(item.text);

  return (
    <>
      {quotedMessage && renderReplyPreview(quotedMessage)}
      {!isMe && (item.sender || (isStreamMsg && item.user?.name)) && (
        <Text style={[styles.senderName, { color: colors.accent }]}>{item.user?.name || item.sender}</Text>
      )}
      
      {hasVoice ? (
        <VoiceNotePlayer 
          uri={isStreamMsg ? item.attachments[0].asset_url! : ''} 
          waveform={item.attachments[0].waveform as number[]} 
          isMe={isMe}
        />
      ) : hasImage || hasFile ? (
        <View style={styles.imageRow}>
          {hasImage ? (
            <Image 
              source={{ uri: isStreamMsg ? (item.attachments[0].image_url || item.attachments[0].asset_url || item.attachments[0].fallback) : item.image }} 
              style={styles.messageImage as any} 
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.messageImage, styles.fileIconContainer, { backgroundColor: colors.searchBar }]}>
              <Ionicons name="document-text" size={32} color={colors.accent} />
            </View>
          )}
          <View style={styles.imageMeta}>
            <Text style={[styles.imageFileName, { color: colors.success }]} numberOfLines={1} ellipsizeMode="middle">
              {isStreamMsg ? (item.attachments[0].title || (hasImage ? 'Image.jpg' : 'File')) : item.fileName}
            </Text>
            <Text style={[styles.imageFileSize, { color: colors.textSecondary }]}>
              {isStreamMsg ? (item.attachments[0].file_size ? `${(item.attachments[0].file_size / 1024).toFixed(1)} KB` : 'Stream') : item.fileSize}
            </Text>
          </View>
        </View>
      ) : (
        <Text style={[
          styles.messageText, 
          { color: isMe ? colors.bubbleMeText : colors.bubbleOtherText },
          emojiOnly ? { fontSize: 32, lineHeight: 40 } : null
        ]}>
          {item.text}
        </Text>
      )}

      <View style={styles.bubbleFooter}>
        <View style={[
          (hasImage || hasFile) ? styles.timeContainerImage : styles.timeContainer,
          emojiOnly ? { marginTop: 4 } : null
        ]}>
          <Text style={[styles.timeText, { color: colors.textSecondary }]}>{timeStr}</Text>
          {isMe && (
            <Ionicons 
              name={getReadStatus(item, channel) ? "checkmark-done" : "checkmark"} 
              size={14} 
              color={getReadStatus(item, channel) ? colors.success : colors.textSecondary} 
              style={{ marginLeft: 2 }} 
            />
          )}
        </View>
        {reactions.length > 0 && (
          <View style={styles.reactionListInline}>
            {reactions.map(r => {
              const count = item.reaction_counts[r];
              const hasOwnReaction = item.own_reactions?.some((or: any) => or.type === r);
              return (
                <View 
                  key={r} 
                  style={[
                    styles.reactionPill, 
                    { borderColor: colors.separator },
                    hasOwnReaction ? { backgroundColor: colors.accent, borderColor: colors.accent } : { backgroundColor: colors.searchBar }
                  ]}
                >
                  <Text style={styles.reactionEmoji}>
                    {REVERSE_EMOJI_MAP[r] || r}
                  </Text>
                  <Text style={[styles.reactionCount, { color: colors.textSecondary }, hasOwnReaction ? { color: '#FFFFFF' } : null]}>
                    {count}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#F7F7F8',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#C6C6C8',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backText: {
    fontSize: 17,
    color: '#007AFF',
    marginLeft: -4,
  },
  headerCenter: {
    alignItems: 'center',
    flex: 2,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 2,
  },
  profilePicContainer: {
    flex: 1,
    alignItems: 'flex-end',
  },
  profilePic: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  chatBackground: {
    flex: 1,
    backgroundColor: '#D1DEE3', // Fallback color if background image fails
  },
  listContent: {
    padding: 10,
    paddingBottom: 20,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageRowOther: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 14,
    borderRadius: 16,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  bubbleMe: {
    backgroundColor: '#E1FDB1',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
  },
  senderName: {
    color: '#007AFF',
    fontWeight: '500',
    fontSize: 14,
    marginBottom: 2,
  },
  messageTextContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
  },
  messageText: {
    fontSize: 16,
    color: '#000',
    lineHeight: 22,
    paddingBottom: 2,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    marginBottom: -2,
    position: 'relative',
    top: 2,
  },
  timeText: {
    fontSize: 10,
    color: '#8E8E93',
  },
  imageBubble: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 4,
    width: 250,
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  messageImage: {
    width: 70,
    height: 70,
    borderRadius: 8,
    marginRight: 10,
  },
  imageMeta: {
    flex: 1,
    justifyContent: 'center',
  },
  imageFileName: {
    fontSize: 15,
    color: '#34C759',
    fontWeight: '500',
    marginBottom: 4,
  },
  imageFileSize: {
    fontSize: 13,
    color: '#8E8E93',
  },
  timeContainerImage: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginRight: 6,
    marginBottom: 2,
    marginTop: -10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#F7F7F8',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#C6C6C8',
  },
  attachButton: {
    padding: 8,
    paddingRight: 12,
  },
  textInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#C6C6C8',
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 40,
    maxHeight: 100,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    paddingTop: 0,
    paddingBottom: 0,
    color: '#000',
  },
  stickerButton: {
    marginLeft: 8,
    paddingBottom: 0,
  },
  micButton: {
    padding: 8,
    paddingLeft: 12,
  },
  replyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F7F7F8',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#C6C6C8',
  },
  replyBar: {
    width: 2,
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 1,
    marginRight: 10,
  },
  replyContent: {
    flex: 1,
  },
  replySender: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 2,
  },
  replyText: {
    fontSize: 14,
    color: '#3C3C43',
  },
  closeReply: {
    padding: 4,
  },
  replyPreviewInBubble: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,122,255,0.08)',
    borderRadius: 8,
    padding: 6,
    marginBottom: 6,
    overflow: 'hidden',
  },
  replyBarInline: {
    width: 2,
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 1,
    marginRight: 8,
  },
  replyContentInline: {
    flex: 1,
  },
  replySenderInline: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  replyTextInline: {
    fontSize: 12,
    color: '#444',
  },
  swipeReplyAction: {
    width: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emojiPickerContainer: {
    height: 250,
    backgroundColor: '#F7F7F8',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#C6C6C8',
  },
  emojiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
    justifyContent: 'center',
  },
  emojiItem: {
    padding: 12,
  },
  reactionList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    position: 'absolute',
    bottom: -12,
    zIndex: 10,
  },
  reactionListMe: {
    right: 12,
  },
  reactionListOther: {
    left: 12,
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 4,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  reactionPillOther: {
    backgroundColor: '#F1F1F4',
  },
  reactionPillOwn: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  reactionEmoji: {
    fontSize: 14,
    marginRight: 2,
  },
  reactionCount: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '500',
  },
  reactionCountOwn: {
    color: '#FFFFFF',
  },
  bubbleFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    minHeight: 20,
  },
  reactionListInline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  emojiOnlyBubble: {
    backgroundColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
    paddingHorizontal: 0,
  },
  jumboEmojiText: {
    fontSize: 40,
    lineHeight: 50,
  },
  timeContainerEmojiOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    marginTop: -10,
  },
  messageAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
    alignSelf: 'flex-end',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fileIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F1F4',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  attachmentMenu: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
  },
  attachmentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5EA',
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  optionText: {
    fontSize: 17,
    color: '#000',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  waveformBar: {
    width: 2,
    marginHorizontal: 1,
    borderRadius: 1,
    alignSelf: 'center',
  },
  recordingOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    height: 60,
  },
  recordingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 70,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF3B30',
    marginRight: 6,
  },
  recordingTimer: {
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
  },
  recordingWaveform: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    height: 30,
  },
  cancelRecordingButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopRecordingButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  avatarText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  callMenu: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 100 : 80,
    right: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    width: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 10,
    overflow: 'hidden',
  },
  callOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
  },
  callOptionIcon: {
    marginRight: 12,
  },
  callOptionText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
  },
  callMenuSeparator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E5EA',
    marginHorizontal: 15,
  },
  reactionOverlayContainer: {
    flex: 1,
  },
  emojiMenu: {
    position: 'absolute',
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 1000,
  },
  emojiMenuItem: {
    paddingHorizontal: 8,
  },
  emojiMenuText: {
    fontSize: 28,
  },
});
