/**
 * HomeScreen Component
 * Main dashboard screen
 */

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getLiveRate } from '../services/rateService';
import { formatCurrency } from '../utils/currency';

const HomeScreen: React.FC = () => {
  const [goldRate22k, setGoldRate22k] = useState<number | null>(null);

  useEffect(() => {
    getLiveRate('gold').then((rate24k) => {
      // Display 22K rate (the most common retail rate)
      setGoldRate22k(Math.round(rate24k * 0.92));
    });
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Custom Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View>
            <Text style={styles.welcomeText}>Welcome Back</Text>
            <Text style={styles.appName}>JewellersBM</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>JM</Text>
          </View>
        </View>

        {/* Gold Rate Card */}
        <View style={styles.goldRateCard}>
          <Text style={styles.goldRateLabel}>{"Today's Gold Rate"}</Text>
          <Text style={styles.goldRateValue}>
            {goldRate22k != null ? `₹${formatCurrency(goldRate22k)}` : '—'}
          </Text>
          <Text style={styles.goldRateUnit}>per gram (22K)</Text>
        </View>
      </View>

      {/* Body */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.sectionTitle}>Dashboard</Text>
        <View style={styles.menuGrid}>
          <View style={styles.menuItem}>
            <Text style={styles.menuIcon}>💰</Text>
            <Text style={styles.menuLabel}>Billing</Text>
          </View>
          <View style={styles.menuItem}>
            <Text style={styles.menuIcon}>👥</Text>
            <Text style={styles.menuLabel}>Customers</Text>
          </View>
          <View style={styles.menuItem}>
            <Text style={styles.menuIcon}>📦</Text>
            <Text style={styles.menuLabel}>Inventory</Text>
          </View>
          <View style={styles.menuItem}>
            <Text style={styles.menuIcon}>📊</Text>
            <Text style={styles.menuLabel}>Reports</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeText: {
    fontSize: 14,
    color: '#C59C5C',
    marginBottom: 4,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  avatar: {
    width: 44,
    height: 44,
    backgroundColor: '#C59C5C',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarText: {
    fontWeight: 'bold',
    color: '#FFFFFF',
    fontSize: 16,
  },
  goldRateCard: {
    backgroundColor: '#2A2A2A',
    padding: 20,
    borderRadius: 16,
  },
  goldRateLabel: {
    fontSize: 14,
    color: '#C59C5C',
    marginBottom: 8,
  },
  goldRateValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  goldRateUnit: {
    fontSize: 14,
    color: '#999999',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1A1A1A',
    marginBottom: 20,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  menuItem: {
    width: '47%',
    backgroundColor: '#F5F5F5',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  menuIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  menuLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
});

export default HomeScreen;
