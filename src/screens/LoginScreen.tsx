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
import { CONFIG } from '../config/constants';

export default function LoginScreen() {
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
        params: { phoneNumber: fullPhone },
      });
    } catch (err: any) {
      console.error('[LoginScreen] Error:', err);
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
              <Text style={styles.title}>Login Business Account</Text>
              <Text style={styles.subtitle}>
                Login with your mobile number. We&apos;ll send an OTP to verify.
              </Text>
            </View>

            {/* --- Phone Input --- */}
            <View style={styles.formContainer}>
              <FormLabel>Mobile Number</FormLabel>
              <PhoneInput value={mobile} onChangeText={setMobile} />

              {/* Signup Link */}
              <TouchableOpacity
                style={styles.loginLink}
                onPress={() => router.push('/create-account')}
              >
                <Text style={styles.loginLinkText}>I don&apos;t have an account</Text>
              </TouchableOpacity>
            </View>

            {/* --- Footer --- */}
            <View style={styles.footer}>
              <PrimaryButton
                title={loading ? 'Sending...' : 'Continue'}
                onPress={handleContinue}
                disabled={!isFormValid || loading}
              />

              {CONFIG.SKIP_AUTH && (
                <TouchableOpacity
                  style={styles.devSkipButton}
                  onPress={() => router.replace('/dashboard')}
                >
                  <Text style={styles.devSkipText}>[DEV] Skip Auth → Dashboard</Text>
                </TouchableOpacity>
              )}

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
  devSkipButton: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderStyle: 'dashed',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  devSkipText: {
    fontSize: 12,
    color: '#999',
    fontWeight: '500',
  },
});

