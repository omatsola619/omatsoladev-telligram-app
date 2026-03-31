import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

const TAB_ICONS: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  Contacts: 'person-circle-outline',
  Calls: 'call-outline',
  Chats: 'chatbubbles-outline',
  Settings: 'settings-outline',
};

const TAB_ICONS_ACTIVE: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  Contacts: 'person-circle-outline',
  Calls: 'call-outline',
  Chats: 'chatbubbles',
  Settings: 'settings-outline',
};

export default function LiquidGlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  // One animated value per tab for the bubble
  const bubbleAnims = useRef(
    state.routes.map((_, i) => new Animated.Value(i === state.index ? 1 : 0))
  ).current;

  useEffect(() => {
    state.routes.forEach((_, i) => {
      Animated.spring(bubbleAnims[i], {
        toValue: i === state.index ? 1 : 0,
        useNativeDriver: true,
        damping: 15,
        stiffness: 140,
        mass: 0.7,
      }).start();
    });
  }, [state.index]);

  return (
    <View style={[styles.wrapper, { paddingBottom: insets.bottom > 0 ? insets.bottom : 16 }]}>
      {/* The main frosted pill */}
      <View style={styles.outerPill}>
        {/* Frosted blur background — cross-platform safe tint */}
        <BlurView
          intensity={Platform.OS === 'android' ? 60 : 75}
          tint={Platform.OS === 'android' ? 'light' : 'systemMaterial'}
          style={StyleSheet.absoluteFill}
        />

        {/* Very faint white wash over the blur */}
        <View style={styles.whitewash} />

        {/* Thin top-highlight edge to catch "light" */}
        <View style={styles.topEdge} />
        <View style={styles.bottomEdge} />

        {/* Tabs row */}
        <View style={styles.tabsRow}>
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const { options } = descriptors[route.key];
            const label = String(options.tabBarLabel ?? route.name);
            const badge = options.tabBarBadge;

            const bubbleScale = bubbleAnims[index].interpolate({
              inputRange: [0, 1],
              outputRange: [0.7, 1],
            });
            const bubbleOpacity = bubbleAnims[index];
            const contentShift = bubbleAnims[index].interpolate({
              inputRange: [0, 1],
              outputRange: [0, -1],
            });

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            return (
              <TouchableOpacity
                key={route.key}
                onPress={onPress}
                activeOpacity={0.85}
                style={styles.tab}
              >
                {/* ---- Active inner liquid bubble ---- */}
                {isFocused && (
                  <Animated.View
                    style={[
                      styles.activeBubble,
                      {
                        opacity: bubbleOpacity,
                        transform: [{ scale: bubbleScale }],
                      },
                    ]}
                  >
                    {/* Inner blur — cross-platform safe tint */}
                    <BlurView
                      intensity={Platform.OS === 'android' ? 40 : 60}
                      tint={Platform.OS === 'android' ? 'light' : 'systemUltraThinMaterial'}
                      style={StyleSheet.absoluteFill}
                    />
                    {/* Iridescent shimmer: top-left highlight */}
                    <View style={styles.bubbleHighlight} />
                    {/* Subtle purple-blue tint */}
                    <View style={styles.bubbleTint} />
                  </Animated.View>
                )}

                {/* Icon + badge */}
                <Animated.View
                  style={{ transform: [{ translateY: contentShift }], alignItems: 'center' }}
                >
                  <View style={styles.iconWrap}>
                    {badge !== undefined && badge !== null && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{badge}</Text>
                      </View>
                    )}
                    <Ionicons
                      name={isFocused ? TAB_ICONS_ACTIVE[route.name] : TAB_ICONS[route.name]}
                      size={27}
                      color={isFocused ? '#0A84FF' : 'rgba(50,50,60,0.5)'}
                    />
                  </View>

                  {/* Label */}
                  <Text
                    style={[
                      styles.label,
                      { color: isFocused ? '#0A84FF' : 'rgba(50,50,60,0.5)', fontWeight: isFocused ? '600' : '400' },
                    ]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </Animated.View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const PILL_HEIGHT = 76;

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  outerPill: {
    width: width - 36,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    overflow: 'hidden',
    // Glass border
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.6)',
    // Floating shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 14,
    // Android needs a real background since BlurView is less effective there
    backgroundColor: Platform.OS === 'android' ? 'rgba(240,240,248,0.92)' : 'transparent',
  },
  whitewash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  topEdge: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.80)',
    borderRadius: 1,
  },
  bottomEdge: {
    position: 'absolute',
    bottom: 0,
    left: 20,
    right: 20,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.30)',
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    height: PILL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  // ---- Active bubble ----
  activeBubble: {
    position: 'absolute',
    width: 80,
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
    // Slight border on the bubble
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.70)',
    // soft inner shadow
    shadowColor: '#A78BFA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    backgroundColor: Platform.OS === 'android' ? 'rgba(220,220,240,0.85)' : 'transparent',
  },
  bubbleHighlight: {
    position: 'absolute',
    top: 3,
    left: 8,
    width: 40,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  bubbleTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(167,139,250,0.10)', // faint purple-violet
  },

  // Icon
  iconWrap: {
    position: 'relative',
    marginBottom: 2,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    backgroundColor: '#FF3B30',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 13,
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
});
