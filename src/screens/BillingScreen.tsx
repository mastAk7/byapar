import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AddBranchBottomSheet, { BranchFormData } from '../components/ui/AddBranchBottomSheet';
import { useBranchGuard } from '../hooks';
import { BranchRepository } from '../middleware/repositories/BranchRepository';

export default function BillingScreen() {
  const router = useRouter();
  const { hasBranch, onBranchAdded } = useBranchGuard();

  const handleAddBranch = async (data: BranchFormData) => {
    try {
      await BranchRepository.create({
        name: data.shopName.trim(),
        address: data.address?.trim() || '',
        gstin: data.gstin?.trim() || '',
        ownerName: '',
        state: '',
        pinCode: '',
        syncStatus: 'pending',
      });
      onBranchAdded();
    } catch (e) {
      console.error('[BillingScreen] Failed to add branch:', e);
    }
  };

  if (hasBranch === false) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#000', marginBottom: 8, textAlign: 'center' }}>
            Set Up Your Shop First
          </Text>
          <Text style={{ fontSize: 14, color: '#666', textAlign: 'center' }}>
            You need to add a branch before creating bills.
          </Text>
        </View>
        <AddBranchBottomSheet
          visible={true}
          onClose={() => {}}
          onAddBranch={handleAddBranch}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerLeft} onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Bill</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title}>Select Business Type</Text>
        <Text style={styles.subtitle}>Choose how you want to create your bill</Text>

        {/* B2B Button */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/create-b2b-bill')}
        >
          <View style={styles.cardIcon}>
            <Feather name="briefcase" size={32} color="#E0A844" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>B2B (Business to Business)</Text>
            <Text style={styles.cardDescription}>
              For transactions with other businesses, includes GST
            </Text>
          </View>
          <Feather name="chevron-right" size={24} color="#999" />
        </TouchableOpacity>

        {/* B2C Button */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/create-b2c-bill')}
        >
          <View style={styles.cardIcon}>
            <Feather name="user" size={32} color="#3B82F6" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>B2C (Business to Customer)</Text>
            <Text style={styles.cardDescription}>
              For retail customers, simplified billing process
            </Text>
          </View>
          <Feather name="chevron-right" size={24} color="#999" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
  },
  headerLeft: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 32,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  cardIcon: {
    width: 60,
    height: 60,
    backgroundColor: '#F5F5F5',
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});
