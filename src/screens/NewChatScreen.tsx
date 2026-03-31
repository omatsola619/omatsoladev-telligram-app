import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { chatClient } from '../lib/streamChat';
import { createChannel } from '../lib/chatService';
import { Ionicons } from '@expo/vector-icons';
import type { UserResponse } from 'stream-chat';

export default function NewChatScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [groupName, setGroupName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let unmounted = false;
    const fetchUsers = async () => {
      try {
        if (!chatClient.userID) return;
        const response = await chatClient.queryUsers({ id: { $ne: chatClient.userID } } as any, { last_active: -1 }, { limit: 100 });
        if (!unmounted) {
          setUsers(response.users);
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to fetch users:', err);
        setLoading(false);
      }
    };
    fetchUsers();
    return () => {
      unmounted = true;
    };
  }, []);

  const toggleUser = (userId: string) => {
    setSelectedUsers(prev => {
      const newSet = new Set(prev);
      if (newSet.has(userId)) newSet.delete(userId);
      else newSet.add(userId);
      return newSet;
    });
  };

  const handleCreateGroup = async () => {
    if (selectedUsers.size === 0) return;
    
    // Group requires a name
    if (selectedUsers.size > 1 && !groupName.trim()) {
      Alert.alert('Group Name Required', 'Please enter a name for your group chat.');
      return;
    }

    setIsCreating(true);
    try {
      const selectedIds = Array.from(selectedUsers);
      const channelData = selectedIds.length > 1 ? { name: groupName.trim() } : {};
      const channel = await createChannel(selectedIds, channelData);
      navigation.goBack(); // clear new chat screen
      navigation.navigate('ChatScreen', { channelId: channel.id });
    } catch (err) {
      console.error('Failed to create channel:', err);
      Alert.alert('Error', 'Failed to start chat. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const renderItem = ({ item }: { item: UserResponse }) => {
    const isSelected = selectedUsers.has(item.id);
    return (
      <TouchableOpacity 
        style={[styles.userItem, { backgroundColor: colors.background }]}
        onPress={() => toggleUser(item.id)}
      >
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
            <Ionicons name="person" size={24} color="#fff" />
          </View>
        )}
        <View style={styles.userInfo}>
          <Text style={[styles.userName, { color: colors.text }]}>{item.name || item.id}</Text>
          {item.online && <Text style={{ color: '#34A853', fontSize: 12 }}>Online</Text>}
        </View>
        <Ionicons 
          name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} 
          size={24} 
          color={isSelected ? colors.accent : colors.separator} 
        />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.separator }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.headerBtnText, { color: colors.accent }]}>Cancel</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>New Message</Text>
        {selectedUsers.size > 0 ? (
          <TouchableOpacity onPress={handleCreateGroup} disabled={isCreating}>
            {isCreating ? <ActivityIndicator size="small" color={colors.accent} /> : <Text style={[styles.headerBtnText, { color: colors.accent, fontWeight: '600' }]}>Next</Text>}
          </TouchableOpacity>
        ) : (
          <View style={{ width: 50 }} /> // Placeholder
        )}
      </View>

      {selectedUsers.size > 1 && (
        <View style={[styles.groupNameContainer, { borderBottomColor: colors.separator }]}>
          <TextInput
            style={[styles.groupNameInput, { color: colors.text }]}
            placeholder="Type a group name..."
            placeholderTextColor={colors.textSecondary}
            value={groupName}
            onChangeText={setGroupName}
            autoFocus
          />
        </View>
      )}

      {loading ? (
        <View style={styles.centered}>
          <Text style={{ color: colors.textSecondary }}>Loading users...</Text>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtnText: { fontSize: 17, minWidth: 50 },
  headerTitle: { fontSize: 18, fontWeight: '600' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  userItem: {
    flexDirection: 'row',
    padding: 16,
    alignItems: 'center',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  userName: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 82,
  },
  groupNameContainer: {
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupNameInput: {
    fontSize: 17,
    paddingVertical: 8,
  },
});
