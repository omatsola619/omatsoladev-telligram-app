import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, SafeAreaView, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { supabase } from '../lib/supabase';

interface Props {
  onNavigateSignup?: () => void;
  onNext?: () => void;
  onCancel?: () => void;
}

export default function LoginScreen({ onNavigateSignup, onNext, onCancel }: Props) {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in both email and password.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);

    if (error) {
      Alert.alert('Login Error', error.message);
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
          <TouchableOpacity onPress={handleLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Text style={[styles.headerButton, styles.headerButtonBold, { color: colors.accent }]}>Next</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Title Area */}
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: colors.text }]}>Log In</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Please enter your email and password.
          </Text>
        </View>

        {/* Input Area */}
        <View style={styles.inputContainer}>
          {renderInputField('Email', email, setEmail, 'email', 'Your email address')}
          {renderInputField('Password', password, setPassword, 'password', 'Your password', true)}
        </View>

        {/* Toggle link */}
        <TouchableOpacity style={styles.toggleLink} onPress={onNavigateSignup}>
          <Text style={[styles.toggleText, { color: colors.accent }]}>Don't have an account? Sign up</Text>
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
