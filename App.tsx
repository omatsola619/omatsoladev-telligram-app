import React, { useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import TabNavigator from './src/navigation/TabNavigator';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ChatScreen from './src/screens/ChatScreen';
import { ThemeProvider } from './src/theme/ThemeContext';
import { AuthProvider, useAuth } from './src/theme/AuthContext';
import { useTheme } from './src/theme/ThemeContext';
import SignupScreen from './src/screens/SignupScreen';
import LoginScreen from './src/screens/LoginScreen';
import { View, ActivityIndicator } from 'react-native';
import { useStreamChat } from './src/hooks/useStreamChat';
import NewChatScreen from './src/screens/NewChatScreen';

const Stack = createNativeStackNavigator();

function MainStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={TabNavigator} />
      <Stack.Screen name="ChatScreen" component={ChatScreen} />
      <Stack.Screen name="NewChatScreen" component={NewChatScreen} />
    </Stack.Navigator>
  );
}

function RootNavigation() {
  const { session, loading, user } = useAuth();
  const { isDark } = useTheme();
  const [currentScreen, setCurrentScreen] = useState<'login' | 'signup'>('signup');

  // Initialises the Stream Chat client once the user is logged in,
  // and disconnects automatically on sign-out.
  const { isConnecting: streamConnecting } = useStreamChat();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0A84FF" />
      </View>
    );
  }

  if (!session) {
    return currentScreen === 'signup' ? (
      <SignupScreen
        onNavigateLogin={() => setCurrentScreen('login')}
        onCancel={() => console.log('Cancel')}
      />
    ) : (
      <LoginScreen
        onNavigateSignup={() => setCurrentScreen('signup')}
        onCancel={() => console.log('Cancel')}
      />
    );
  }

  // Show a brief spinner while the Stream Chat WS connection is established.
  if (streamConnecting) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0A84FF" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <MainStack />
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AuthProvider>
          <NavigationContainer>
            <RootNavigation />
          </NavigationContainer>
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
