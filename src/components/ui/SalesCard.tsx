import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface SalesCardProps {
  label: string;
  value: string;
  trendIcon: React.ReactNode;
  trendText: string;
  trendDirection: 'up' | 'down';
}

export default function SalesCard({
  label,
  value,
  trendIcon,
  trendText,
  trendDirection,
}: SalesCardProps) {
  return (
    <View style={styles.salesCard}>
      <Text style={styles.salesLabel}>{label}</Text>
      <Text style={styles.salesValue}>{value}</Text>
      <View style={styles.trendRow}>
        {trendIcon}
        <Text style={trendDirection === 'up' ? styles.trendTextUp : styles.trendTextDown}>
          {' '}
          {trendText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  salesCard: {
    width: 140,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  salesLabel: {
    fontSize: 13,
    color: '#888',
    marginBottom: 8,
  },
  salesValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trendTextUp: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '600',
  },
  trendTextDown: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
});
