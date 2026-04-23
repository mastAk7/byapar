import React from 'react';
import { StyleSheet, Text } from 'react-native';

interface FormLabelProps {
  children: string;
}

export default function FormLabel({ children }: FormLabelProps) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#666',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
