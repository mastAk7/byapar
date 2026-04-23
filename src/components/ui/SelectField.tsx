import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface SelectFieldProps {
  label: string;
  value: string;
  placeholder?: string;
  onPress: () => void;
}

export default function SelectField({ label, value, placeholder = 'Select', onPress }: SelectFieldProps) {
  const handlePress = () => {
    Keyboard.dismiss();
    onPress();
  };

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.inputWrapper} onPress={handlePress}>
        <Text style={[styles.textInput, !value && styles.placeholderText]}>
          {value || placeholder}
        </Text>
        <Feather name="chevron-down" size={20} color="#666" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    height: 56,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    paddingVertical: 10,
  },
  placeholderText: {
    color: '#ccc',
  },
});
