import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface InfoMessageProps {
  message: string;
  icon?: string;
}

export default function InfoMessage({ message, icon = 'ⓘ' }: InfoMessageProps) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoIcon}>{icon}</Text>
      <Text style={styles.infoText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  infoIcon: {
    color: '#999',
    fontSize: 12,
    marginRight: 6,
  },
  infoText: {
    color: '#999',
    fontSize: 13,
    lineHeight: 18,
  },
});
