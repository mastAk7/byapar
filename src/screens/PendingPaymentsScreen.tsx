import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Keyboard,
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

const BREAKDOWN_ICONS = {
  cash:   require('../../assets/cash-icon.png'),
  gold:   require('../../assets/gold-bars.png'),
  silver: require('../../assets/silver-bars.png'),
};

// ─── Types ────────────────────────────────────────────────────────────────────

type DueStatus  = 'Due Today' | 'Overdue' | 'Due Later';
type PaymentTab = 'toReceive' | 'toPay';
type OpenDropdown = 'type' | 'pendingType' | 'city' | 'status' | 'state' | null;

interface PendingPayment {
  id: string;
  name: string;
  type: 'Customer' | 'Wholesaler';
  city: string;
  state: string;
  dueStatus: DueStatus;
  dueDate?: string; // DD/MM/YYYY — shown when dueStatus is 'Due Later'
  tab: PaymentTab;
  breakdown: {
    cash?: number;
    gold?: number;
    silver?: number;
  };
}

interface FilterState {
  type: string;
  pendingType: string;
  state: string;
  city: string;
  status: string;
  dueOn: string;
  minAmount: string;
  maxAmount: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const FILTER_TYPES        = ['All', 'Customer', 'Wholesaler'];
const FILTER_PENDING_TYPES = ['All', 'Cash', 'Gold', 'Silver'];
const FILTER_STATUSES     = ['All', 'Due Today', 'Overdue', 'Due Later'];


const DEFAULT_FILTERS: FilterState = {
  type: 'All', pendingType: 'All', state: 'All', city: 'All',
  status: 'All', dueOn: '',
  minAmount: '', maxAmount: '',
};

const STATUS_COLORS: Record<DueStatus, string> = {
  'Due Today': '#F97316',
  'Overdue':   '#EF4444',

  'Due Later': '#10B981',
};

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_PENDING_PAYMENTS: PendingPayment[] = [
  { id: '1', name: 'Pari Sharma',      type: 'Customer',   city: 'Delhi',     state: 'Delhi',         dueStatus: 'Due Today', tab: 'toReceive', breakdown: { cash: 35035 } },
  { id: '2', name: 'Mukesh Jewellers', type: 'Wholesaler', city: 'Patna',     state: 'Bihar',         dueStatus: 'Overdue',   tab: 'toReceive', breakdown: { cash: 115000, gold: 12.5 } },
  { id: '3', name: 'Amit Banga',       type: 'Wholesaler', city: 'Surat',     state: 'Gujarat',       dueStatus: 'Due Today', tab: 'toReceive', breakdown: { gold: 8.2 } },
  { id: '4', name: 'Rita Tiwari',      type: 'Customer',   city: 'Bangalore', state: 'Karnataka',     dueStatus: 'Due Today', tab: 'toReceive', breakdown: { cash: 50000, silver: 25 } },
  { id: '5', name: 'Raj Mehta',        type: 'Wholesaler', city: 'Mumbai',    state: 'Maharashtra',   dueStatus: 'Overdue',   tab: 'toPay',     breakdown: { cash: 80000, gold: 5.5 } },
  { id: '6', name: 'Sunita Agarwal',   type: 'Customer',   city: 'Jaipur',    state: 'Rajasthan',     dueStatus: 'Due Today', tab: 'toPay',     breakdown: { silver: 40 } },
  { id: '7', name: 'Deepak Soni',      type: 'Wholesaler', city: 'Ahmedabad', state: 'Gujarat',       dueStatus: 'Due Later', dueDate: '15/04/2026', tab: 'toReceive', breakdown: { cash: 22000, silver: 15 } },
  { id: '8', name: 'Kavita Jewels',    type: 'Wholesaler', city: 'Pune',      state: 'Maharashtra',   dueStatus: 'Due Later', dueDate: '22/04/2026', tab: 'toPay',     breakdown: { gold: 3.2 } },
];

const FILTER_CITIES = ['All', ...Array.from(new Set(MOCK_PENDING_PAYMENTS.map((p) => p.city))).sort()];
const FILTER_STATES = ['All', ...Array.from(new Set(MOCK_PENDING_PAYMENTS.map((p) => p.state))).sort()];

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ status, dueDate }: { status: DueStatus; dueDate?: string }) {
  const label = status === 'Due Later' && dueDate ? dueDate : status;
  return (
    <View style={[styles.badge, { backgroundColor: STATUS_COLORS[status] + '20' }]}>
      <Text style={[styles.badgeText, { color: STATUS_COLORS[status] }]}>{label}</Text>
    </View>
  );
}

function BreakdownChip({ type, value }: { type: 'cash' | 'gold' | 'silver'; value: number }) {
  const config = {
    cash:   { color: '#10B981', label: `₹${value.toLocaleString('en-IN')}` },
    gold:   { color: '#F59E0B', label: `${value}g` },
    silver: { color: '#9CA3AF', label: `${value}g` },
  };
  const { color, label } = config[type];
  return (
    <View style={styles.chip}>
      <Image source={BREAKDOWN_ICONS[type]} style={type === 'cash' ? styles.chipIconCash : styles.chipIcon} />
      <Text style={type === 'cash' ? styles.chipTextCash : [styles.chipText, { color }]}>{label}</Text>
    </View>
  );
}

function PaymentCard({
  item,
  isMultiselect,
  isSelected,
  onPress,
  onLongPress,
}: {
  item: PendingPayment;
  isMultiselect: boolean;
  isSelected: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.card, isSelected && styles.cardSelected]}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
    >
      <View style={styles.cardTopRow}>
        <Text style={styles.cardName}>{item.name}</Text>
        <View style={styles.cardTopRight}>
          {isMultiselect ? (
            <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
              {isSelected && <Feather name="check" size={13} color="#fff" />}
            </View>
          ) : (
            <>
              <StatusBadge status={item.dueStatus} dueDate={item.dueDate} />
              <Feather name="chevron-right" size={22} color="#11121766" />
            </>
          )}
        </View>
      </View>
      {!isMultiselect && (
        <View style={styles.cardSubRow}>
          <View style={styles.cardMetaRow}>
            <Text style={styles.cardMeta}>{item.type}</Text>
            <View style={styles.dot} />
            <Text style={styles.cardMeta}>{item.city}, {item.state}</Text>
          </View>
        </View>
      )}
      {isMultiselect && (
        <View style={styles.cardSubRow}>
          <View style={styles.cardMetaRow}>
            <Text style={styles.cardMeta}>{item.type}</Text>
            <View style={styles.dot} />
            <Text style={styles.cardMeta}>{item.city}</Text>
          </View>
        </View>
      )}
      <View style={styles.breakdownContainer}>
        <Text style={styles.breakdownLabel}>PENDING BREAKDOWN</Text>
        <View style={styles.chipRow}>
          {item.breakdown.cash   !== undefined && <BreakdownChip type="cash"   value={item.breakdown.cash} />}
          {item.breakdown.gold   !== undefined && <BreakdownChip type="gold"   value={item.breakdown.gold} />}
          {item.breakdown.silver !== undefined && <BreakdownChip type="silver" value={item.breakdown.silver} />}
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Filter Dropdown trigger ──────────────────────────────────────────────────

function FilterDropdown({
  label,
  value,
  isOpen,
  triggerRef,
  onPress,
}: {
  label: string;
  value: string;
  isOpen: boolean;
  triggerRef: React.RefObject<View | null>;
  onPress: () => void;
}) {
  return (
    <View style={styles.dropdownWrapper}>
      <Text style={styles.dropdownLabel}>{label}</Text>
      <View ref={triggerRef}>
        <TouchableOpacity
          style={[styles.dropdownTrigger, isOpen && styles.dropdownTriggerOpen]}
          onPress={onPress}
          activeOpacity={0.7}
        >
          <Text style={styles.dropdownValue}>{value}</Text>
          <Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color="#6B7280" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Filter Sheet ─────────────────────────────────────────────────────────────

const DROPDOWN_OPTIONS: Record<NonNullable<OpenDropdown>, string[]> = {
  type:        FILTER_TYPES,
  pendingType: FILTER_PENDING_TYPES,
  state:       FILTER_STATES,
  city:        FILTER_CITIES,
  status:      FILTER_STATUSES,
};


interface DropdownPosition { x: number; y: number; width: number }

function FilterSheet({
  visible,
  onClose,
  onApply,
}: {
  visible: boolean;
  onClose: () => void;
  onApply: (filters: FilterState) => void;
}) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<FilterState>(DEFAULT_FILTERS);
  const [activeDropdown, setActiveDropdown] = useState<OpenDropdown>(null);
  const [dropdownPos, setDropdownPos] = useState<DropdownPosition | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [showDueOnPicker, setShowDueOnPicker] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  React.useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    });
    return () => { show.remove(); hide.remove(); };
  }, []);

  // One ref per trigger — used to measure screen position
  const refs: Record<NonNullable<OpenDropdown>, React.RefObject<View | null>> = {
    type:        useRef<View>(null),
    pendingType: useRef<View>(null),
    state:       useRef<View>(null),
    city:        useRef<View>(null),
    status:      useRef<View>(null),
  };

  const openDropdown = (key: NonNullable<OpenDropdown>) => {
    if (activeDropdown === key) { setActiveDropdown(null); return; }
    refs[key].current?.measureInWindow((x, y, width, height) => {
      setDropdownPos({ x, y: y + height + 4, width });
      setActiveDropdown(key);
    });
  };

  const selectOption = (val: string) => {
    if (activeDropdown) setDraft((d) => ({ ...d, [activeDropdown]: val }));
    setActiveDropdown(null);
  };

  const handleApply = () => { onApply(draft); onClose(); setActiveDropdown(null); };
  const handleClear = () => { setDraft(DEFAULT_FILTERS); onApply(DEFAULT_FILTERS); onClose(); setActiveDropdown(null); };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        {/* Dismiss dropdown on outside tap */}
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => activeDropdown ? setActiveDropdown(null) : onClose()}
        >
          <TouchableWithoutFeedback>
            <View style={[styles.sheetPanel, { paddingBottom: Math.max(insets.bottom, 24), marginBottom: keyboardHeight }]}>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>Filter Pending Payments</Text>
              <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {/* Row 1: By Type | By Pending Type */}
                <View style={styles.dropdownRow}>
                  <FilterDropdown label="By Type"         value={draft.type}        isOpen={activeDropdown === 'type'}        triggerRef={refs.type}        onPress={() => openDropdown('type')} />
                  <FilterDropdown label="By Pending Type" value={draft.pendingType} isOpen={activeDropdown === 'pendingType'} triggerRef={refs.pendingType} onPress={() => openDropdown('pendingType')} />
                </View>

                {/* Row 2: State | City */}
                <View style={styles.dropdownRow}>
                  <FilterDropdown label="State" value={draft.state} isOpen={activeDropdown === 'state'} triggerRef={refs.state} onPress={() => openDropdown('state')} />
                  <FilterDropdown label="City"  value={draft.city}  isOpen={activeDropdown === 'city'}  triggerRef={refs.city}  onPress={() => openDropdown('city')} />
                </View>

                {/* Row 3: By Status | Due on */}
                <View style={styles.dropdownRow}>
                  <FilterDropdown label="By Status" value={draft.status} isOpen={activeDropdown === 'status'} triggerRef={refs.status} onPress={() => openDropdown('status')} />
                  <View style={styles.dropdownWrapper}>
                    <Text style={styles.dropdownLabel}>Due on</Text>
                    <TouchableOpacity
                      style={[styles.dropdownTrigger, { justifyContent: 'space-between' }]}
                      onPress={() => setShowDueOnPicker(true)}
                      activeOpacity={0.7}
                    >
                      <Text style={draft.dueOn ? styles.dropdownValue : { color: '#9CA3AF', fontSize: 14 }}>
                        {draft.dueOn || 'DD/MM/YYYY'}
                      </Text>
                      <Feather name="calendar" size={15} color="#6B7280" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Row 4: Amount Range */}
                <Text style={styles.amountRangeTitle}>By Amount Range</Text>
                <View style={styles.amountRow}>
                  <View style={styles.amountInput}>
                    <Text style={styles.amountPrefix}>₹</Text>
                    <TextInput style={styles.amountField} placeholder="Min Amount" placeholderTextColor="#9CA3AF" keyboardType="numeric" value={draft.minAmount} onChangeText={(v) => setDraft((d) => ({ ...d, minAmount: v }))} />
                  </View>
                  <View style={styles.amountInput}>
                    <Text style={styles.amountPrefix}>₹</Text>
                    <TextInput style={styles.amountField} placeholder="Max Amount" placeholderTextColor="#9CA3AF" keyboardType="numeric" value={draft.maxAmount} onChangeText={(v) => setDraft((d) => ({ ...d, maxAmount: v }))} />
                  </View>
                </View>

                {/* Actions */}
                <View style={styles.sheetActions}>
                  <TouchableOpacity style={styles.applyBtn} onPress={handleApply} activeOpacity={0.85}>
                    <Text style={styles.applyBtnText}>Apply Filters</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.clearBtn} onPress={handleClear} activeOpacity={0.85}>
                    <Text style={styles.clearBtnText}>Clear Filters</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>

        {/* Dropdown options — rendered at Modal root, never clipped by sheetPanel */}
        {activeDropdown && dropdownPos && (
          <View style={[styles.dropdownOptions, { top: dropdownPos.y, left: dropdownPos.x, width: dropdownPos.width }]}>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {DROPDOWN_OPTIONS[activeDropdown].map((opt) => (
                <TouchableOpacity key={opt} style={styles.dropdownOption} onPress={() => selectOption(opt)} activeOpacity={0.7}>
                  <Text style={[styles.dropdownOptionText, draft[activeDropdown] === opt && styles.dropdownOptionTextSelected]}>{opt}</Text>
                  {draft[activeDropdown] === opt && <Feather name="check" size={14} color="#111217" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
        {showDueOnPicker && (
          <DateTimePicker
            value={draft.dueOn ? (() => { const [d, m, y] = draft.dueOn.split('/'); return new Date(+y, +m - 1, +d); })() : new Date()}
            mode="date"
            display="default"
            onChange={(_, date) => {
              setShowDueOnPicker(false);
              if (date) {
                const dd = String(date.getDate()).padStart(2, '0');
                const mm = String(date.getMonth() + 1).padStart(2, '0');
                const yyyy = date.getFullYear();
                setDraft((d) => ({ ...d, dueOn: `${dd}/${mm}/${yyyy}` }));
              }
            }}
          />
        )}
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function PendingPaymentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<PaymentTab>('toReceive');
  const [showFilter, setShowFilter] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [isMultiselect, setIsMultiselect] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const enterMultiselect = (id: string) => {
    setIsMultiselect(true);
    setSelectedIds(new Set([id]));
  };

  const toggleSelect = (id: string) => {
    if (!isMultiselect) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const exitMultiselect = () => {
    setIsMultiselect(false);
    setSelectedIds(new Set());
  };

  const filtered = MOCK_PENDING_PAYMENTS.filter((p) => {
    if (p.tab !== activeTab) return false;
    if (appliedFilters.type !== 'All' && p.type !== appliedFilters.type) return false;
    if (appliedFilters.pendingType !== 'All') {
      const pt = appliedFilters.pendingType.toLowerCase() as 'cash' | 'gold' | 'silver';
      if (p.breakdown[pt] === undefined) return false;
    }
    if (appliedFilters.state !== 'All' && p.state !== appliedFilters.state) return false;
    if (appliedFilters.city !== 'All' && p.city !== appliedFilters.city) return false;
    if (appliedFilters.status !== 'All' && p.dueStatus !== appliedFilters.status) return false;
    if (appliedFilters.dueOn && p.dueDate !== appliedFilters.dueOn) return false;
    if (appliedFilters.minAmount) {
      const total = p.breakdown.cash ?? 0;
      if (total < Number(appliedFilters.minAmount)) return false;
    }
    if (appliedFilters.maxAmount) {
      const total = p.breakdown.cash ?? 0;
      if (total > Number(appliedFilters.maxAmount)) return false;
    }
    return true;
  });

  const isFiltered = JSON.stringify(appliedFilters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <SafeAreaView style={styles.container}>
        {/* ── Header ── */}
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? 8 : 0 }]}>
          <BackButton onPress={() => router.back()} />
          <Text style={styles.headerTitle}>Pending Payments</Text>
          <TouchableOpacity style={styles.headerBtn} onPress={() => setShowFilter(true)}>
            <Feather name="filter" size={20} color={isFiltered ? '#E0A844' : '#111'} />
          </TouchableOpacity>
        </View>

        {/* ── Tab switcher ── */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'toReceive' && styles.tabActive]}
            onPress={() => setActiveTab('toReceive')}
          >
            <Text style={[styles.tabText, activeTab === 'toReceive' && styles.tabTextActive]}>
              To Receive
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'toPay' && styles.tabActive]}
            onPress={() => setActiveTab('toPay')}
          >
            <Text style={[styles.tabText, activeTab === 'toPay' && styles.tabTextActive]}>
              To Pay
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Multiselect bar ── */}
        {isMultiselect && (
          <View style={styles.multiselectBar}>
            <TouchableOpacity style={styles.multiselectCheckbox} onPress={exitMultiselect}>
              <Feather name="x" size={14} color="#111" />
            </TouchableOpacity>
            <Text style={styles.multiselectLabel}>Multiselect</Text>
            <Text style={styles.multiselectCount}>{selectedIds.size} selected</Text>
          </View>
        )}

        {/* ── List ── */}
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PaymentCard
              item={item}
              isMultiselect={isMultiselect}
              isSelected={selectedIds.has(item.id)}
              onPress={() => isMultiselect ? toggleSelect(item.id) : router.push({ pathname: '/payment-details', params: { ids: item.id } })}
              onLongPress={() => enterMultiselect(item.id)}
            />
          )}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (isMultiselect ? 90 : 16) }]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No pending payments</Text>
            </View>
          }
        />

        {/* ── Multiselect action bar ── */}
        {isMultiselect && (
          <View style={[styles.multiselectActionBar, { paddingBottom: insets.bottom + 12 }]}>
            <Text style={styles.multiselectActionCount}>Selected: {selectedIds.size}</Text>
            <TouchableOpacity
              style={[styles.multiselectActionBtn, selectedIds.size === 0 && { opacity: 0.5 }]}
              disabled={selectedIds.size === 0}
              activeOpacity={0.85}
              onPress={() => router.push({ pathname: '/send-reminder', params: { ids: [...selectedIds].join(',') } })}
            >
              <Text style={styles.multiselectActionBtnText}>Continue</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Filter sheet ── */}
        <FilterSheet
          visible={showFilter}
          onClose={() => setShowFilter(false)}
          onApply={(f) => setAppliedFilters(f)}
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

  // Tabs
  tabContainer: {
    flexDirection: 'row', marginHorizontal: 16, marginVertical: 20,
    backgroundColor: '#fff', borderRadius: 14, padding: 6,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  tab: { flex: 1, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', borderRadius: 10, backgroundColor: '#fff' },
  tabActive: { backgroundColor: '#111217' },
  tabText: { fontSize: 14, fontWeight: '600', lineHeight: 21, color: '#707174' },
  tabTextActive: { color: '#fff' },

  // List
  listContent: {},

  // Card
  card: { backgroundColor: '#fff', paddingVertical: 16, paddingHorizontal: 28, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  cardName: { fontSize: 18, fontWeight: '700', color: '#111217', flex: 1, marginRight: 8 },
  cardSubRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardMeta: { fontSize: 14, color: '#11121780' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#11121780' },

  // Badge
  cardTopRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },

  // Breakdown
  breakdownContainer: { borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 12, gap: 8 },
  breakdownLabel: { fontSize: 10, fontWeight: '600', color: '#11121799', letterSpacing: 0.7 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chipIcon: { width: 18, height: 18, resizeMode: 'contain' },
  chipIconCash: { width: 20, height: 20, resizeMode: 'contain' },
  chipText: { fontSize: 14, fontWeight: '600' },
  chipTextCash: { fontSize: 14, fontWeight: '600', color: '#111217' },

  // Empty
  emptyContainer: { alignItems: 'center', paddingTop: 60 },
  emptyText: { fontSize: 15, color: '#9CA3AF' },

  // Filter sheet overlay + panel
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheetPanel: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: '85%',
  },
  sheetHandle: { width: 40, height: 4, backgroundColor: '#E5E7EB', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: '#111', marginBottom: 24 },

  // Filter dropdowns
  dropdownRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  dropdownWrapper: { flex: 1 },
  dropdownLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  dropdownTrigger: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 12, backgroundColor: '#fff',
  },
  dropdownTriggerOpen: { borderColor: '#111217' },
  dropdownValue: { fontSize: 14, color: '#111', fontWeight: '500' },
  dropdownOptions: {
    position: 'absolute',
    zIndex: 9999,
    elevation: 20,
    maxHeight: 220,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  dropdownOption: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  dropdownOptionText: { fontSize: 14, color: '#374151' },
  dropdownOptionTextSelected: { fontWeight: '700', color: '#111' },

  // Amount range
  amountRangeTitle: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  amountRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  amountInput: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  amountPrefix: { fontSize: 14, color: '#9CA3AF', marginRight: 4 },
  amountField: { flex: 1, fontSize: 14, color: '#111', padding: 0 },

  // Sheet action buttons
  sheetActions: { gap: 12, marginTop: 8 },
  applyBtn: {
    backgroundColor: '#D4A857', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  applyBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  clearBtn: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  clearBtnText: { fontSize: 16, fontWeight: '600', color: '#11121780' },

  // Card selected state
  cardSelected: { backgroundColor: '#FDF8EE' },

  // Checkbox
  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 1.5, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fff',
  },
  checkboxSelected: { backgroundColor: '#111217', borderColor: '#111217' },

  // Multiselect bar
  multiselectBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 10,
    backgroundColor: '#F9FAFB', borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
    gap: 10,
  },
  multiselectCheckbox: {
    width: 24, height: 24, borderRadius: 6,
    borderWidth: 1.5, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fff',
  },
  multiselectLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: '#111217' },
  multiselectCount: { fontSize: 13, color: '#11121780', fontWeight: '500' },

  // Multiselect action bar
  multiselectActionBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: '#E5E7EB',
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  multiselectActionCount: { fontSize: 14, fontWeight: '600', color: '#111217' },
  multiselectActionBtn: {
    flex: 1, backgroundColor: '#D4A857', borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  multiselectActionBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
