import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { Ionicons } from '@expo/vector-icons';

export default function AppearanceScreen() {
  const { theme, setTheme, colors, userThemeSelection } = useTheme();

  const options = [
    { id: 'system', label: 'System Default', icon: 'settings-outline' },
    { id: 'light', label: 'Light', icon: 'sunny-outline' },
    { id: 'dark', label: 'Dark', icon: 'moon-outline' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.separator }]}>
          {options.map((option, index) => {
            const isSelected = userThemeSelection === option.id;
            return (
              <React.Fragment key={option.id}>
                <TouchableOpacity
                  style={styles.row}
                  onPress={() => setTheme(option.id as any)}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons name={option.icon as any} size={22} color={colors.accent} style={styles.icon} />
                    <Text style={[styles.rowText, { color: colors.text }]}>{option.label}</Text>
                  </View>
                  {isSelected && (
                    <Ionicons name="checkmark" size={20} color={colors.accent} />
                  )}
                </TouchableOpacity>
                {index < options.length - 1 && (
                  <View style={[styles.separator, { backgroundColor: colors.separator, marginLeft: 48 }]} />
                )}
              </React.Fragment>
            );
          })}
        </View>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          If "System Default" is selected, Telligram will follow your phone's appearance settings.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
  },
  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 44,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    width: 32,
  },
  rowText: {
    fontSize: 17,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
  footerText: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 13,
  },
});
