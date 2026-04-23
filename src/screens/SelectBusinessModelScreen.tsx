import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Platform, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from '../components/ui/PrimaryButton';
import ScreenHeader from '../components/ui/ScreenHeader';
import SelectionCard from '../components/ui/SelectionCard';

type BusinessModel = 'B2B' | 'B2C' | null;

export default function SelectBusinessModelScreen() {
  const router = useRouter();
  const [selection, setSelection] = useState<BusinessModel>(null);

  const handleContinue = () => {
    if (selection === 'B2C') {
      router.push('/create-b2c-bill');
    } else if (selection === 'B2B') {
      router.push('/create-b2b-bill');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.inner}>
        {/* --- Header --- */}
        <View>
          <ScreenHeader
            title="Select Business Model"
            subtitle="How do you primarily operate your business?"
            onBackPress={() => router.back()}
          />
        </View>

        {/* --- Selection Cards --- */}
        <View style={styles.selectionContainer}>
          <SelectionCard
            icon={<Feather name="briefcase" size={24} color="#000" />}
            title="B2B (Wholesale)"
            description="I sell primarily to other businesses, retailers, or bulk buyers."
            isSelected={selection === 'B2B'}
            onPress={() => setSelection('B2B')}
          />

          <SelectionCard
            icon={<Feather name="shopping-bag" size={24} color="#000" />}
            title="B2C (Retail)"
            description="I sell directly to individual customers and end-users."
            isSelected={selection === 'B2C'}
            onPress={() => setSelection('B2C')}
          />
        </View>

        {/* --- Footer --- */}
        <View style={styles.footer}>
          <PrimaryButton
            title="Continue"
            onPress={handleContinue}
            disabled={!selection}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'android' ? 10 : 20,
    paddingBottom: 20,
    justifyContent: 'space-between',
  },

  // Selection Container
  selectionContainer: {
    flex: 1,
    justifyContent: 'center',
    gap: 20,
  },

  // Footer
  footer: {
    paddingTop: 20,
  },
});
