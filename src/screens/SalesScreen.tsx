import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AddBranchBottomSheet, { BranchFormData } from '../components/ui/AddBranchBottomSheet';
import BottomNav from '../components/ui/BottomNav';
import { useBranchGuard } from '../hooks';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { SalesSummary, TopSale } from '../middleware/types';
import { SalesRepository } from '../middleware/repositories/SalesRepository';
import { databaseService } from '../services/databaseService';
import { formatCurrency } from '../utils/currency';

const goldIcon = require('../../assets/gold-bars.png');
const silverIcon = require('../../assets/silver-bars.png');

export default function SalesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
      console.error('[SalesScreen] Failed to add branch:', e);
    }
  };

  const [selectedPeriod, setSelectedPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [referenceDate, setReferenceDate] = useState(new Date());
  const [summary, setSummary] = useState<SalesSummary>({ amount: 0, trend: 0 });
  const [topSales, setTopSales] = useState<TopSale[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [viewAll, setViewAll] = useState(false);

  // compute days for week/day display
  const weekDays = useMemo(() => {
    const start = new Date(referenceDate);
    const day = start.getDay();
    const diff = (day + 6) % 7;
    start.setDate(start.getDate() - diff);
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + idx);
      return d;
    });
  }, [referenceDate]);

  // For yearly period we want a list of surrounding years
  const yearOptions = useMemo(() => {
    const centre = referenceDate.getFullYear();
    return Array.from({ length: 5 }).map((_, i) => centre - 2 + i);
  }, [referenceDate]);

  const isSameDay = (a: Date, b: Date) => {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  };

  const loadData = useCallback(async () => {
    if (!databaseService.isInitialized()) return;
    setLoading(true);
    try {
      const localSummary = await SalesRepository.getSalesSummary(selectedPeriod, referenceDate);
      setSummary(localSummary);
      const limit = viewAll ? 1000 : 5;
      const localTop = await SalesRepository.getTopSales(selectedPeriod, referenceDate, limit);
      setTopSales(localTop);

      // attempt fetching remote if endpoint exists
      try {
        const remoteSummary = await SalesRepository.fetchRemoteSummary(
          selectedPeriod,
          referenceDate
        );
        if (remoteSummary !== null) {
          setSummary(remoteSummary);
        }
        const remoteTop = await SalesRepository.fetchRemoteTopSales(
          selectedPeriod,
          referenceDate,
          limit
        );
        if (remoteTop !== null) {
          setTopSales(remoteTop);
        }
      } catch {
        // ignore remote failure
      }
    } catch (err: any) {
      console.error('[SalesScreen] loadData error', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedPeriod, referenceDate, viewAll]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const prevPeriod = () => {
    const d = new Date(referenceDate);
    switch (selectedPeriod) {
      case 'daily':
        d.setDate(d.getDate() - 1);
        break;
      case 'weekly':
        d.setDate(d.getDate() - 7);
        break;
      case 'monthly':
        d.setMonth(d.getMonth() - 1);
        break;
      case 'yearly':
        d.setFullYear(d.getFullYear() - 1);
        break;
    }
    setReferenceDate(d);
  };

  const nextPeriod = () => {
    const d = new Date(referenceDate);
    switch (selectedPeriod) {
      case 'daily':
        d.setDate(d.getDate() + 1);
        break;
      case 'weekly':
        d.setDate(d.getDate() + 7);
        break;
      case 'monthly':
        d.setMonth(d.getMonth() + 1);
        break;
      case 'yearly':
        d.setFullYear(d.getFullYear() + 1);
        break;
    }
    setReferenceDate(d);
  };

  const formatSaleDate = (createdAt: string) => {
    const d = new Date(createdAt);
    switch (selectedPeriod) {
      case 'daily':
        return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      case 'weekly':
        return d.toLocaleDateString(undefined, { weekday: 'long' });
      case 'monthly':
      case 'yearly':
        return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' });
    }
  };

  const renderItemTypeIcon = (type: string, index: number) => {
    if (type === 'gold') {
      return <Image key={`${type}-${index}`} source={goldIcon} style={styles.itemTypeIcon} />;
    }
    if (type === 'silver') {
      return <Image key={`${type}-${index}`} source={silverIcon} style={styles.itemTypeIcon} />;
    }
    return <Feather key={`${type}-${index}`} name="circle" size={16} color="#E0A844" />;
  };

  const renderTopSale = ({ item }: { item: TopSale }) => {
    const displayTypes = (item.itemTypes || []).slice(0, 2);
    const extraCount = (item.itemTypes || []).length > 2
      ? (item.itemTypes!.length - 2)
      : item.itemCount > 2 ? item.itemCount - 2 : 0;

    return (
      <TouchableOpacity
        style={styles.topSaleItem}
        activeOpacity={0.7}
        onPress={() => {
          const idToUse = item.billId || item.id;
          router.push((`/bill-summary?billId=${idToUse}&fromSales=1` as unknown) as any);
        }}
      >
        <View style={styles.topSaleLeft}>
          <Text style={styles.customerName}>{item.customerName ?? 'Unknown'}</Text>
          <Text style={styles.saleTime}>{formatSaleDate(item.createdAt)}</Text>
          <View style={styles.itemIconsRow}>
            {displayTypes.length > 0
              ? displayTypes.map((t, i) => renderItemTypeIcon(t, i))
              : (
                <>
                  <Feather name="circle" size={12} color="#E0A844" />
                  <Feather name="circle" size={12} color="#E0A844" style={{ marginLeft: 4 }} />
                </>
              )
            }
            {extraCount > 0 && (
              <Text style={styles.moreItemsText}>+{extraCount}</Text>
            )}
          </View>
        </View>
        <View style={styles.topSaleRight}>
          <View style={styles.saleAmountColumn}>
            <Text style={styles.saleAmount}>{'\u20B9'}{formatCurrency(item.totalAmount)}</Text>
            {(item.dueAmount != null && item.dueAmount > 0) && (
              <Text style={styles.dueAmountText}>Due {'\u20B9'}{formatCurrency(item.dueAmount)}</Text>
            )}
          </View>
          <View style={styles.saleRowActions}>
            <Feather name="chevron-right" size={20} color="#999" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const navLabel = useMemo(() => {
    if (selectedPeriod === 'yearly') {
      return `${referenceDate.getFullYear()}`;
    }
    return referenceDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }, [selectedPeriod, referenceDate]);

  if (hasBranch === false) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#000', marginBottom: 8, textAlign: 'center' }}>
            Set Up Your Shop First
          </Text>
          <Text style={{ fontSize: 14, color: '#666', textAlign: 'center' }}>
            You need to add a branch before viewing sales.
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

      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Sales</Text>
        </View>

        {/* Period tabs */}
        <View style={styles.periodTabsContainer}>
          {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
            <TouchableOpacity
              key={p}
              style={[
                styles.periodTab,
                selectedPeriod === p && styles.periodTabActive,
              ]}
              onPress={() => {
                setSelectedPeriod(p);
                setViewAll(false);
              }}
              activeOpacity={0.7}
            >
              <Text
                style={
                  selectedPeriod === p
                    ? styles.periodTabTextActive
                    : styles.periodTabText
                }
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Date navigation */}
        <View style={styles.dateNavContainer}>
          <TouchableOpacity
            onPress={() => setShowCalendar(true)}
            style={styles.dateNavPill}
          >
            <Text style={styles.dateNavLabel}>{navLabel}</Text>
            <Feather name="chevron-down" size={16} color="#333" />
          </TouchableOpacity>
          <View style={styles.dateNavArrows}>
            <TouchableOpacity onPress={prevPeriod} style={styles.dateNavButton}>
              <Feather name="chevron-left" size={20} color="#333" />
            </TouchableOpacity>
            <TouchableOpacity onPress={nextPeriod} style={styles.dateNavButton}>
              <Feather name="chevron-right" size={20} color="#333" />
            </TouchableOpacity>
          </View>
        </View>

        {(selectedPeriod === 'daily' || selectedPeriod === 'weekly') && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.weekRow}
            contentContainerStyle={styles.weekRowContent}
          >
            {weekDays.map((d) => {
              const active = isSameDay(d, referenceDate);
              const highlighted = selectedPeriod === 'weekly' || active;
              return (
                <TouchableOpacity
                  key={d.toISOString()}
                  style={[
                    styles.dayBox,
                    highlighted && styles.dayBoxActive,
                  ]}
                  onPress={() => setReferenceDate(d)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.dayName,
                      highlighted && styles.dayNameActive,
                    ]}
                  >
                    {d.toLocaleDateString(undefined, { weekday: 'short' })}
                  </Text>
                  <Text
                    style={[
                      styles.dayNumber,
                      highlighted && styles.dayNumberActive,
                    ]}
                  >
                    {d.getDate()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Year selector */}
        {selectedPeriod === 'yearly' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.yearRow}
            contentContainerStyle={styles.weekRowContent}
          >
            {yearOptions.map((yr) => (
              <TouchableOpacity
                key={yr}
                style={[
                  styles.yearBox,
                  yr === referenceDate.getFullYear() && styles.yearBoxActive,
                ]}
                onPress={() => setReferenceDate(new Date(yr, 0, 1))}
                activeOpacity={0.7}
              >
                <Text
                  style={
                    yr === referenceDate.getFullYear()
                      ? styles.yearTextActive
                      : styles.yearText
                  }
                >
                  {yr}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Total sales card (hidden in view all mode) */}
        {!viewAll && (
          <View style={styles.totalCardContainer}>
            <Feather
              name="arrow-up-right"
              size={80}
              color="rgba(255,255,255,0.1)"
              style={styles.totalCardWatermark}
            />
            <Text style={styles.totalLabel}>Total Sales</Text>
            <Text style={styles.totalAmount}>{'\u20B9'}{formatCurrency(summary.amount)}</Text>
            <View style={styles.trendRow}>
              <View style={[
                styles.trendPill,
                { backgroundColor: summary.trend >= 0 ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)' },
              ]}>
                <Feather
                  name={summary.trend >= 0 ? 'arrow-up-right' : 'arrow-down-left'}
                  size={14}
                  color={summary.trend >= 0 ? '#10B981' : '#EF4444'}
                />
                <Text
                  style={{
                    color: summary.trend >= 0 ? '#10B981' : '#EF4444',
                    fontSize: 12,
                    fontWeight: '600',
                    marginLeft: 2,
                  }}
                >
                  {summary.trend >= 0 ? `+${summary.trend}%` : `${summary.trend}%`}
                </Text>
              </View>
              <Text style={styles.trendSuffix}>vs previous period</Text>
            </View>
          </View>
        )}

        {/* Dashed divider */}
        <View style={styles.dashedDivider} />

        {/* Top sales section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>TOP SALES</Text>
          <TouchableOpacity onPress={() => setViewAll(!viewAll)}>
            <Text style={styles.viewAllText}>{viewAll ? 'View Less' : 'View All'}</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#E0A844" style={{ marginTop: 20 }} />
        ) : (
          <FlatList
            data={topSales}
            renderItem={renderTopSale}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            ListEmptyComponent={() => (
              <Text style={styles.emptyText}>No sales data available.</Text>
            )}
          />
        )}
      </ScrollView>

      <BottomNav activeTab="Sales" />

      {/* Calendar popup for month/year selection */}
      {showCalendar && (
        <Modal transparent animationType="slide" visible={showCalendar}>
          <View style={styles.calendarModalContainer}>
            <View style={styles.calendarInner}>
              <DateTimePicker
                value={referenceDate}
                mode="date"
                display="calendar"
                onChange={(event, date) => {
                  setShowCalendar(false);
                  if (date) {
                    if (selectedPeriod === 'yearly') {
                      setReferenceDate(new Date(date.getFullYear(), 0, 1));
                    } else if (selectedPeriod === 'monthly') {
                      setReferenceDate(new Date(date.getFullYear(), date.getMonth(), 1));
                    } else {
                      setReferenceDate(date);
                    }
                  }
                }}
              />
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setShowCalendar(false)}
              >
                <Text style={styles.modalCloseText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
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
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  periodTabsContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#F5F5F5',
    borderRadius: 24,
    padding: 4,
  },
  periodTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 20,
  },
  periodTabActive: {
    backgroundColor: '#FFFFFF',
  },
  periodTabText: {
    fontSize: 14,
    color: '#666',
  },
  periodTabTextActive: {
    fontSize: 14,
    color: '#000',
    fontWeight: '600',
  },
  dateNavContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginHorizontal: 20,
  },
  dateNavPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  dateNavArrows: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateNavButton: {
    padding: 8,
  },
  dateNavLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginRight: 6,
  },
  totalCardContainer: {
    backgroundColor: '#000',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 24,
    marginTop: 20,
    overflow: 'hidden',
  },
  totalCardWatermark: {
    position: 'absolute',
    right: 20,
    top: 20,
  },
  totalLabel: {
    fontSize: 14,
    color: '#FFF',
    marginBottom: 8,
  },
  totalAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 8,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  trendSuffix: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginLeft: 8,
  },
  dashedDivider: {
    marginHorizontal: 20,
    marginTop: 20,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#E0E0E0',
  },
  yearRow: {
    marginHorizontal: 20,
    marginTop: 12,
  },
  yearBox: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#F5F5F5',
    marginRight: 8,
  },
  yearBoxActive: {
    backgroundColor: '#E0A844',
  },
  yearText: {
    color: '#666',
    fontSize: 14,
  },
  yearTextActive: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  calendarModalContainer: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  calendarInner: {
    marginHorizontal: 20,
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 16,
  },
  modalCloseBtn: {
    marginTop: 12,
    alignSelf: 'flex-end',
    padding: 8,
  },
  modalCloseText: {
    color: '#007AFF',
    fontSize: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginHorizontal: 20,
  },
  weekRow: {
    marginTop: 12,
  },
  weekRowContent: {
    paddingHorizontal: 20,
  },
  dayBox: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  dayBoxActive: {
    backgroundColor: '#E0A844',
  },
  dayName: {
    fontSize: 12,
    color: '#666',
  },
  dayNameActive: {
    color: '#FFF',
    fontWeight: '600',
  },
  dayNumber: {
    fontSize: 14,
    color: '#333',
    marginTop: 2,
  },
  dayNumberActive: {
    color: '#FFF',
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
    letterSpacing: 1,
  },
  viewAllText: {
    fontSize: 14,
    color: '#E0A844',
  },
  topSaleItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  topSaleLeft: {},
  customerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  saleTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  itemIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  itemTypeIcon: {
    width: 16,
    height: 16,
  },
  moreItemsText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  topSaleRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saleAmountColumn: {
    alignItems: 'flex-end',
    marginRight: 8,
  },
  saleAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  dueAmountText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 2,
  },
  saleRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 40,
  },
});
