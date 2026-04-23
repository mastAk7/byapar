import { Feather } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface TimerDisplayProps {
  initialSeconds?: number;
  onTimerEnd?: () => void;
  isActive?: boolean;
  onResendPress?: () => void;
  isResending?: boolean;
  isCountingDown?: boolean;
}

export default function TimerDisplay({
  initialSeconds = 60,
  onTimerEnd,
  isActive = true,
  onResendPress,
  isResending = false,
  isCountingDown = true,
}: TimerDisplayProps) {
  const [seconds, setSeconds] = useState(initialSeconds);

  // Reset seconds when initialSeconds changes
  useEffect(() => {
    setSeconds(initialSeconds);
  }, [initialSeconds]);

  // Countdown timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (seconds > 0 && isActive) {
      interval = setInterval(() => {
        setSeconds((prev) => {
          if (prev === 1 && onTimerEnd) {
            onTimerEnd();
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [seconds, isActive, onTimerEnd]);

  if (!isActive) return null;

  const showResendButton = !isCountingDown && seconds === 0;

  const handlePress = () => {
    if (onResendPress) {
      onResendPress();
    }
  };

  return (
    <TouchableOpacity
      style={styles.timerContainer}
      onPress={handlePress}
      disabled={isCountingDown || isResending}
      activeOpacity={showResendButton ? 0.7 : 1}
    >
      <Feather name="clock" size={14} color={showResendButton ? '#4A9FFF' : '#999'} />
      <Text style={[
        styles.timerText,
        showResendButton && styles.resendText
      ]}>
        {isResending
          ? 'Sending...'
          : showResendButton
          ? 'Resend OTP'
          : `Resend in ${seconds}s`}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  timerText: {
    color: '#999',
    fontSize: 14,
  },
  resendText: {
    color: '#4A9FFF',
    fontWeight: '500',
  },
});
