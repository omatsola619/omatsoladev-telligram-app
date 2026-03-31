import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, SafeAreaView, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { supabase } from '../lib/supabase';

interface Props {
  onNavigateLogin?: () => void;
  onNext?: () => void;
  onCancel?: () => void;
}

export default function SignupScreen({ onNavigateLogin, onNext, onCancel }: Props) {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const handleSignup = async () => {
    if (!email || !password || !username) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          full_name: username,
        },
      },
    });

    setLoading(false);

    if (error) {
      Alert.alert('Signup Error', error.message);
    } else {
      Alert.alert('Success', 'Profile created! You can now log in.');
      if (onNavigateLogin) onNavigateLogin();
    }
  };

  const renderInputField = (label: string, value: string, setValue: (v: string) => void, fieldKey: string, placeholder: string, secure = false) => {
    const isFocused = focusedField === fieldKey;
    return (
      <View style={styles.fieldWrapper}>
        <View style={styles.fieldRow}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
          <TextInput
            style={[styles.textInput, { color: colors.text }]}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            value={value}
            onChangeText={setValue}
            onFocus={() => setFocusedField(fieldKey)}
            onBlur={() => setFocusedField(null)}
            secureTextEntry={secure}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <View style={[styles.bottomBorder, { backgroundColor: isFocused ? colors.accent : colors.separator }]} />
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onCancel}>
            <Text style={[styles.headerButton, { color: colors.accent }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSignup} disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Text style={[styles.headerButton, styles.headerButtonBold, { color: colors.accent }]}>Next</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Title Area */}
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: colors.text }]}>Sign Up</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Please enter your email, password, {'\n'} and choose a username.
          </Text>
        </View>

        {/* Input Area */}
        <View style={styles.inputContainer}>
          {renderInputField('Email', email, setEmail, 'email', 'Your email address')}
          {renderInputField('Password', password, setPassword, 'password', 'Your password', true)}
          {renderInputField('Username', username, setUsername, 'username', 'Your username')}
        </View>

        {/* Toggle link */}
        <TouchableOpacity style={styles.toggleLink} onPress={onNavigateLogin}>
          <Text style={[styles.toggleText, { color: colors.accent }]}>Already have an account? Log in</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  headerButton: {
    fontSize: 17,
  },
  headerButtonBold: {
    fontWeight: '600',
  },
  titleContainer: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 40,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: '400',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  inputContainer: {
    paddingHorizontal: 30,
  },
  fieldWrapper: {
    marginBottom: 20,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  fieldLabel: {
    fontSize: 17,
    width: 90,
  },
  textInput: {
    flex: 1,
    fontSize: 17,
    paddingHorizontal: 0,
  },
  bottomBorder: {
    height: 1.5,
    width: '100%',
  },
  toggleLink: {
    marginTop: 40,
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 16,
  },
});
