import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import ChatsScreen from '../screens/ChatsScreen';
import ContactsScreen from '../screens/ContactsScreen';
import SettingsStack from './SettingsStack';
import { View, Text } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<
  string,
  { default: React.ComponentProps<typeof Ionicons>['name']; active: React.ComponentProps<typeof Ionicons>['name'] }
> = {
  Contacts: { default: 'person-circle-outline', active: 'person-circle-outline' },
  Calls:    { default: 'call-outline',           active: 'call-outline' },
  Chats:    { default: 'chatbubbles-outline',    active: 'chatbubbles' },
  Settings: { default: 'settings-outline',       active: 'settings-outline' },
};

function PlaceholderScreen({ title }: { title: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
      <Text style={{ fontSize: 18, color: colors.textSecondary }}>{title}</Text>
    </View>
  );
}

export default function TabNavigator() {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, size }) => {
          const icons = TAB_ICONS[route.name];
          if (!icons) return null;
          return (
            <Ionicons
              name={focused ? icons.active : icons.default}
              size={size}
              color={focused ? colors.accent : colors.textSecondary}
            />
          );
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.separator,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          letterSpacing: 0.1,
        },
      })}
    >
      <Tab.Screen
        name="Chats"
        component={ChatsScreen}
        options={{ tabBarBadge: 2 }}
      />
      <Tab.Screen name="Contacts" component={ContactsScreen} />
      <Tab.Screen name="Calls"    children={() => <PlaceholderScreen title="Calls" />} />
      <Tab.Screen name="Settings" component={SettingsStack} />
    </Tab.Navigator>
  );
}

import { StyleSheet } from 'react-native';
