import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

interface PhoneInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  countryCode?: string;
  onCountryCodePress?: () => void;
}

export default function PhoneInput({
  value,
  onChangeText,
  placeholder = '98765 43210',
  countryCode = '+91',
  onCountryCodePress,
}: PhoneInputProps) {
  void onCountryCodePress;
  return (
    <View style={styles.phoneInputContainer}>
      <View style={styles.countryCode}>
        <Text style={styles.countryText}>{countryCode}</Text>
      </View>
      <TextInput
        style={styles.phoneInput}
        placeholder={placeholder}
        keyboardType="phone-pad"
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor="#ccc"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  phoneInputContainer: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    height: 56,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  countryCode: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    backgroundColor: '#fafafa',
    borderRightWidth: 1,
    borderRightColor: '#eee',
  },
  countryText: {
    fontSize: 12,
    color: '#000',
    marginRight: 4,
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#000',
  },
});
