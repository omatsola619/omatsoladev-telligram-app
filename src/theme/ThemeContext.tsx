import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, ThemeType, Colors } from './colors';

interface ThemeContextType {
  theme: ThemeType;
  colors: Colors;
  setTheme: (theme: ThemeType | 'system') => void;
  isDark: boolean;
  userThemeSelection: ThemeType | 'system';
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = '@user_theme_selection';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [userThemeSelection, setUserThemeSelection] = useState<ThemeType | 'system'>('system');

  useEffect(() => {
    // Load persisted theme selection
    const loadTheme = async () => {
      const storedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (storedTheme) {
        setUserThemeSelection(storedTheme as ThemeType | 'system');
      }
    };
    loadTheme();
  }, []);

  const setTheme = async (newTheme: ThemeType | 'system') => {
    setUserThemeSelection(newTheme);
    await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
  };

  // Determine active theme
  const activeTheme: ThemeType = userThemeSelection === 'system' 
    ? (systemColorScheme as ThemeType) || 'light' 
    : userThemeSelection;

  const currentColors = colors[activeTheme];

  return (
    <ThemeContext.Provider value={{ 
      theme: activeTheme, 
      colors: currentColors, 
      setTheme,
      isDark: activeTheme === 'dark',
      userThemeSelection,
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
