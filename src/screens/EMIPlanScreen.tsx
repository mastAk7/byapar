import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Image,
  PanResponder,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Custom Slider ────────────────────────────────────────────────────────────

function CustomSlider({
  min, max, value, step = 1,
  onValueChange,
}: {
  min: number; max: number; value: number; step?: number;
  onValueChange: (v: number) => void;
}) {
  const trackWidthRef = useRef(0);

  const clamp = (val: number) => Math.min(max, Math.max(min, val));
  const getValueFromX = (x: number) => {
    if (!trackWidthRef.current) return value;
    const pct = Math.min(1, Math.max(0, x / trackWidthRef.current));
    const raw = min + pct * (max - min);
    return clamp(Math.round(raw / step) * step);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => onValueChange(getValueFromX(e.nativeEvent.locationX)),
      onPanResponderMove: (e) => onValueChange(getValueFromX(e.nativeEvent.locationX)),
    })
  ).current;

  const fillPct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const thumbOffset = trackWidthRef.current
    ? (fillPct / 100) * trackWidthRef.current - 8
    : 0;

  return (
    <View
      style={sStyles.track}
      onLayout={(e) => { trackWidthRef.current = e.nativeEvent.layout.width; }}
      {...panResponder.panHandlers}
    >
      <View style={[sStyles.fill, { width: `${fillPct}%` as any }]} />
      <View style={[sStyles.thumb, { left: thumbOffset }]} />
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatINR(n: number) {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function calcEMI(principal: number, annualRate: number, months: number) {
  if (months === 0) return { emi: 0, interest: 0, total: principal };
  if (annualRate === 0) {
    const emi = principal / months;
    return { emi, interest: 0, total: principal };
  }
  const r = annualRate / 100 / 12;
  const emi = (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  const total = emi * months;
  const interest = total - principal;
  return { emi, interest, total };
}

const cashIcon = require('../../assets/cash-icon.png');

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function EMIPlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, name, amount } = useLocalSearchParams<{ id: string; name: string; amount: string }>();

  const principal = Number(amount) || 75000;
  const customerName = name || 'Customer';

  const [frequency, setFrequency] = useState(5);
  const [rate, setRate] = useState(5);
  const [tenure, setTenure] = useState(5);
  const [tenureUnit, setTenureUnit] = useState<'Year' | 'Monthly'>('Monthly');
  const [startDate, setStartDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const months = tenureUnit === 'Year' ? tenure * 12 : tenure;
  const { emi, interest, total } = calcEMI(principal, rate, months);

  const formatDate = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? 8 : 0 }]}>
          <BackButton onPress={() => router.back()} />
          <Text style={styles.headerTitle}>EMI Plan</Text>
          <View style={styles.headerBtn} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 90 }]}
        >
          {/* Customer card */}
          <View style={styles.customerCard}>
            <View style={styles.customerLeft}>
              <View style={styles.customerIconWrap}>
                <Image source={cashIcon} style={{ width: 22, height: 22, resizeMode: 'contain' }} />
              </View>
              <View>
                <Text style={styles.customerName}>{customerName}</Text>
                <Text style={styles.customerSubtitle}>Pending Amount</Text>
              </View>
            </View>
            <Text style={styles.customerAmount}>{formatINR(principal)}</Text>
          </View>

          {/* Convert to EMI */}
          <Text style={styles.sectionTitle}>Convert Amount to EMI</Text>
          <Text style={styles.sectionSubtitle}>Break the pending amount into smaller monthly payments</Text>

          <View style={styles.card}>
            {/* EMI Frequency */}
            <View style={styles.sliderRow}>
              <Text style={styles.sliderLabel}>EMI Frequency</Text>
              <View style={styles.sliderWrap}>
                <CustomSlider min={1} max={24} value={frequency} onValueChange={setFrequency} />
                <View style={styles.valueBadge}><Text style={styles.valueBadgeText}>{frequency}</Text></View>
              </View>
            </View>

            <View style={styles.rowDivider} />

            {/* Rate of Interest */}
            <View style={styles.sliderRow}>
              <Text style={styles.sliderLabel}>Rate of Interest (p.a)</Text>
              <View style={styles.sliderWrap}>
                <CustomSlider min={1} max={36} value={rate} onValueChange={setRate} />
                <View style={styles.valueBadge}><Text style={styles.valueBadgeText}>{rate}</Text></View>
              </View>
            </View>

            <View style={styles.rowDivider} />

            {/* Loan Tenure */}
            <View style={styles.sliderRow}>
              <View style={styles.tenureLabelRow}>
                <Text style={styles.sliderLabel}>Loan Tenure</Text>
                <View style={styles.tenureToggle}>
                  {(['Year', 'Monthly'] as const).map((u) => (
                    <TouchableOpacity
                      key={u}
                      style={[styles.tenureBtn, tenureUnit === u && styles.tenureBtnActive]}
                      onPress={() => { setTenureUnit(u); setTenure(u === 'Year' ? Math.min(tenure, 10) : tenure); }}
                    >
                      <Text style={[styles.tenureBtnText, tenureUnit === u && styles.tenureBtnTextActive]}>{u}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={styles.sliderWrap}>
                <CustomSlider
                  min={1}
                  max={tenureUnit === 'Year' ? 10 : 60}
                  value={tenure}
                  onValueChange={setTenure}
                />
                <View style={styles.valueBadge}><Text style={styles.valueBadgeText}>{tenure}</Text></View>
              </View>
            </View>

            <View style={styles.rowDivider} />

            {/* Start From */}
            <View style={styles.sliderRow}>
              <Text style={styles.sliderLabel}>Start From</Text>
              <TouchableOpacity style={styles.dateInput} onPress={() => setShowDatePicker(true)}>
                <Feather name="calendar" size={15} color="#9CA3AF" />
                <Text style={styles.dateInputText}>{formatDate(startDate)}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* EMI Breakdown */}
          <Text style={styles.sectionTitle}>EMI Breakdown</Text>
          <View style={styles.breakdownCard}>
            {[
              { label: 'EMI Amount',       value: formatINR(emi) },
              { label: 'Interest',          value: formatINR(interest) },
              { label: 'Total Amount',      value: formatINR(total) },
              { label: 'Payment Schedule',  value: `${months} EMIs of ${formatINR(emi)} each` },
            ].map(({ label, value }, i, arr) => (
              <View key={label} style={[styles.breakdownRow, i < arr.length - 1 && styles.breakdownRowBorder]}>
                <Text style={styles.breakdownLabel}>{label}</Text>
                <Text style={styles.breakdownValue}>{value}</Text>
              </View>
            ))}
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={startDate}
              mode="date"
              display="default"
              onChange={(_, d) => { setShowDatePicker(false); if (d) setStartDate(d); }}
            />
          )}
        </ScrollView>

        {/* Footer */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 8 }]}>
          <TouchableOpacity style={styles.confirmBtn} activeOpacity={0.85} onPress={() => router.back()}>
            <Text style={styles.confirmBtnText}>Confirm EMI Plan</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </>
  );
}

// ─── Slider styles ────────────────────────────────────────────────────────────

const sStyles = StyleSheet.create({
  track: {
    flex: 1, height: 4, backgroundColor: '#E5E7EB',
    borderRadius: 2, justifyContent: 'center',
  },
  fill: { height: 4, backgroundColor: '#D4A857', borderRadius: 2 },
  thumb: {
    position: 'absolute', width: 16, height: 16,
    borderRadius: 8, backgroundColor: '#D4A857',
    top: -6, shadowColor: '#D4A857',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4, shadowRadius: 4, elevation: 4,
  },
});

// ─── Screen styles ────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  headerBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '700', color: '#111', marginLeft: 12 },

  content: { paddingHorizontal: 20, paddingTop: 20 },

  // Customer card
  customerCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#F9FAFB', borderRadius: 14, padding: 16, marginBottom: 24,
  },
  customerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  customerIconWrap: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center',
  },
  customerName: { fontSize: 16, fontWeight: '700', color: '#111217', marginBottom: 2 },
  customerSubtitle: { fontSize: 12, color: '#9CA3AF' },
  customerAmount: { fontSize: 18, fontWeight: '700', color: '#111217' },

  // Section
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111217', marginBottom: 4 },
  sectionSubtitle: { fontSize: 13, color: '#9CA3AF', marginBottom: 16 },

  // Card
  card: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    paddingHorizontal: 16, marginBottom: 24,
  },
  rowDivider: { height: 1, backgroundColor: '#F3F4F6' },

  // Slider row
  sliderRow: { paddingVertical: 16 },
  sliderLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 12 },
  sliderWrap: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  valueBadge: {
    width: 36, height: 28, borderRadius: 6,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
  },
  valueBadgeText: { fontSize: 13, fontWeight: '600', color: '#111217' },

  // Tenure toggle
  tenureLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  tenureToggle: { flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 8, padding: 2 },
  tenureBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  tenureBtnActive: { backgroundColor: '#D4A857' },
  tenureBtnText: { fontSize: 12, fontWeight: '500', color: '#6B7280' },
  tenureBtnTextActive: { color: '#fff', fontWeight: '700' },

  // Date input
  dateInput: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    alignSelf: 'flex-start',
  },
  dateInputText: { fontSize: 14, color: '#111217' },

  // Breakdown
  breakdownCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    paddingHorizontal: 16, marginBottom: 24,
  },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14 },
  breakdownRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  breakdownLabel: { fontSize: 14, color: '#6B7280' },
  breakdownValue: { fontSize: 14, fontWeight: '600', color: '#111217' },

  // Footer
  footer: {
    paddingHorizontal: 20, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: '#F0F0F0', backgroundColor: '#fff',
  },
  confirmBtn: {
    backgroundColor: '#D4A857', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  confirmBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
