import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../theme/AuthContext';

interface SettingRowProps {
  icon: string;
  iconColor: string;
  label: string;
  rightElement?: React.ReactNode;
  onPress?: () => void;
  showArrow?: boolean;
}

const SettingRow: React.FC<SettingRowProps> = ({ icon, iconColor, label, rightElement, onPress, showArrow = true }) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity style={[styles.row, { backgroundColor: colors.surface }]} onPress={onPress}>
      <View style={[styles.iconContainer, { backgroundColor: iconColor }]}>
        <Ionicons name={icon as any} size={20} color="#fff" />
      </View>
      <View style={[styles.rowContent, { borderBottomColor: colors.separator }]}>
        <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
        <View style={styles.rowRight}>
          {rightElement}
          {showArrow && <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />}
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const navigation = useNavigation<any>();

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: signOut },
      ]
    );
  };

  // Get user details from metadata
  const username = user?.user_metadata?.username || 'User';
  const email = user?.email || '';
  const initial = username.charAt(0).toUpperCase();

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search Bar */}
      <View style={[styles.searchContainer, { backgroundColor: colors.searchBarBg }]}>
        <View style={[styles.searchBar, { backgroundColor: colors.searchBar }]}>
          <Ionicons name="search" size={20} color={colors.textSecondary} />
          <TextInput 
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search"
            placeholderTextColor={colors.textSecondary}
          />
        </View>
      </View>

      {/* Profile Section */}
      <TouchableOpacity style={[styles.profileSection, { backgroundColor: colors.surface }]}>
        <View style={[styles.avatarPlaceholder, { backgroundColor: colors.accent }]}>
          <Text style={styles.avatarInitial}>{initial}</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: colors.text }]}>{username}</Text>
          <Text style={[styles.profileSub, { color: colors.textSecondary }]}>{email}</Text>
          <Text style={[styles.profileSub, { color: colors.textSecondary }]}>@{username.toLowerCase()}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
      </TouchableOpacity>

      {/* Account Section */}
      <View style={styles.sectionSpacer} />
      <SettingRow 
        icon="person" 
        iconColor="#FF9500" 
        label="Edit Profile" 
      />
      <SettingRow 
        icon="add" 
        iconColor="#0A84FF" 
        label="Add Account" 
        showArrow={false}
      />

      {/* Actions Section */}
      <View style={styles.sectionSpacer} />
      <SettingRow 
        icon="bookmark" 
        iconColor="#0A84FF" 
        label="Saved Messages" 
      />
      <SettingRow 
        icon="call" 
        iconColor="#34C759" 
        label="Recent Calls" 
      />
      <SettingRow 
        icon="happy" 
        iconColor="#FF9500" 
        label="Stickers" 
        rightElement={
          <View style={styles.badge}>
            <Text style={styles.badgeText}>15</Text>
          </View>
        }
      />

      {/* General Section */}
      <View style={styles.sectionSpacer} />
      <SettingRow 
        icon="notifications" 
        iconColor="#FF3B30" 
        label="Notifications and Sounds" 
      />
      <SettingRow 
        icon="lock-closed" 
        iconColor="#8e8e93" 
        label="Privacy and Security" 
      />
      <SettingRow 
        icon="stats-chart" 
        iconColor="#34C759" 
        label="Data and Storage" 
      />
      <SettingRow 
        icon="color-palette" 
        iconColor="#0A84FF" 
        label="Appearance" 
        onPress={() => navigation.navigate('Appearance')}
      />

      {/* Logout Section */}
      <View style={styles.sectionSpacer} />
      <SettingRow 
        icon="log-out" 
        iconColor="#FF3B30" 
        label="Log Out" 
        showArrow={false}
        onPress={handleLogout}
      />

      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginTop: 10,
  },
  avatarPlaceholder: {
    width: 66,
    height: 66,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '600',
  },
  profileInfo: {
    flex: 1,
    marginLeft: 15,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 2,
  },
  profileSub: {
    fontSize: 14,
  },
  sectionSpacer: {
    height: 30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
  },
  iconContainer: {
    width: 30,
    height: 30,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingRight: 16,
    marginLeft: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: {
    fontSize: 17,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: '#0A84FF',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 8,
  },
  badgeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
