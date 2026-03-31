import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { chatClient } from '../lib/streamChat';
import { createChannel } from '../lib/chatService';
import { Ionicons } from '@expo/vector-icons';
import type { UserResponse } from 'stream-chat';

export default function ContactsScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unmounted = false;
    const fetchUsers = async () => {
      try {
        if (!chatClient.userID) return;
        // Fetch all users except the current one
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

  const handleUserPress = async (user: UserResponse) => {
    try {
      // Create or get 1-on-1 channel
      const channel = await createChannel([user.id]);
      navigation.navigate('ChatScreen', { channelId: channel.id });
    } catch (err) {
      console.error('Failed to create channel:', err);
    }
  };

  const renderItem = ({ item }: { item: UserResponse }) => {
    return (
      <TouchableOpacity 
        style={[styles.userItem, { backgroundColor: colors.background }]}
        onPress={() => handleUserPress(item)}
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
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.separator }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Contacts</Text>
      </View>
      {loading ? (
        <View style={styles.centered}>
          <Text style={{ color: colors.textSecondary }}>Loading contacts...</Text>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={{ color: colors.textSecondary }}>No contacts found.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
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
});
