import { Feather } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Types ────────────────────────────────────────────────────────────────────

type AssetType = 'cash' | 'gold' | 'silver';

interface InvoiceEntry {
  invoiceNumber: string;
  date: string;
  amount: number;
  amountType: AssetType;
}

interface PaymentEntry {
  id: string;
  type: AssetType;
  date: string;
  linkedInvoice: string;
  cash?: number;
  weight?: number;
}

interface CustomerPaymentDetail {
  id: string;
  name: string;
  type: 'Customer' | 'Wholesaler';
  totalPending: number;
  totalPendingType: AssetType;
  paymentSplit: { cash?: number; gold?: number; silver?: number };
  invoices: InvoiceEntry[];
  recentPayments: PaymentEntry[];
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_PAYMENT_DETAILS: Record<string, CustomerPaymentDetail> = {
  '1': {
    id: '1',
    name: 'Pari Sharma',
    type: 'Customer',
    totalPending: 35035,
    totalPendingType: 'cash',
    paymentSplit: { cash: 35035 },
    invoices: [
      { invoiceNumber: 'BIL-2025-0143', date: '5/12/2025', amount: 35035, amountType: 'cash' },
    ],
    recentPayments: [
      { id: 'p1', type: 'cash', date: '5/12/2025', linkedInvoice: 'BIL-2025-0143', cash: 256175 },
      { id: 'p2', type: 'gold', date: '5/12/2025', linkedInvoice: 'BIL-2025-0143', weight: 15.5 },
      { id: 'p3', type: 'cash', date: '1/12/2025', linkedInvoice: 'BIL-2025-0143', cash: 150000 },
    ],
  },
  '2': {
    id: '2',
    name: 'Mukesh Jewellers',
    type: 'Wholesaler',
    totalPending: 115000,
    totalPendingType: 'cash',
    paymentSplit: { cash: 115000, gold: 12.5 },
    invoices: [
      { invoiceNumber: 'BIL-2025-0157', date: '3/12/2025', amount: 115000, amountType: 'cash' },
    ],
    recentPayments: [
      { id: 'p1', type: 'cash', date: '3/12/2025', linkedInvoice: 'BIL-2025-0157', cash: 115000 },
      { id: 'p2', type: 'gold', date: '3/12/2025', linkedInvoice: 'BIL-2025-0157', weight: 12.5 },
    ],
  },
};

const FALLBACK_DETAIL: CustomerPaymentDetail = MOCK_PAYMENT_DETAILS['1'];

// ─── Assets ───────────────────────────────────────────────────────────────────

const ASSET_ICONS = {
  cash:   require('../../assets/cash-icon.png'),
  gold:   require('../../assets/gold-bars.png'),
  silver: require('../../assets/silver-bars.png'),
};

const ASSET_COLORS = { cash: '#10B981', gold: '#F59E0B', silver: '#9CA3AF' };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatINR(n: number) {
  return `₹${n.toLocaleString('en-IN')}`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionDivider() {
  return <View style={styles.divider} />;
}

function AssetIcon({ type, size = 20 }: { type: AssetType; size?: number }) {
  return <Image source={ASSET_ICONS[type]} style={{ width: size, height: size, resizeMode: 'contain' }} />;
}

function PaymentRow({ entry }: { entry: PaymentEntry }) {
  const isCash = entry.type === 'cash';
  const valueText = isCash ? formatINR(entry.cash!) : `${entry.weight}g`;
  const valueColor = isCash ? '#111217' : ASSET_COLORS[entry.type];

  return (
    <View style={styles.paymentRow}>
      <View style={styles.paymentRowLeft}>
        <AssetIcon type={entry.type} size={22} />
        <View style={styles.paymentRowInfo}>
          <View style={styles.paymentRowTop}>
            <Text style={styles.paymentRowType}>{entry.type.charAt(0).toUpperCase() + entry.type.slice(1)}</Text>
            <Text style={[styles.paymentRowValue, { color: valueColor }]}>{valueText}</Text>
          </View>
          <Text style={styles.paymentRowDate}>{entry.date}</Text>
          <View style={styles.paymentRowLinked}>
            <Feather name="file-text" size={11} color="#9CA3AF" />
            <Text style={styles.paymentRowLinkedText}>Linked to {entry.linkedInvoice}</Text>
            <Feather name="eye" size={11} color="#9CA3AF" />
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── Record Payment Sheet ─────────────────────────────────────────────────────

function RecordPaymentSheet({
  visible,
  onClose,
  totalPending,
  customerName,
  customerType,
}: {
  visible: boolean;
  onClose: () => void;
  totalPending: number;
  customerName: string;
  customerType: string;
}) {
  const insets = useSafeAreaInsets();
  const today = new Date();
  const [paymentDate, setPaymentDate] = useState(today);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showDueDatePicker, setShowDueDatePicker] = useState(false);
  const [dueDate, setDueDate] = useState(new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000));
  const [cash, setCash] = useState('');
  const [bank, setBank] = useState('');
  const [gold, setGold] = useState('');
  const [silver, setSilver] = useState('');
  const [due, setDue] = useState('');

  const totalReceived = (Number(cash) || 0) + (Number(bank) || 0);
  const remainingPending = Math.max(0, totalPending - totalReceived);

  const formatDate = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <TouchableOpacity style={rStyles.overlay} activeOpacity={1} onPress={onClose}>
          <TouchableWithoutFeedback>
            <View style={[rStyles.panel, { paddingBottom: Math.max(insets.bottom, 24) }]}>
              <View style={rStyles.handle} />

              {/* Sheet header */}
              <View style={rStyles.sheetHeader}>
                <Text style={rStyles.sheetTitle}>Record Payment</Text>
                <TouchableOpacity style={rStyles.dateTrigger} onPress={() => setShowDatePicker(true)}>
                  <Text style={rStyles.dateText}>{formatDate(paymentDate)}</Text>
                  <Feather name="chevron-down" size={14} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={rStyles.rowBox}>
                  <View style={rStyles.fieldWrap}>
                    <View style={rStyles.fieldLabel}>
                      <AssetIcon type="cash" size={16} />
                      <Text style={rStyles.fieldLabelText}>Cash Payment</Text>
                    </View>
                    <TextInput style={rStyles.input} placeholder="₹0" placeholderTextColor="#9CA3AF" keyboardType="numeric" value={cash} onChangeText={setCash} />
                  </View>
                  <View style={rStyles.rowDivider} />
                  <View style={rStyles.fieldWrap}>
                    <View style={rStyles.fieldLabel}>
                      <Feather name="credit-card" size={15} color="#6B7280" />
                      <Text style={rStyles.fieldLabelText}>Bank Transfer</Text>
                    </View>
                    <TextInput style={rStyles.input} placeholder="₹0" placeholderTextColor="#9CA3AF" keyboardType="numeric" value={bank} onChangeText={setBank} />
                  </View>
                </View>

                <View style={rStyles.rowBox}>
                  <View style={rStyles.fieldWrap}>
                    <View style={rStyles.fieldLabel}>
                      <AssetIcon type="gold" size={16} />
                      <Text style={rStyles.fieldLabelText}>Gold Payment</Text>
                    </View>
                    <TextInput style={rStyles.input} placeholder="₹0" placeholderTextColor="#9CA3AF" keyboardType="numeric" value={gold} onChangeText={setGold} />
                  </View>
                  <View style={rStyles.rowDivider} />
                  <View style={rStyles.fieldWrap}>
                    <View style={rStyles.fieldLabel}>
                      <AssetIcon type="silver" size={16} />
                      <Text style={rStyles.fieldLabelText}>Silver Payment</Text>
                    </View>
                    <TextInput style={rStyles.input} placeholder="₹0" placeholderTextColor="#9CA3AF" keyboardType="numeric" value={silver} onChangeText={setSilver} />
                  </View>
                </View>

                <View style={rStyles.rowBox}>
                  <View style={rStyles.fieldWrap}>
                    <View style={rStyles.fieldLabel}>
                      <Feather name="clock" size={15} color="#6B7280" />
                      <Text style={rStyles.fieldLabelText}>Due Payment</Text>
                    </View>
                    <TextInput style={rStyles.input} placeholder="₹0" placeholderTextColor="#9CA3AF" keyboardType="numeric" value={due} onChangeText={setDue} />
                  </View>
                  <View style={rStyles.rowDivider} />
                  <View style={rStyles.fieldWrap}>
                    <Text style={rStyles.fieldLabelText}>Due Return Date</Text>
                    <TouchableOpacity style={rStyles.dateInput} onPress={() => setShowDueDatePicker(true)}>
                      <Text style={rStyles.dateInputText}>{formatDate(dueDate)}</Text>
                      <Feather name="calendar" size={15} color="#9CA3AF" />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={rStyles.sectionDivider} />

                {/* Summary */}
                <View style={rStyles.summary}>
                  <View style={rStyles.summaryRow}>
                    <Text style={rStyles.summaryLabel}>Total Received</Text>
                    <Text style={rStyles.summaryValue}>{formatINR(totalReceived)}</Text>
                  </View>
                  <View style={rStyles.summaryRow}>
                    <Text style={[rStyles.summaryLabel, { fontWeight: '700' }]}>Remaining Pending</Text>
                    <Text style={[rStyles.summaryValue, { color: remainingPending === 0 ? '#10B981' : '#EF4444' }]}>{formatINR(remainingPending)}</Text>
                  </View>
                </View>

                <TouchableOpacity style={rStyles.confirmBtn} activeOpacity={0.85} onPress={onClose}>
                  <Text style={rStyles.confirmBtnText}>Confirm Payment</Text>
                </TouchableOpacity>
              </ScrollView>

              {/* Date pickers */}
              {showDatePicker && (
                <DateTimePicker
                  value={paymentDate}
                  mode="date"
                  display="default"
                  maximumDate={new Date()}
                  onChange={(_, d) => { setShowDatePicker(false); if (d) setPaymentDate(d); }}
                />
              )}
              {showDueDatePicker && (
                <DateTimePicker
                  value={dueDate}
                  mode="date"
                  display="default"
                  onChange={(_, d) => { setShowDueDatePicker(false); if (d) setDueDate(d); }}
                />
              )}
            </View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function PaymentDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ids } = useLocalSearchParams<{ ids: string }>();
  const [showRecordPayment, setShowRecordPayment] = useState(false);

  // Show first selected customer's details
  const firstId = ids?.split(',')[0] ?? '';
  const detail = MOCK_PAYMENT_DETAILS[firstId] ?? FALLBACK_DETAIL;

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? 8 : 0 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
            <Feather name="chevron-left" size={26} color="#111" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Payment Details</Text>
          <View style={styles.headerBtn} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
          {/* Customer name + type */}
          <View style={styles.customerRow}>
            <Text style={styles.customerName}>{detail.name}</Text>
            <View style={styles.typeBadge}>
              <Text style={styles.typeBadgeText}>{detail.type}</Text>
            </View>
          </View>

          <SectionDivider />

          {/* Total Pending */}
          <View style={styles.section}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Pending</Text>
              <Text style={styles.totalValue}>{formatINR(detail.totalPending)}</Text>
            </View>

            <Text style={styles.sectionSubLabel}>PAYMENT SPLIT</Text>
            <View style={styles.splitRow}>
              {detail.paymentSplit.cash !== undefined && (
                <View style={styles.splitChip}>
                  <AssetIcon type="cash" size={20} />
                  <Text style={styles.splitChipText}>{formatINR(detail.paymentSplit.cash)}</Text>
                </View>
              )}
              {detail.paymentSplit.gold !== undefined && (
                <View style={styles.splitChip}>
                  <AssetIcon type="gold" size={18} />
                  <Text style={[styles.splitChipText, { color: ASSET_COLORS.gold }]}>{detail.paymentSplit.gold}g</Text>
                </View>
              )}
              {detail.paymentSplit.silver !== undefined && (
                <View style={styles.splitChip}>
                  <AssetIcon type="silver" size={18} />
                  <Text style={[styles.splitChipText, { color: ASSET_COLORS.silver }]}>{detail.paymentSplit.silver}g</Text>
                </View>
              )}
            </View>
          </View>

          <SectionDivider />

          {/* Invoice Breakdown */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Invoice Breakdown</Text>
              <Text style={styles.sectionCount}>{detail.invoices.length} invoice{detail.invoices.length > 1 ? 's' : ''}</Text>
            </View>
            {detail.invoices.map((inv) => (
              <View key={inv.invoiceNumber} style={styles.invoiceRow}>
                <View style={styles.invoiceLeft}>
                  <Feather name="file-text" size={15} color="#9CA3AF" />
                  <View>
                    <View style={styles.invoiceNumberRow}>
                      <Text style={styles.invoiceNumber}>{inv.invoiceNumber}</Text>
                      <Feather name="eye" size={13} color="#9CA3AF" />
                    </View>
                    <Text style={styles.invoiceDate}>{inv.date}</Text>
                  </View>
                </View>
                <Text style={styles.invoiceAmount}>{formatINR(inv.amount)}</Text>
              </View>
            ))}
          </View>

          <SectionDivider />

          {/* Recent Payments */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recent Payments</Text>
              <TouchableOpacity style={styles.viewAllBtn} onPress={() => router.push({ pathname: '/payment-history', params: { id: detail.id } })}>
                <Text style={styles.viewAllText}>View All</Text>
                <Feather name="chevron-right" size={13} color="#D4A857" />
              </TouchableOpacity>
            </View>
            {detail.recentPayments.map((p) => (
              <PaymentRow key={p.id} entry={p} />
            ))}
          </View>
        </ScrollView>

        {/* Bottom actions */}
        <View style={[styles.bottomActions, { paddingBottom: insets.bottom + 8 }]}>
          <TouchableOpacity style={styles.recordBtn} activeOpacity={0.85} onPress={() => setShowRecordPayment(true)}>
            <Text style={styles.recordBtnText}>Record Payment</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlinedBtn}
            activeOpacity={0.85}
            onPress={() => router.push({ pathname: '/send-reminder', params: { ids: detail.id, customerNames: detail.name } })}
          >
            <Text style={styles.outlinedBtnText}>Send Reminder</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlinedBtn}
            activeOpacity={0.85}
            onPress={() => router.push({ pathname: '/emi-plan', params: { id: detail.id, name: detail.name, amount: detail.totalPending } })}
          >
            <Text style={styles.outlinedBtnText}>Convert to Loan</Text>
          </TouchableOpacity>
        </View>
        <RecordPaymentSheet
          visible={showRecordPayment}
          onClose={() => setShowRecordPayment(false)}
          totalPending={detail.totalPending}
          customerName={detail.name}
          customerType={detail.type}
        />
      </SafeAreaView>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  headerBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '700', color: '#111', marginLeft: 12 },

  // Customer
  customerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 20 },
  customerName: { fontSize: 18, fontWeight: '700', color: '#111217' },
  typeBadge: { backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typeBadgeText: { fontSize: 12, fontWeight: '500', color: '#6B7280' },

  divider: { height: 1, backgroundColor: '#F3F4F6', marginHorizontal: 0 },

  // Sections
  section: { paddingHorizontal: 24, paddingVertical: 20 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: '#111217' },
  sectionCount: { fontSize: 13, color: '#9CA3AF' },
  sectionSubLabel: { fontSize: 10, fontWeight: '600', color: '#11121799', letterSpacing: 0.7, marginBottom: 10, marginTop: 16 },

  // Total
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalLabel: { fontSize: 15, fontWeight: '600', color: '#111217' },
  totalValue: { fontSize: 16, fontWeight: '700', color: '#EF4444' },

  // Payment split
  splitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  splitChip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  splitChipText: { fontSize: 15, fontWeight: '600', color: '#111217' },

  // Invoice
  invoiceRow: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  invoiceLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  invoiceNumberRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 },
  invoiceNumber: { fontSize: 14, fontWeight: '600', color: '#111217' },
  invoiceDate: { fontSize: 12, color: '#9CA3AF' },
  invoiceAmount: { fontSize: 14, fontWeight: '700', color: '#EF4444' },

  // Recent payments
  paymentRow: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  paymentRowLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  paymentRowInfo: { flex: 1 },
  paymentRowTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  paymentRowType: { fontSize: 14, fontWeight: '600', color: '#111217' },
  paymentRowValue: { fontSize: 14, fontWeight: '700' },
  paymentRowDate: { fontSize: 12, color: '#9CA3AF', marginBottom: 4 },
  paymentRowLinked: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  paymentRowLinkedText: { fontSize: 11, color: '#9CA3AF', flex: 1 },

  // View all
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 13, fontWeight: '600', color: '#D4A857' },

  // Bottom actions
  bottomActions: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: '#E5E7EB', gap: 10,
  },
  recordBtn: {
    backgroundColor: '#D4A857', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  recordBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  outlinedBtn: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center',
  },
  outlinedBtnText: { fontSize: 15, fontWeight: '600', color: '#111217' },
});

// ─── Record Payment Sheet Styles ──────────────────────────────────────────────

const rStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  panel: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: '90%',
  },
  handle: { width: 40, height: 4, backgroundColor: '#E5E7EB', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: '#111217' },

  // Sheet header
  dateTrigger: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dateText: { fontSize: 13, fontWeight: '500', color: '#6B7280' },

  // Context
  contextRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  contextName: { fontSize: 15, fontWeight: '600', color: '#111217' },
  contextType: { fontSize: 13, color: '#9CA3AF' },
  contextSummary: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  contextSummaryLabel: { fontSize: 13, color: '#6B7280' },
  contextSummaryValue: { fontSize: 13, fontWeight: '600', color: '#EF4444' },

  sectionDivider: { height: 1, backgroundColor: '#F3F4F6', marginVertical: 16 },

  // Grid
  rowBox: {
    flexDirection: 'row', alignItems: 'flex-start',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    marginBottom: 12, padding: 14,
  },
  rowDivider: { width: 1, backgroundColor: '#E5E7EB', alignSelf: 'stretch', marginHorizontal: 12 },
  fieldWrap: { flex: 1 },
  fieldLabel: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 7 },
  fieldLabelText: { fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 7 },
  input: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: '#111217',
  },
  dateInput: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 11,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  dateInputText: { fontSize: 14, color: '#111217' },

  // Summary
  summary: { marginBottom: 20, borderWidth: 1, borderColor: '#F3F4F6', borderRadius: 12, overflow: 'hidden' },
  summaryRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  summaryLabel: { fontSize: 14, color: '#374151' },
  summaryValue: { fontSize: 15, fontWeight: '600', color: '#10B981' },

  // Button
  confirmBtn: {
    backgroundColor: '#D4A857', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center', marginBottom: 8,
  },
  confirmBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
