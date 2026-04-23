/**
 * WelcomeScreen Component
 * Initial onboarding screen with app branding
 */

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const WelcomeScreen: React.FC = () => {
  const navigated = useRef(false);

  const handleScreenTap = () => {
    if (navigated.current) return;
    navigated.current = true;
    router.push('/onboarding');
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!navigated.current) {
        navigated.current = true;
        router.push('/onboarding');
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <StatusBar barStyle="dark-content" />
      <LinearGradient
        colors={['#FFFFFF', '#FFFEF5', '#FFF9E6']}
        locations={[0, 0.7, 1]}
        style={styles.gradient}
      >
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Tap anywhere to go to onboarding */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.tapableContainer}
          onPress={handleScreenTap}
        >
          {/* Top Bar */}
          {/* <View style={styles.topBar}>
            <TouchableOpacity onPress={handleSkipIntro}>
              <Text style={styles.skipText}>Skip Intro</Text>
            </TouchableOpacity>
          </View> */}

          {/* Content */}
          <View style={styles.centeredContent}>
          <View style={styles.logoContainer}>
            <View style={styles.logoDiamond} />
          </View>

          <View style={styles.titleContainer}>
            <Text style={styles.title}>Jewellers</Text>
            <Text style={[styles.title, styles.titleAccent]}>BM</Text>
          </View>

          <Text style={styles.tagline}>
            Daily gold rates • Payments • Inventory
          </Text>

          <Text style={styles.description}>
            Simple, fast, trusted.
          </Text>

          {/* <TouchableOpacity style={styles.button} onPress={handleGetStarted}>
            <Text style={styles.buttonText}>Get Started</Text>
            <Feather name="arrow-right" size={20} color="#FFFFFF" />
          </TouchableOpacity> */}
          </View>
        </TouchableOpacity>
        </SafeAreaView>
      </LinearGradient>
    </>
  );
};

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  tapableContainer: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 10,
    alignItems: 'flex-end',
  },
  skipText: {
    fontSize: 16,
    color: '#666666',
    fontWeight: '500',
  },
  centeredContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 60,
  },
  logoContainer: {
    marginBottom: 40,
    width: 100,
    height: 100,
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  logoDiamond: {
    width: 32,
    height: 32,
    backgroundColor: '#E0A844',
    transform: [{ rotate: '45deg' }],
  },
  logoText: {
    fontSize: 50,
  },
  titleContainer: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#1A1A1A',
  },
  titleAccent: {
    color: '#C59C5C',
    marginLeft: 8,
  },
  tagline: {
    fontSize: 16,
    color: '#1A1A1A',
    textAlign: 'center',
    marginBottom: 8,
    fontWeight: '500',
  },
  description: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
    maxWidth: 280,
    marginBottom: 50,
  },
  button: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
});

export default WelcomeScreen;
