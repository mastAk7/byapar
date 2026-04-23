import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  FlatList,
  Image,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// ─── Types ────────────────────────────────────────────────────────────────────

type AssetType = 'cash' | 'gold' | 'silver';

interface PaymentEntry {
  id: string;
  type: AssetType;
  date: string;
  linkedInvoice: string;
  cash?: number;
  weight?: number;
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_PAYMENT_HISTORY: Record<string, PaymentEntry[]> = {
  '1': [
    { id: 'h1', type: 'cash',   date: '05/12/2025', linkedInvoice: 'BIL-2025-0157', cash: 256175 },
    { id: 'h2', type: 'gold',   date: '03/12/2025', linkedInvoice: 'BIL-2025-0156', weight: 15.5 },
    { id: 'h3', type: 'cash',   date: '01/12/2025', linkedInvoice: 'BIL-2025-0155', cash: 150000 },
    { id: 'h4', type: 'silver', date: '25/11/2025', linkedInvoice: 'BIL-2025-0153', weight: 50 },
    { id: 'h5', type: 'cash',   date: '20/11/2025', linkedInvoice: 'BIL-2025-0152', cash: 85000 },
    { id: 'h6', type: 'gold',   date: '10/11/2025', linkedInvoice: 'BIL-2025-0148', weight: 8.2 },
    { id: 'h7', type: 'cash',   date: '01/11/2025', linkedInvoice: 'BIL-2025-0140', cash: 45000 },
  ],
  '2': [
    { id: 'h1', type: 'cash',   date: '05/12/2025', linkedInvoice: 'BIL-2025-0157', cash: 115000 },
    { id: 'h2', type: 'gold',   date: '03/12/2025', linkedInvoice: 'BIL-2025-0156', weight: 12.5 },
    { id: 'h3', type: 'cash',   date: '15/11/2025', linkedInvoice: 'BIL-2025-0144', cash: 95000 },
  ],
};

const FALLBACK_HISTORY = MOCK_PAYMENT_HISTORY['1'];

// ─── Assets ───────────────────────────────────────────────────────────────────

const ASSET_ICONS = {
  cash:   require('../../assets/cash-icon.png'),
  gold:   require('../../assets/gold-bars.png'),
  silver: require('../../assets/silver-bars.png'),
};

const ASSET_COLORS = { cash: '#111217', gold: '#F59E0B', silver: '#9CA3AF' };

// ─── Helper ───────────────────────────────────────────────────────────────────

function formatINR(n: number) {
  return `₹${n.toLocaleString('en-IN')}`;
}

// ─── Row ──────────────────────────────────────────────────────────────────────

function HistoryRow({ entry }: { entry: PaymentEntry }) {
  const isCash = entry.type === 'cash';
  const valueText = isCash ? formatINR(entry.cash!) : `${entry.weight}g`;
  const valueColor = ASSET_COLORS[entry.type];
  const label = entry.type.charAt(0).toUpperCase() + entry.type.slice(1);

  return (
    <View style={styles.row}>
      <Image source={ASSET_ICONS[entry.type]} style={styles.rowIcon} />
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.rowLabel}>{label}</Text>
          <Text style={[styles.rowValue, { color: valueColor }]}>{valueText}</Text>
        </View>
        <Text style={styles.rowDate}>{entry.date}</Text>
        <View style={styles.rowLinked}>
          <Feather name="file-text" size={11} color="#9CA3AF" />
          <Text style={styles.rowLinkedText}>Linked to {entry.linkedInvoice}</Text>
          <Feather name="eye" size={11} color="#9CA3AF" />
        </View>
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function PaymentHistoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const history = MOCK_PAYMENT_HISTORY[id ?? ''] ?? FALLBACK_HISTORY;

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <SafeAreaView style={styles.container}>
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? 8 : 0 }]}>
          <BackButton onPress={() => router.back()} />
          <Text style={styles.headerTitle}>Payment History</Text>
          <View style={styles.headerBtn} />
        </View>

        <FlatList
          data={history}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <HistoryRow entry={item} />}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        />
      </SafeAreaView>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  headerBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '700', color: '#111', marginLeft: 12 },

  list: { paddingHorizontal: 24 },

  row: {
    flexDirection: 'row', alignItems: 'flex-start',
    paddingVertical: 18, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  rowIcon: { width: 22, height: 22, resizeMode: 'contain', marginTop: 2 },
  rowBody: { flex: 1 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  rowLabel: { fontSize: 15, fontWeight: '600', color: '#111217' },
  rowValue: { fontSize: 15, fontWeight: '700' },
  rowDate: { fontSize: 12, color: '#9CA3AF', marginBottom: 5 },
  rowLinked: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowLinkedText: { fontSize: 11, color: '#9CA3AF', flex: 1 },
});
