import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useTheme } from '../theme/ThemeContext';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

interface VoiceNotePlayerProps {
  uri: string;
  waveform?: number[];
  isMe?: boolean;
}

export default function VoiceNotePlayer({ uri, waveform, isMe }: VoiceNotePlayerProps) {
  const { colors, isDark } = useTheme();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const togglePlayback = () => {
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  const progress = status.duration > 0 ? status.currentTime / status.duration : 0;
  
  // Default waveform if none provided
  const displayWaveform = waveform && waveform.length > 0 
    ? waveform 
    : Array.from({ length: 30 }, () => Math.random() * 0.8 + 0.2);

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={togglePlayback} style={styles.playButton}>
        <Ionicons 
          name={status.playing ? "pause" : "play"} 
          size={24} 
          color={isMe ? colors.bubbleMeText : colors.bubbleOtherText} 
        />
      </TouchableOpacity>
      
      <View style={styles.waveformContainer}>
        {displayWaveform.map((h, i) => {
          const barProgress = i / displayWaveform.length;
          const isPlayed = progress > barProgress;
          
          return (
            <View 
              key={i} 
              style={[
                styles.waveformBar, 
                { 
                  height: Math.max(4, h * 25), 
                  backgroundColor: isPlayed 
                    ? colors.accent 
                    : (isMe ? (isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,122,255,0.2)') : (isDark ? '#48484A' : '#C6C6C8'))
                }
              ]} 
            />
          );
        })}
      </View>
      
      <Text style={[styles.durationText, { color: isMe ? colors.bubbleMeText : colors.bubbleOtherText, opacity: 0.7 }]}>
        {formatTime(status.duration > 0 ? status.currentTime : 0)}
      </Text>
    </View>
  );
}

function formatTime(seconds: number) {
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    minWidth: 200,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  waveformContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 30,
    marginRight: 10,
  },
  waveformBar: {
    width: 2,
    marginHorizontal: 1,
    borderRadius: 1,
  },
  durationText: {
    fontSize: 12,
    color: '#8E8E93',
    width: 35,
  },
});
