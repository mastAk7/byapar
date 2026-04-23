import React, { useRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

interface OTPInputProps {
  length?: number;
  value: string[];
  onChange: (otp: string[]) => void;
  isVerified?: boolean;
}

export default function OTPInput({ length = 6, value, onChange, isVerified = false }: OTPInputProps) {
  const inputRefs = useRef<(TextInput | null)[]>([]);

  const handleChange = (text: string, index: number) => {
    // Only allow numbers
    const digits = text.replace(/\D/g, '');
    if (!digits && text.length > 0) return;

    // Handle full OTP paste/autofill (e.g. iOS textContentType="oneTimeCode")
    if (digits.length === length) {
      const newOtp = digits.split('');
      onChange(newOtp);
      inputRefs.current[length - 1]?.focus();
      return;
    }

    const newOtp = [...value];
    newOtp[index] = digits.slice(-1); // take last digit if somehow multiple
    onChange(newOtp);

    // Auto-focus next input if text is entered
    if (digits.length === 1 && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && value[index] === '' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.otpContainer}>
      {Array.from({ length }).map((_, index) => (
        <TextInput
          key={index}
          ref={(ref) => (inputRefs.current[index] = ref)}
          style={[
            styles.otpBox,
            isVerified
              ? styles.otpBoxVerified
              : value[index]
              ? styles.otpBoxFilled
              : null,
          ]}
          keyboardType="number-pad"
          maxLength={index === 0 ? 6 : 1}
          value={value[index]}
          onChangeText={(text) => handleChange(text, index)}
          onKeyPress={(e) => handleKeyPress(e, index)}
          editable={!isVerified}
          textContentType="oneTimeCode"
          autoComplete={index === 0 ? 'sms-otp' : 'off'}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  otpBox: {
    width: 48,
    height: 56,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '600',
    color: '#000',
    backgroundColor: '#fff',
  },
  otpBoxFilled: {
    borderColor: '#ccc',
  },
  otpBoxVerified: {
    borderColor: '#10B981',
    color: '#10B981',
    backgroundColor: '#F0FDF4',
  },
});
