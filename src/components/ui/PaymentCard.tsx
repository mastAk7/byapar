import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface PaymentCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  variant?: 'dark' | 'light';
  showBackground?: boolean;
  onPress?: () => void;
}

export default function PaymentCard({
  icon,
  label,
  value,
  variant = 'light',
  showBackground = false,
  onPress,
}: PaymentCardProps) {
  const isDark = variant === 'dark';

  const content = (
    <>
      <View style={styles.paymentHeader}>
        {icon}
        <Text style={isDark ? styles.darkCardLabel : styles.lightCardLabel}>{label}</Text>
      </View>
      <Text style={isDark ? styles.darkCardValue : styles.lightCardValue}>{value}</Text>
      {showBackground && isDark && (
        <View style={styles.bgArrow}>{React.cloneElement(icon as React.ReactElement, {
          size: 80,
          color: 'rgba(255,255,255,0.05)',
        })}</View>
      )}
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity 
        style={[styles.paymentCard, isDark ? styles.darkCard : styles.lightCard]} 
        onPress={onPress}
        activeOpacity={0.8}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.paymentCard, isDark ? styles.darkCard : styles.lightCard]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  paymentCard: {
    flex: 1,
    borderRadius: 16,
    padding: 20,
    height: 120,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
    overflow: 'hidden',
    position: 'relative',
  },
  darkCard: {
    backgroundColor: '#111',
  },
  lightCard: {
    backgroundColor: '#fff',
  },
  paymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  darkCardLabel: {
    color: '#ccc',
    fontSize: 13,
  },
  lightCardLabel: {
    color: '#666',
    fontSize: 13,
  },
  darkCardValue: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
  },
  lightCardValue: {
    color: '#000',
    fontSize: 24,
    fontWeight: '700',
  },
  bgArrow: {
    position: 'absolute',
    right: -20,
    bottom: -20,
    transform: [{ rotate: '-15deg' }],
  },
});
