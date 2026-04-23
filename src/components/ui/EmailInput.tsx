import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

interface EmailInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  hasError?: boolean;
}

export default function EmailInput({
  value,
  onChangeText,
  placeholder = 'name@jewellery.com',
  hasError = false,
}: EmailInputProps) {
  return (
    <View style={[styles.emailInputContainer, hasError && styles.inputErrorBorder]}>
      <Feather name="mail" size={20} color="#888" style={{ marginRight: 10 }} />
      <TextInput
        style={styles.emailInput}
        placeholder={placeholder}
        keyboardType="email-address"
        autoCapitalize="none"
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor="#ccc"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  emailInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    height: 56,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },
  emailInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
  inputErrorBorder: {
    borderColor: '#FF3B30',
  },
});
