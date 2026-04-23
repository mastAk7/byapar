import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BranchRepository } from '../../middleware/repositories/BranchRepository';

export type BottomTab = 'Home' | 'Sales' | 'Billing' | 'Inventory' | 'Customers';

interface BottomNavProps {
  activeTab: BottomTab;
  onSelect?: (tab: BottomTab) => void;
}

export default function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  const router = useRouter();

  const navigateWithProfileCheck = async (route: '/billing' | '/inventory' | '/sales') => {
    try {
      const branchData = await BranchRepository.getAll();
      // Only require profile completion when there is exactly 1 (default) branch and it's incomplete
      if (branchData.length === 1) {
        const firstBranch = branchData[0];
        if (!firstBranch.address?.trim() || !firstBranch.aadhaar?.trim()) {
          router.push('/complete-profile');
          return;
        }
      }
      router.push(route);
    } catch {
      router.push(route);
    }
  };

  const handlePress = (tab: BottomTab) => {
    if (onSelect) {
      onSelect(tab);
    }

    switch (tab) {
      case 'Home':
        router.push('/dashboard');
        break;
      case 'Sales':
        navigateWithProfileCheck('/sales');
        break;
      case 'Billing':
        navigateWithProfileCheck('/billing');
        break;
      case 'Inventory':
        navigateWithProfileCheck('/inventory');
        break;
      case 'Customers':
        router.push('/dashboard'); // customers view inside dashboard
        break;
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.navItem} onPress={() => handlePress('Home')} activeOpacity={0.8}>
        <Feather name="home" size={24} color={activeTab === 'Home' ? '#E0A844' : '#999'} />
        <Text style={[styles.navText, activeTab === 'Home' && styles.navTextActive]}>Home</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.navItem} onPress={() => handlePress('Sales')} activeOpacity={0.8}>
        <Feather name="trending-up" size={24} color={activeTab === 'Sales' ? '#E0A844' : '#999'} />
        <Text style={[styles.navText, activeTab === 'Sales' && styles.navTextActive]}>Sales</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.navItem} onPress={() => handlePress('Billing')} activeOpacity={0.8}>
        <Feather name="file-text" size={24} color={activeTab === 'Billing' ? '#E0A844' : '#999'} />
        <Text style={[styles.navText, activeTab === 'Billing' && styles.navTextActive]}>Billing</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.navItem} onPress={() => handlePress('Inventory')} activeOpacity={0.8}>
        <Feather name="package" size={24} color={activeTab === 'Inventory' ? '#E0A844' : '#999'} />
        <Text style={[styles.navText, activeTab === 'Inventory' && styles.navTextActive]}>Inventory</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.navItem} onPress={() => handlePress('Customers')} activeOpacity={0.8}>
        <Feather name="users" size={24} color={activeTab === 'Customers' ? '#E0A844' : '#999'} />
        <Text style={[styles.navText, activeTab === 'Customers' && styles.navTextActive]}>Customers</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
  },
  navText: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  navTextActive: {
    color: '#E0A844',
    fontWeight: '700',
  },
});