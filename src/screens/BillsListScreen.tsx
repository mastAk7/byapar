import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDatabase } from '../context/DatabaseContext';
import { BillingRepository } from '../middleware/repositories/BillingRepository';
import { CustomerRepository } from '../middleware/repositories/CustomerRepository';
import type { Bill } from '../middleware/types';
import { formatCurrency } from '../utils/currency';
import { useInvoiceDownload } from '../hooks';
import ShareLinkModal from '../components/ui/ShareLinkModal';

type BillWithCustomer = Bill & { customerName?: string };

export default function BillsListScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isInitialized } = useDatabase();
  const [bills, setBills] = useState<BillWithCustomer[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const { downloadingId, sharingId, downloadInvoice, shareInvoice, shareModalData, dismissShareModal } = useInvoiceDownload();

  const loadBills = useCallback(async () => {
    if (!isInitialized) return;
    try {
      const data = await BillingRepository.getAll();
      // Enrich each bill with customer name
      const enriched: BillWithCustomer[] = await Promise.all(
        data.map(async (bill) => {
          let customerName: string | undefined;
          try {
            if (bill.customerId) {
              const cust = await CustomerRepository.getById(bill.customerId);
              customerName = cust?.name;
            }
          } catch {
            // ignore
          }
          return { ...bill, customerName };
        })
      );
      setBills(enriched);
    } catch (error) {
      console.error('Failed to load bills:', error);
    } finally {
      setRefreshing(false);
    }
  }, [isInitialized]);

  useFocusEffect(
    useCallback(() => {
      loadBills();
    }, [loadBills])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadBills();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return '#10B981';
      case 'pending': return '#F59E0B';
      default: return '#6B7280';
    }
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const renderBill = ({ item }: { item: BillWithCustomer }) => (
    <TouchableOpacity
      style={styles.billCard}
      onPress={() => router.push(`/bill-summary?billId=${item.id}` as any)}
      activeOpacity={0.7}
    >
      <View style={styles.billHeader}>
        <View style={styles.billLeft}>
          <Text style={styles.billNumber}>{item.billNumber ?? 'Draft'}</Text>
          <Text style={styles.billCustomer}>
            {item.customerName || 'Walk-in Customer'}
          </Text>
          <View style={styles.billMeta}>
            <Feather name="calendar" size={12} color="#999" />
            <Text style={styles.billDate}>{formatDate(item.createdAt)}</Text>
            <View style={[styles.typeBadge, { backgroundColor: item.billType === 'b2b' ? '#EFF6FF' : '#F0FDF4' }]}>
              <Text style={[styles.typeText, { color: item.billType === 'b2b' ? '#3B82F6' : '#10B981' }]}>
                {item.billType?.toUpperCase()}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.billRight}>
          <Text style={styles.billAmount}>₹{formatCurrency(item.totalAmount)}</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
            <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
              {item.status}
            </Text>
          </View>
          <View style={styles.billActions}>
            <TouchableOpacity
              style={styles.downloadBtn}
              onPress={(e) => {
                e.stopPropagation();
                shareInvoice(item.id);
              }}
              disabled={sharingId === item.id || downloadingId === item.id}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {sharingId === item.id
                ? <ActivityIndicator size={14} color="#E0A844" />
                : <Feather name="share-2" size={15} color="#E0A844" />
              }
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.downloadBtn}
              onPress={(e) => {
                e.stopPropagation();
                downloadInvoice(item.id);
              }}
              disabled={downloadingId === item.id || sharingId === item.id}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {downloadingId === item.id
                ? <ActivityIndicator size={14} color="#E0A844" />
                : <Feather name="download" size={15} color="#E0A844" />
              }
            </TouchableOpacity>
            <Feather name="chevron-right" size={16} color="#CCC" />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.headerTitle}>All Bills</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={bills}
        renderItem={renderBill}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: 40 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="file-text" size={64} color="#CCC" />
            <Text style={styles.emptyTitle}>No bills yet</Text>
            <Text style={styles.emptySubtitle}>Create your first bill to get started</Text>
          </View>
        }
      />
      <ShareLinkModal data={shareModalData} onDismiss={dismissShareModal} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  listContent: {
    padding: 16,
  },
  billCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  billHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  billLeft: {
    flex: 1,
    marginRight: 12,
  },
  billNumber: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  billCustomer: {
    fontSize: 14,
    color: '#444',
    marginBottom: 6,
  },
  billMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  billDate: {
    fontSize: 12,
    color: '#999',
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  billRight: {
    alignItems: 'flex-end',
  },
  billActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  downloadBtn: {
    padding: 2,
  },
  billAmount: {
    fontSize: 17,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
});
