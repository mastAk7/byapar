import { router } from 'expo-router';
import React, { useState, useEffect } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import OTPInput from '../components/ui/OTPInput';
import PrimaryButton from '../components/ui/PrimaryButton';
import ScreenHeader from '../components/ui/ScreenHeader';
import SuccessMessage from '../components/ui/SuccessMessage';
import TimerDisplay from '../components/ui/TimerDisplay';
import { useToast } from '../context/ToastContext';
import { useDatabase } from '../context/DatabaseContext';
import { useSMSReader } from '../hooks/useSMSReader';
import { authService } from '../services/authService';
import { humanizeError } from '../utils/errorHandler';
import { otpStringToArray } from '../utils/otpUtils';

export default function VerifyAccountScreen() {
  const { showToast } = useToast();
  const { initializeDatabase } = useDatabase();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isVerified, setIsVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(60); // Start with 60s countdown

  // Auto-fill OTP when SMS is received (Android: SMS User Consent API, iOS: textContentType)
  useSMSReader({
    onOTPReceived: (otpString: string) => {
      const otpArray = otpStringToArray(otpString);
      if (otpArray.length === 6) {
        setOtp(otpArray);
        showToast('OTP auto-filled from SMS', 'info');
      }
    },
  });

  // Resend countdown timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout | undefined;

    if (resendCountdown > 0) {
      interval = setInterval(() => {
        setResendCountdown((prev) => prev - 1);
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [resendCountdown]);

  const handleOtpChange = (newOtp: string[]) => {
    setOtp(newOtp);
    if (isVerified) setIsVerified(false);
  };

  const isFilled = otp.every((digit) => digit !== '');

  const handleResendOTP = async () => {
    if (resendCountdown > 0 || resendLoading) return;

    setResendLoading(true);
    try {
      await authService.resendOTP();
      showToast('OTP resent successfully!', 'success');

      // Clear OTP fields
      setOtp(['', '', '', '', '', '']);

      // Start 60-second countdown
      setResendCountdown(60);
    } catch (err: any) {
      const humanizedError = humanizeError(err, { endpoint: 'resend-otp' });
      showToast(humanizedError, 'error');
    } finally {
      setResendLoading(false);
    }
  };

  const handleVerify = async () => {
    if (isFilled) {
      setLoading(true);
      try {
        const code = otp.join('');
        const syncResult = await authService.confirmCode(code);
        
        setIsVerified(true);
        Keyboard.dismiss();

        // Show success toast
        showToast('Account verified successfully!', 'success');

        // Initialize database if user has a business, then navigate
        if (!syncResult.new_user && syncResult.selectedBusiness?.db_name) {
          await initializeDatabase(syncResult.selectedBusiness.db_name);
        }

        setTimeout(() => {
          if (syncResult.new_user) {
            router.push('/setup-business');
          } else {
            router.replace('/dashboard');
          }
        }, 800);
      } catch (err: any) {
        const humanizedError = humanizeError(err, { endpoint: 'verify-account' });
        showToast(humanizedError, 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.contentContainer}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.inner}>
            <View>
              <ScreenHeader
                title="Verify Your Account"
                subtitle="We've sent a 6-digit code to your mobile number."
              />

              <View style={styles.otpSection}>
                <OTPInput
                  length={6}
                  value={otp}
                  onChange={handleOtpChange}
                  isVerified={isVerified}
                />
              </View>

              <View style={styles.statusContainer}>
                {isVerified ? (
                  <SuccessMessage message="Verified Successfully!" />
                ) : (
                  <TimerDisplay
                    initialSeconds={resendCountdown}
                    isActive={!isVerified}
                    onTimerEnd={() => {}}
                    onResendPress={handleResendOTP}
                    isResending={resendLoading}
                    isCountingDown={resendCountdown > 0}
                  />
                )}
              </View>
            </View>

            <View style={styles.footer}>
              <PrimaryButton
                title={loading ? 'Verifying...' : (isVerified ? 'Verified' : 'Verify & Continue')}
                onPress={handleVerify}
                disabled={!isFilled || isVerified || loading}
              />
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
    paddingBottom: 24,
    justifyContent: 'flex-start',
  },
  otpSection: {
    marginTop: 40,
    marginBottom: 28,
  },
  statusContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendContainer: {
    marginTop: 20,
    alignItems: 'center',
  },
  resendButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  resendText: {
    fontSize: 14,
    color: '#4A9FFF',
    fontWeight: '500',
    textAlign: 'center',
  },
  resendTextDisabled: {
    color: '#999',
  },
  footer: {
    marginTop: 'auto',
    paddingTop: 32,
    paddingBottom: 0,
  },
});
