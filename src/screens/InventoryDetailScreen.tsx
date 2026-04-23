import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AddBranchBottomSheet, { BranchFormData } from '../components/ui/AddBranchBottomSheet';
import BranchesBottomSheet from '../components/ui/BranchesBottomSheet';
import MerchantCard from '../components/ui/MerchantCard';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { DocumentRepository } from '../middleware/repositories/DocumentRepository';
import { databaseService } from '../services/databaseService';
import { getRateForPurity } from '../services/rateService'; // async — uses live DB rate
import type { Branch } from '../middleware/types';

const goldIcon = require('../../assets/gold-bars.png');
const silverIcon = require('../../assets/silver-bars.png');

type InventoryType = 'gold' | 'silver';

const TYPE_OPTIONS: { value: InventoryType; label: string }[] = [
  { value: 'gold', label: 'Gold' },
  { value: 'silver', label: 'Silver' },
];

const PURITIES_BY_TYPE: Record<string, string[]> = {
  gold: ['24K', '22K', '18K', '14K'],
  silver: ['99.9%', '92.5%'],
};

interface HistoryEntry {
  id: string;
  action: 'credit' | 'debit';
  value: number;
  weight: number;
  shopName: string;
  billId: string | null;
  inventoryId: string | null;
  date: string;
}

interface InventorySummary {
  totalWeight: number;
  totalValue: number;
  ratePerGram: number;
  lastUpdated: string;
  history: HistoryEntry[];
}

export default function InventoryDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const [selectedType, setSelectedType] = useState<InventoryType>(
    (params.type as InventoryType) || 'gold'
  );
  const [selectedPurity, setSelectedPurity] = useState<string>(
    (params.purity as string) || '24K'
  );
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showPurityDropdown, setShowPurityDropdown] = useState(false);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Branch selection
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedBranchLogoUri, setSelectedBranchLogoUri] = useState<string | null>(null);
  const [showBranchesModal, setShowBranchesModal] = useState(false);
  const [showAddBranchModal, setShowAddBranchModal] = useState(false);

  // Purchase detail bottom sheet
  const [showPurchaseSheet, setShowPurchaseSheet] = useState(false);
  const [purchaseDetail, setPurchaseDetail] = useState<any>(null);
  const [purchaseDetailLoading, setPurchaseDetailLoading] = useState(false);

  // Custom purities from DB
  const [customPurities, setCustomPurities] = useState<string[]>([]);

  const purities = [...(PURITIES_BY_TYPE[selectedType] || []), ...customPurities];

  // Load custom purities from DB for silver
  useEffect(() => {
    const loadCustomPurities = async () => {
      if (!databaseService.isInitialized() || selectedType !== 'silver') {
        setCustomPurities([]);
        return;
      }
      try {
        const rows = await databaseService.query(
          `SELECT DISTINCT purity FROM assets WHERE LOWER(type) = 'silver' AND purity IS NOT NULL`,
        );
        const dbPurities = rows
          .map((r: any) => String(r.purity))
          .filter((p: string) => !PURITIES_BY_TYPE.silver.includes(p) && p !== 'N/A');
        setCustomPurities(dbPurities);
      } catch (err) {
        console.error('[InventoryDetail] custom purities error', err);
      }
    };
    loadCustomPurities();
  }, [selectedType]);

  // Load branches
  useEffect(() => {
    const loadBranches = async () => {
      if (!databaseService.isInitialized()) return;
      try {
        const data = await BranchRepository.getActive();
        const dataWithLogos = await Promise.all(
          data.map(async (b) => ({
            ...b,
            logoUri: (await DocumentRepository.retrieveBranchLogo(b.id)) ?? undefined,
          }))
        );
        setBranches(dataWithLogos);
        if (dataWithLogos.length > 0) {
          setSelectedBranch(dataWithLogos[0]);
          setSelectedBranchLogoUri(dataWithLogos[0].logoUri ?? null);
        }
      } catch (err) {
        console.error('[InventoryDetail] Failed to load branches:', err);
      }
    };
    loadBranches();
  }, []);

  const loadData = useCallback(async () => {
    if (!databaseService.isInitialized()) return;
    setLoading(true);
    try {
      // Query all assets for net totals (credit - debit)
      const allRows = await databaseService.query(
        `SELECT a.id, a.type, a.purity, a.value, a.weight, a.action, a.created_at
        FROM assets a
        WHERE LOWER(a.type) = LOWER(?) AND LOWER(COALESCE(a.purity, 'N/A')) = LOWER(?)
        ORDER BY a.created_at DESC`,
        [selectedType, selectedPurity]
      );

      // Calculate net totals from all assets
      let creditWeight = 0, debitWeight = 0;
      for (const r of allRows) {
        const wt = Number(r.weight) || 0;
        if (r.action === 'credit') creditWeight += wt;
        else if (r.action === 'debit') debitWeight += wt;
      }
      const totalWeight = creditWeight - debitWeight;

      const ratePerGram = await getRateForPurity(selectedType, selectedPurity);
      const totalValue = ratePerGram > 0 && totalWeight > 0 ? ratePerGram * totalWeight : 0;

      const lastUpdated = allRows.length > 0
        ? new Date(allRows[0].created_at).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' })
        : '—';

      // Query purchase history via inventory_assets → inventory, filtered by branch if selected
      const branchFilter = selectedBranch ? ' AND inv.branch_id = ?' : '';
      const branchParams = selectedBranch ? [selectedType, selectedPurity, selectedBranch.id] : [selectedType, selectedPurity];
      const purchaseRows = await databaseService.query(
        `SELECT
          a.id, a.value, a.weight, a.created_at,
          inv.id as inventory_id,
          c.name as customer_name
        FROM assets a
        JOIN inventory_assets ia ON ia.asset_id = a.id
        JOIN inventory inv ON inv.id = ia.inventory_id
        LEFT JOIN customer c ON c.id = inv.customer_id
        WHERE LOWER(a.type) = LOWER(?) AND LOWER(COALESCE(a.purity, 'N/A')) = LOWER(?)
          AND a.action = 'credit'${branchFilter}
        ORDER BY a.created_at DESC`,
        branchParams
      );

      const history: HistoryEntry[] = purchaseRows.map((r: any) => ({
        id: r.id,
        action: 'credit' as const,
        value: Number(r.value) || 0,
        weight: Number(r.weight) || 0,
        shopName: r.customer_name || 'Unknown Supplier',
        billId: null,
        inventoryId: r.inventory_id || null,
        date: r.created_at
          ? new Date(r.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
          : '',
      }));

      setSummary({ totalWeight, totalValue, ratePerGram, lastUpdated, history });
    } catch (err) {
      console.error('[InventoryDetailScreen] loadData error', err);
    } finally {
      setLoading(false);
    }
  }, [selectedType, selectedPurity, selectedBranch]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const getTypeLabel = () =>
    TYPE_OPTIONS.find((t) => t.value === selectedType)?.label || selectedType;

  const getSummaryTitle = () => {
    if (purities.length > 0) return `${selectedPurity} ${getTypeLabel()}`;
    return getTypeLabel();
  };

  const formatWeight = (w: number) =>
    w >= 1000 ? `${(w / 1000).toFixed(2)}kg` : `${w.toFixed(2)}g`;

  const fetchAndShowPurchaseDetail = async (item: HistoryEntry) => {
    setPurchaseDetail(null);
    setShowPurchaseSheet(true);
    setPurchaseDetailLoading(true);
    try {
      const rows = await databaseService.query(
        `SELECT
          a.type, a.purity, a.weight, a.value, a.cost_per_gram,
          c.name as customer_name, c.phone as customer_phone,
          c.gov_id as customer_gstin, c.address as customer_address,
          c.aadhaar as customer_aadhaar,
          inv.due_cash, inv.due_metal
        FROM assets a
        LEFT JOIN inventory_assets ia ON ia.asset_id = a.id
        LEFT JOIN inventory inv ON inv.id = ia.inventory_id
        LEFT JOIN customer c ON c.id = inv.customer_id
        WHERE a.id = ?`,
        [item.id]
      );

      const row = rows[0] || {};
      const totalAmount = Number(row.value) || item.value;

      setPurchaseDetail({
        supplierName: row.customer_name || item.shopName || 'Unknown Supplier',
        phone: row.customer_phone || '',
        address: row.customer_address || '',
        aadhaar: row.customer_aadhaar || '',
        gstin: row.customer_gstin || '',
        itemType: String(row.type || selectedType),
        purity: row.purity || selectedPurity,
        weight: Number(row.weight) || item.weight,
        date: item.date,
        totalAmount,
        dueCash: Number(row.due_cash) || 0,
        dueMetal: Number(row.due_metal) || 0,
      });
    } catch (err) {
      console.error('[InventoryDetail] fetchPurchaseDetail error', err);
    } finally {
      setPurchaseDetailLoading(false);
    }
  };

  const onHistoryPress = (item: HistoryEntry) => {
    fetchAndShowPurchaseDetail(item);
  };

  const handleAddBranch = async (data: BranchFormData) => {
    try {
      const newBranch = await BranchRepository.create({
        name: data.shopName.trim(),
        address: data.address?.trim() || '',
        gstin: data.gstin?.trim() || '',
        ownerName: '',
        state: '',
        pinCode: '',
        syncStatus: 'pending',
      });
      setBranches((prev) => [...prev, newBranch]);
      setSelectedBranch(newBranch);
      setShowAddBranchModal(false);
    } catch (err) {
      console.error('[InventoryDetail] Failed to add branch:', err);
    }
  };

  const renderTypeIcon = (type: string, size = 20) => {
    if (type === 'gold') return <Image source={goldIcon} style={{ width: size, height: size }} resizeMode="contain" />;
    return <Image source={silverIcon} style={{ width: size, height: size }} resizeMode="contain" />;
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.headerTitle}>Total Inventory</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E0A844" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Branch Selection */}
          {selectedBranch ? (
            <MerchantCard
              name={selectedBranch.name}
              address={selectedBranch.address || ''}
              gstin={selectedBranch.gstin || ''}
              logoUri={selectedBranchLogoUri ?? undefined}
              onPress={() => setShowBranchesModal(true)}
            />
          ) : (
            <TouchableOpacity
              style={styles.selectBranchButton}
              onPress={() => setShowBranchesModal(true)}
            >
              <Feather name="map-pin" size={20} color="#666" />
              <Text style={styles.selectBranchText}>Select Branch</Text>
              <Feather name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          )}

          {/* Type and Purity Dropdowns */}
          <View style={styles.dropdownRow}>
            <View style={styles.dropdownContainer}>
              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => setShowTypeDropdown(true)}
              >
                {renderTypeIcon(selectedType, 18)}
                <Text style={styles.dropdownText}>{getTypeLabel()}</Text>
                <Feather name="chevron-down" size={16} color="#666" />
              </TouchableOpacity>
            </View>

            {purities.length > 0 && (
              <View style={styles.dropdownContainer}>
                <TouchableOpacity
                  style={styles.dropdown}
                  onPress={() => setShowPurityDropdown(true)}
                >
                  {renderTypeIcon(selectedType, 18)}
                  <Text style={styles.dropdownText}>{selectedPurity}</Text>
                  <Feather name="chevron-down" size={16} color="#666" />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Summary Card */}
          <View style={[styles.summaryCard, selectedType === 'gold' && styles.summaryCardGold]}>
            <View style={styles.summaryLeft}>
              <Text style={styles.summaryTitle}>{getSummaryTitle()}</Text>
              {summary && summary.totalWeight !== 0 && (
                <Text style={styles.summaryWeight}>
                  Wgt. {formatWeight(summary.totalWeight)}
                </Text>
              )}
              <Text style={styles.summaryValue}>
                ₹{Math.round(summary?.totalValue || 0).toLocaleString('en-IN')}
              </Text>
              <Text style={styles.summaryUpdate}>Last updated on {summary?.lastUpdated || '—'}</Text>
            </View>
            <View style={styles.summaryRight}>
              {summary && summary.ratePerGram > 0 && (
                <View style={styles.rateBox}>
                  <Text style={styles.rateBoxText}>
                    ₹{summary.ratePerGram.toLocaleString('en-IN')}/gram
                  </Text>
                </View>
              )}
              <Image
                source={selectedType === 'gold' ? goldIcon : silverIcon}
                style={styles.metalImage}
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Purchase History */}
          <View style={styles.historySection}>
            <Text style={styles.historyTitle}>Purchase History</Text>
            {summary && summary.history.length > 0 ? (
              summary.history.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.historyItem}
                  onPress={() => onHistoryPress(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.historyItemLeft}>
                    {renderTypeIcon(selectedType, 20)}
                    <View style={styles.historyItemContent}>
                      <Text style={styles.historyItemName}>{item.shopName}</Text>
                      <Text style={styles.historyItemMeta}>
                        {item.weight > 0 ? `${item.weight.toFixed(2)}g` : ''} {item.date ? `• ${item.date}` : ''}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.historyItemRight}>
                    <Text style={styles.historyItemAmount}>
                      ₹{Math.round(item.value).toLocaleString('en-IN')}
                    </Text>
                    <Feather name="chevron-right" size={16} color="#999" />
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyHistory}>
                <Text style={styles.emptyHistoryText}>No purchase history yet.</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {/* Type Dropdown Modal */}
      <Modal
        visible={showTypeDropdown}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTypeDropdown(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowTypeDropdown(false)}
        >
          <View style={styles.dropdownModal}>
            <View style={styles.dropdownModalHeader}>
              <Text style={styles.dropdownModalTitle}>Select Type</Text>
              <Feather name="chevron-up" size={16} color="#666" />
            </View>
            {TYPE_OPTIONS.map((type) => (
              <TouchableOpacity
                key={type.value}
                style={styles.dropdownOption}
                onPress={() => {
                  setSelectedType(type.value);
                  const newPurities = PURITIES_BY_TYPE[type.value] || [];
                  setSelectedPurity(newPurities[0] || '');
                  setShowTypeDropdown(false);
                }}
              >
                {renderTypeIcon(type.value, 20)}
                <Text style={styles.dropdownOptionText}>{type.label}</Text>
                {selectedType === type.value && (
                  <Feather name="check" size={18} color="#E0A844" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Purity Dropdown Modal */}
      {purities.length > 0 && (
        <Modal
          visible={showPurityDropdown}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPurityDropdown(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowPurityDropdown(false)}
          >
            <View style={[styles.dropdownModal, styles.purityDropdownModal]}>
              <View style={styles.dropdownModalHeader}>
                <Text style={styles.dropdownModalTitle}>Select Purity</Text>
                <Feather name="chevron-up" size={16} color="#666" />
              </View>
              {purities.map((p) => (
                <TouchableOpacity
                  key={p}
                  style={styles.dropdownOption}
                  onPress={() => {
                    setSelectedPurity(p);
                    setShowPurityDropdown(false);
                  }}
                >
                  <Text style={styles.dropdownOptionText}>{p}</Text>
                  {selectedPurity === p && (
                    <Feather name="check" size={18} color="#E0A844" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Branches Bottom Sheet */}
      <BranchesBottomSheet
        visible={showBranchesModal}
        branches={branches}
        onClose={() => setShowBranchesModal(false)}
        onSelectBranch={async (b) => {
          setSelectedBranch(b as Branch);
          const uri = await DocumentRepository.retrieveBranchLogo(b.id);
          setSelectedBranchLogoUri(uri);
        }}
        onAddShop={() => {
          setShowBranchesModal(false);
          setShowAddBranchModal(true);
        }}
      />

      {/* Add Branch Bottom Sheet */}
      <AddBranchBottomSheet
        visible={showAddBranchModal}
        onClose={() => setShowAddBranchModal(false)}
        onAddBranch={handleAddBranch}
      />

      {/* Purchase Detail Bottom Sheet */}
      <Modal
        visible={showPurchaseSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPurchaseSheet(false)}
      >
        <TouchableOpacity
          style={pdStyles.overlay}
          activeOpacity={1}
          onPress={() => setShowPurchaseSheet(false)}
        >
          <TouchableWithoutFeedback>
            <View style={pdStyles.sheet}>
              <View style={pdStyles.handle} />

              {purchaseDetailLoading ? (
                <View style={pdStyles.loadingContainer}>
                  <ActivityIndicator size="large" color="#E0A844" />
                </View>
              ) : purchaseDetail ? (
                <ScrollView showsVerticalScrollIndicator={false}>
                  {/* Supplier name */}
                  <Text style={pdStyles.supplierTitle}>{purchaseDetail.supplierName}</Text>

                  {/* Shop Summary */}
                  <Text style={pdStyles.sectionTitle}>Shop Summary</Text>
                  <View style={pdStyles.section}>
                    {!!purchaseDetail.phone && (
                      <View style={pdStyles.row}>
                        <Text style={pdStyles.rowLabel}>Contact Number</Text>
                        <Text style={pdStyles.rowValue}>{purchaseDetail.phone}</Text>
                      </View>
                    )}
                    {!!purchaseDetail.address && (
                      <View style={pdStyles.row}>
                        <Text style={pdStyles.rowLabel}>Address</Text>
                        <Text style={[pdStyles.rowValue, pdStyles.rowValueRight]}>{purchaseDetail.address}</Text>
                      </View>
                    )}
                    {!!purchaseDetail.aadhaar && (
                      <View style={pdStyles.row}>
                        <Text style={pdStyles.rowLabel}>Aadhaar Number</Text>
                        <Text style={pdStyles.rowValue}>{purchaseDetail.aadhaar}</Text>
                      </View>
                    )}
                    {!!purchaseDetail.gstin && (
                      <View style={pdStyles.row}>
                        <Text style={pdStyles.rowLabel}>GSTIN/PAN</Text>
                        <Text style={pdStyles.rowValue}>{purchaseDetail.gstin}</Text>
                      </View>
                    )}
                  </View>

                  {/* Purchase Detail */}
                  <Text style={pdStyles.sectionTitle}>Purchase Detail</Text>
                  <View style={pdStyles.section}>
                    <View style={pdStyles.row}>
                      <Text style={pdStyles.rowLabel}>Item</Text>
                      <Text style={pdStyles.rowValue}>
                        {purchaseDetail.itemType.charAt(0).toUpperCase() + purchaseDetail.itemType.slice(1)}
                        {purchaseDetail.purity ? `(${purchaseDetail.purity})` : ''}
                      </Text>
                    </View>
                    {purchaseDetail.weight > 0 && (
                      <View style={pdStyles.row}>
                        <Text style={pdStyles.rowLabel}>Net. Weight</Text>
                        <Text style={pdStyles.rowValue}>{purchaseDetail.weight} gm</Text>
                      </View>
                    )}
                    {!!purchaseDetail.date && (
                      <View style={pdStyles.row}>
                        <Text style={pdStyles.rowLabel}>Date</Text>
                        <Text style={pdStyles.rowValue}>{purchaseDetail.date}</Text>
                      </View>
                    )}
                    <View style={pdStyles.row}>
                      <Text style={pdStyles.rowLabel}>Purchase</Text>
                      <Text style={[pdStyles.rowValue, pdStyles.amountValue]}>
                        ₹{Math.round(purchaseDetail.totalAmount).toLocaleString('en-IN')}
                      </Text>
                    </View>
                    {purchaseDetail.dueCash > 0 && (
                      <View style={pdStyles.row}>
                        <Text style={[pdStyles.rowLabel, pdStyles.dueLabel]}>Due Cash</Text>
                        <Text style={[pdStyles.rowValue, pdStyles.dueValue]}>
                          ₹{Math.round(purchaseDetail.dueCash).toLocaleString('en-IN')}
                        </Text>
                      </View>
                    )}
                    {purchaseDetail.dueMetal > 0 && (
                      <View style={pdStyles.row}>
                        <Text style={[pdStyles.rowLabel, pdStyles.dueLabel]}>Due Metal</Text>
                        <Text style={[pdStyles.rowValue, pdStyles.dueValue]}>
                          {purchaseDetail.dueMetal.toFixed(2)}g
                        </Text>
                      </View>
                    )}
                  </View>
                </ScrollView>
              ) : null}
            </View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    width: 40,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 20,
  },
  selectBranchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 16,
    marginBottom: 20,
    backgroundColor: '#FFF',
    gap: 8,
  },
  selectBranchText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#666',
    flex: 1,
  },

  // Dropdowns
  dropdownRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  dropdownContainer: {
    flex: 1,
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  dropdownText: {
    flex: 1,
    fontSize: 15,
    color: '#000',
    fontWeight: '500',
  },

  // Summary
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    overflow: 'hidden',
  },
  summaryCardGold: {
    backgroundColor: '#FFF9E6',
  },
  summaryLeft: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  summaryWeight: {
    fontSize: 13,
    color: '#666',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#E0A844',
    marginBottom: 8,
  },
  summaryUpdate: {
    fontSize: 11,
    color: '#999',
  },
  summaryRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  rateBox: {
    backgroundColor: '#FFE4A3',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  rateBoxText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000',
  },
  metalImage: {
    width: 80,
    height: 60,
    marginTop: 8,
  },

  // History
  historySection: {
    marginBottom: 20,
  },
  historyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  historyItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  historyItemContent: {
    marginLeft: 12,
    flex: 1,
  },
  historyItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
    marginBottom: 2,
  },
  historyItemMeta: {
    fontSize: 12,
    color: '#999',
  },
  historyItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyItemAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#E0A844',
  },
  emptyHistory: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 24,
    alignItems: 'center',
  },
  emptyHistoryText: {
    fontSize: 14,
    color: '#999',
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dropdownModal: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    position: 'absolute',
    top: 220,
    left: 20,
    width: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  purityDropdownModal: {
    left: 212,
    width: 150,
  },
  dropdownModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    marginBottom: 8,
  },
  dropdownModalTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  dropdownOptionText: {
    flex: 1,
    fontSize: 15,
    color: '#000',
    fontWeight: '500',
  },
});

const pdStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 40,
    paddingTop: 12,
    maxHeight: '80%',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#DDD',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  loadingContainer: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  supplierTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    marginBottom: 12,
    marginTop: 4,
  },
  section: {
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  rowLabel: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  rowValue: {
    fontSize: 14,
    color: '#000',
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
  rowValueRight: {
    textAlign: 'right',
  },
  amountValue: {
    color: '#E0A844',
    fontWeight: '700',
  },
  dueLabel: {
    color: '#EF4444',
  },
  dueValue: {
    color: '#EF4444',
    fontWeight: '700',
  },
});
