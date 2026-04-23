import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface GreetingSectionProps {
  greeting: string;
  name: string;
}

export default function GreetingSection({ greeting, name }: GreetingSectionProps) {
  return (
    <View style={styles.greetingSection}>
      <Text style={styles.greetingSub}>{greeting}</Text>
      <Text style={styles.greetingMain}>{name}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  greetingSection: {
    marginBottom: 24,
  },
  greetingSub: {
    fontSize: 14,
    color: '#888',
    marginBottom: 4,
  },
  greetingMain: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
});
