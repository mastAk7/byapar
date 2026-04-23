import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import { useRouter } from 'expo-router';
import AddBranchBottomSheet, { BranchFormData } from '../components/ui/AddBranchBottomSheet';
import BottomNav from '../components/ui/BottomNav';
import { useDatabase } from '../context/DatabaseContext';
import { useBranchGuard } from '../hooks';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { InventoryRepository } from '../middleware/repositories/InventoryRepository';
import { getRateForPurity } from '../services/rateService'; // async — uses live DB rate
import { verifyInventory } from '../scripts/verifyInventory';

const goldIcon = require('../../assets/gold-bars.png');
const silverIcon = require('../../assets/silver-bars.png');

// ── Types ──────────────────────────────────────────────────────────
type InventoryCategory = 'all' | 'gold' | 'silver';

type InventoryCard = {
  type: string;
  purity: string;
  creditValue: number;
  creditWeight: number;
  creditCount: number;
  debitValue: number;
  debitWeight: number;
  debitCount: number;
};

// Predefined categories (gold and silver only)
const PREDEFINED: { type: string; purity: string }[] = [
  { type: 'gold', purity: '24K' },
  { type: 'gold', purity: '22K' },
  { type: 'gold', purity: '18K' },
  { type: 'gold', purity: '14K' },
  { type: 'silver', purity: '99.9%' },
  { type: 'silver', purity: '92.5%' },
];

// ── Empty state ────────────────────────────────────────────────────
const EmptyInventoryIcon = () => (
  <View style={styles.emptyIconContainer}>
    <View style={styles.boxIcon}>
      <View style={styles.boxLid} />
      <View style={styles.boxBody}>
        <View style={styles.boxTape} />
      </View>
    </View>
  </View>
);

// ── Screen ─────────────────────────────────────────────────────────
export default function InventoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isInitialized } = useDatabase();
  const { hasBranch, onBranchAdded } = useBranchGuard();
  const { filter } = useLocalSearchParams<{ filter?: string }>();

  const [activeCategory, setActiveCategory] = useState<InventoryCategory>(
    filter === 'gold' || filter === 'silver' ? filter : 'all'
  );

  useEffect(() => {
    if (filter === 'gold' || filter === 'silver') {
      setActiveCategory(filter);
    }
  }, [filter]);
  const [rawAssets, setRawAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // keyed by `${type}|${purity}` → rate per gram (purity-adjusted, live from DB)
  const [cardRates, setCardRates] = useState<Record<string, number>>({});

  const categories: { key: InventoryCategory; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'gold', label: 'Gold' },
    { key: 'silver', label: 'Silver' },
  ];

  // ── Load ALL assets ──
  const loadInventory = useCallback(async () => {
    if (!isInitialized) return;
    setLoading(true);
    try {
      if (__DEV__) await verifyInventory();
      const rows = await InventoryRepository.getAllRaw();
      console.log('[InventoryScreen] loaded', rows.length, 'raw assets');
      setRawAssets(rows);
    } catch (error) {
      console.error('[InventoryScreen] LOAD ERROR:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isInitialized]);

  useFocusEffect(
    useCallback(() => {
      loadInventory();
    }, [loadInventory])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadInventory();
  };

  // ── Group raw assets into cards (gold & silver only) ──
  const inventoryCards = useMemo<InventoryCard[]>(() => {
    const map: Record<string, InventoryCard> = {};

    for (const row of rawAssets) {
      const t = String(row.type || '').toLowerCase();
      // Only include gold and silver in inventory cards
      if (t !== 'gold' && t !== 'silver') continue;

      const p = String(row.purity || '').trim();
      if (!p) continue; // skip items with no purity — they have no purity card
      const key = `${t}|${p.toLowerCase()}`;

      if (!map[key]) {
        map[key] = {
          type: t,
          purity: p,
          creditValue: 0, creditWeight: 0, creditCount: 0,
          debitValue: 0, debitWeight: 0, debitCount: 0,
        };
      }

      const val = Number(row.value) || 0;
      const wt = Number(row.weight) || 0;

      if (row.action === 'credit') {
        map[key].creditValue += val;
        map[key].creditWeight += wt;
        map[key].creditCount += 1;
      } else if (row.action === 'debit') {
        map[key].debitValue += val;
        map[key].debitWeight += wt;
        map[key].debitCount += 1;
      }
    }

    const matchesTab = (t: string) => {
      if (activeCategory === 'all') return true;
      return t === activeCategory;
    };

    const result: InventoryCard[] = [];
    const seen = new Set<string>();

    // Start with predefined categories
    for (const pre of PREDEFINED) {
      if (!matchesTab(pre.type)) continue;
      const key = `${pre.type}|${pre.purity.toLowerCase()}`;
      seen.add(key);
      result.push(map[key] ?? {
        type: pre.type,
        purity: pre.purity,
        creditValue: 0, creditWeight: 0, creditCount: 0,
        debitValue: 0, debitWeight: 0, debitCount: 0,
      });
    }

    // Append custom purities from DB
    for (const [key, card] of Object.entries(map)) {
      if (seen.has(key)) continue;
      if (!matchesTab(card.type)) continue;
      if (card.creditCount > 0 || card.debitCount > 0) {
        result.push(card);
      }
    }

    return result;
  }, [rawAssets, activeCategory]);

  // Pre-compute purity-adjusted live rates for all visible cards
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(
        inventoryCards.map(async (card) => {
          const key = `${card.type}|${card.purity.toLowerCase()}`;
          const rate = await getRateForPurity(card.type, card.purity);
          return [key, rate] as [string, number];
        })
      );
      if (!cancelled) {
        setCardRates(Object.fromEntries(entries));
      }
    })();
    return () => { cancelled = true; };
  }, [inventoryCards]);

  // ── Helpers ──────────────────────────────────────────────────────
  const renderIcon = (type: string) => {
    if (type === 'gold') return <Image source={goldIcon} style={styles.inventoryIconImg} resizeMode="contain" />;
    if (type === 'silver') return <Image source={silverIcon} style={styles.inventoryIconImg} resizeMode="contain" />;
    return <Image source={goldIcon} style={styles.inventoryIconImg} resizeMode="contain" />;
  };

  const getTitle = (card: InventoryCard) => {
    const name = card.type.charAt(0).toUpperCase() + card.type.slice(1);
    if (card.purity && card.purity !== 'N/A') return `${name} (${card.purity})`;
    return name;
  };

  // ── Render card ──────────────────────────────────────────────────
  const renderCard = ({ item }: { item: InventoryCard }) => {
    const netWeight = item.creditWeight - item.debitWeight;
    const key = `${item.type}|${item.purity.toLowerCase()}`;
    const ratePerGram = cardRates[key] ?? 0;
    const displayValue = ratePerGram > 0 && netWeight > 0
      ? ratePerGram * netWeight
      : item.creditValue - item.debitValue;

    return (
      <TouchableOpacity
        style={styles.inventoryCard}
        activeOpacity={0.7}
        onPress={() => router.push(`/inventory-detail?type=${item.type}&purity=${item.purity}` as any)}
      >
        <View style={styles.inventoryCardRow}>
          <View style={styles.inventoryCardLeft}>
            {renderIcon(item.type)}
            <View style={styles.inventoryCardContent}>
              <Text style={styles.inventoryItemName}>{getTitle(item)}</Text>
              {netWeight > 0 && (
                <Text style={styles.inventoryItemSubtext}>
                  {netWeight >= 1000 ? `${(netWeight / 1000).toFixed(2)}kg` : `${netWeight.toFixed(2)}g`}
                </Text>
              )}
            </View>
          </View>
          <View style={styles.inventoryCardRight}>
            <Text style={styles.inventoryItemValue}>
              ₹{Math.round(displayValue).toLocaleString('en-IN')}
            </Text>
            {ratePerGram > 0 && (
              <Text style={styles.inventoryItemRate}>₹{ratePerGram.toLocaleString('en-IN')}/g</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyStateContainer}>
      <EmptyInventoryIcon />
      <Text style={styles.emptyTitle}>No inventory yet</Text>
      <Text style={styles.emptySubtitle}>
        Start by adding gold or silver purchases{'\n'}to track your inventory.
      </Text>
    </View>
  );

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
      console.error('[InventoryScreen] Failed to add branch:', e);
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
            You need to add a branch before accessing inventory.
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

  // ── JSX ──────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.headerTitle}>Inventory</Text>
        <TouchableOpacity onPress={() => router.push('/add-inventory-item' as any)} style={styles.addButton}>
          <View style={styles.addButtonContent}>
            <Feather name="plus" size={16} color="#FFF" />
            <Text style={styles.addButtonText}>Add</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Category Tabs */}
      <View style={styles.tabsContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={categories}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.tabsContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.categoryTab, activeCategory === item.key && styles.categoryTabActive]}
              onPress={() => setActiveCategory(item.key)}
              activeOpacity={0.7}
            >
              {item.key === 'gold' && <Image source={goldIcon} style={styles.tabIcon} resizeMode="contain" />}
              {item.key === 'silver' && <Image source={silverIcon} style={styles.tabIcon} resizeMode="contain" />}
              <Text style={[styles.categoryTabText, activeCategory === item.key && styles.categoryTabTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E0A844" />
        </View>
      ) : (
        <FlatList
          data={inventoryCards}
          renderItem={renderCard}
          keyExtractor={(item) => `${item.type}-${item.purity}`}
          contentContainerStyle={[styles.listContent, { paddingBottom: 100 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={renderEmptyState}
        />
      )}

      {/* Bottom Navigation */}
      <View style={[styles.bottomNavContainer, { paddingBottom: insets.bottom }]}>
        <BottomNav activeTab="Inventory" />
      </View>

    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', paddingTop: Platform.OS === 'android' ? 10 : 0 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#FFFFFF',
  },
  backButton: { padding: 4, width: 40, alignItems: 'flex-start' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#000', flex: 1, textAlign: 'center', marginRight: -40 },
  addButton: { width: 60, alignItems: 'flex-end' },
  addButtonContent: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#000',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, gap: 4,
  },
  addButtonText: { fontSize: 14, fontWeight: '600', color: '#FFF' },

  // Tabs
  tabsContainer: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  tabsContent: { paddingHorizontal: 20, paddingVertical: 12, gap: 8 },
  categoryTab: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, backgroundColor: '#F5F5F5', marginRight: 8,
  },
  categoryTabActive: { backgroundColor: '#000' },
  categoryTabText: { fontSize: 15, fontWeight: '500', color: '#666' },
  categoryTabTextActive: { color: '#FFF', fontWeight: '600' },
  tabIcon: { width: 16, height: 16 },

  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 20, flexGrow: 1 },

  // Cards
  inventoryCard: {
    backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  inventoryCardRow: { flexDirection: 'row', alignItems: 'center' },
  inventoryCardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  inventoryCardRight: { alignItems: 'flex-end' },
  inventoryIconImg: { width: 28, height: 28, marginRight: 12 },
  inventoryCardContent: { flex: 1 },
  inventoryItemName: { fontSize: 16, fontWeight: '600', color: '#000', marginBottom: 2 },
  inventoryItemSubtext: { fontSize: 13, color: '#666' },
  inventoryItemValue: { fontSize: 16, fontWeight: '600', color: '#E0A844' },
  inventoryItemRate: { fontSize: 12, color: '#999', marginTop: 2 },

  // Empty state
  emptyStateContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyIconContainer: { marginBottom: 24 },
  boxIcon: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center' },
  boxLid: { width: 80, height: 12, backgroundColor: '#E0A844', borderRadius: 4, marginBottom: 4, opacity: 0.3 },
  boxBody: {
    width: 64, height: 64, backgroundColor: '#F5F5F5', borderRadius: 8,
    borderWidth: 3, borderColor: '#E0A844', alignItems: 'center', justifyContent: 'center', position: 'relative',
  },
  boxTape: { width: 4, height: 64, backgroundColor: '#E0A844', opacity: 0.4 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: '#000', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#999', textAlign: 'center', lineHeight: 20 },

  bottomNavContainer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#F0F0F0',
  },
});
