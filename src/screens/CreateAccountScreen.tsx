import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  StatusBar
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import FormLabel from '../components/ui/FormLabel';
import PhoneInput from '../components/ui/PhoneInput';
import PrimaryButton from '../components/ui/PrimaryButton';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { humanizeError } from '../utils/errorHandler';

export default function CreateAccountScreen() {
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);

  const isFormValid = mobile.length >= 10;

  const handleContinue = async () => {
    setLoading(true);
    try {
      const fullPhone = `+91${mobile}`;
      await authService.signInWithPhoneNumber(fullPhone);

      // Show success toast
      showToast('OTP sent to your number', 'success');

      router.push({
        pathname: '/verify-account',
        params: { phoneNumber: fullPhone }
      });
    } catch (err: any) {
      console.error('[CreateAccountScreen] Error:', err);
      const humanizedError = humanizeError(err, { endpoint: '' });
      showToast(humanizedError, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.contentContainer}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={[styles.inner, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            {/* --- Header --- */}
            <View style={styles.header}>
              <Text style={styles.title}>Create Business Account</Text>
              <Text style={styles.subtitle}>
                Sign up with your mobile number. We&apos;ll send an OTP to verify.
              </Text>
            </View>

            {/* --- Phone Input --- */}
            <View style={styles.formContainer}>
              <FormLabel>Mobile Number</FormLabel>
              <PhoneInput value={mobile} onChangeText={setMobile} />

              {/* Login Link */}
              <TouchableOpacity
                style={styles.loginLink}
                onPress={() => router.push('/login')}
              >
                <Text style={styles.loginLinkText}>Have an account? Login</Text>
              </TouchableOpacity>
            </View>

            {/* --- Footer --- */}
            <View style={styles.footer}>
              <PrimaryButton
                title={loading ? 'Sending...' : 'Continue'}
                onPress={handleContinue}
                disabled={!isFormValid || loading}
              />

              <Text style={styles.legalText}>
                By continuing you accept our{' '}
                <Text style={{ textDecorationLine: 'underline' }}>Terms</Text> &{' '}
                <Text style={{ textDecorationLine: 'underline' }}>Privacy</Text>.
              </Text>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  contentContainer: {
    flex: 1,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    justifyContent: 'flex-start',
  },

  // Header Styles
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
    marginBottom: 12,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
    minHeight: 44,
  },

  // Form Styles
  formContainer: {
    marginTop: 16,
  },

  // Link
  loginLink: {
    marginTop: 16,
  },
  loginLinkText: {
    color: '#E0A844',
    fontSize: 15,
    fontWeight: '500',
  },

  // Dev Skip Button
  devSkipButton: {
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  devSkipText: {
    color: '#999',
    fontSize: 13,
    fontWeight: '400',
    textDecorationLine: 'underline',
  },

  // Footer
  footer: {
    marginTop: 'auto',
    paddingTop: 24,
    gap: 16,
  },
  legalText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    lineHeight: 18,
  },
});
