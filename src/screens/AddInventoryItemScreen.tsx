import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  BackHandler,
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
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import AddShopsBottomSheet, { ShopFormData } from '../components/ui/AddShopsBottomSheet';
import BranchesBottomSheet from '../components/ui/BranchesBottomSheet';
import CustomerSearchBottomSheet from '../components/ui/CustomerSearchBottomSheet';
import MerchantCard from '../components/ui/MerchantCard';
import PrimaryButton from '../components/ui/PrimaryButton';
import { useToast } from '../context/ToastContext';
import { useCustomersAndBranches } from '../hooks';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { CustomerRepository } from '../middleware/repositories/CustomerRepository';
import { InventoryRepository } from '../middleware/repositories/InventoryRepository';
import { databaseService } from '../services/databaseService';
import type { SyncStatus } from '../middleware/types';
import { getLiveRate, getPurityRatio } from '../services/rateService';
import { humanizeError } from '../utils/errorHandler';

const goldIcon = require('../../assets/gold-bars.png');
const silverIcon = require('../../assets/silver-bars.png');

type AssetCategory = 'gold' | 'silver';

const PURITY_OPTIONS: Record<string, string[]> = {
  gold: ['24K', '22K', '18K', '14K'],
  silver: ['99.9%', '92.5%', 'Custom'],
};


export default function AddInventoryItemScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const customersAndBranches = useCustomersAndBranches();
  const customerSearchInputRef = React.useRef<any>(null);

  // Form state
  const [category, setCategory] = useState<AssetCategory>('gold');
  const [weight, setWeight] = useState('');
  const [purity, setPurity] = useState('24K');
  const [costPerGram, setCostPerGram] = useState('');
  const [isCustomPurity, setIsCustomPurity] = useState(false);
  const [customPurityValue, setCustomPurityValue] = useState('');

  // Date defaults
  const [purchasedDate, setPurchasedDate] = useState(new Date());
  const [showPurchasedDatePicker, setShowPurchasedDatePicker] = useState(false);
  const [dueCash, setDueCash] = useState('');
  const [dueMetal, setDueMetal] = useState('');
  const getDefaultDueDate = () => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d;
  };
  const [dueReturnDate, setDueReturnDate] = useState(getDefaultDueDate());
  const [showDueReturnDatePicker, setShowDueReturnDatePicker] = useState(false);

  // Rate state
  const [liveBaseRate, setLiveBaseRate] = useState<number>(0);
  const [isLoadingRate, setIsLoadingRate] = useState(false);

  // Modal states
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showPurityModal, setShowPurityModal] = useState(false);
  const [showBranchesModal, setShowBranchesModal] = useState(false);
  const [showAddShopModal, setShowAddShopModal] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      Alert.alert(
        'Discard Changes?',
        'All entered details will be lost.',
        [
          { text: 'Keep Editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => router.back() },
        ]
      );
      return true;
    });
    return () => handler.remove();
  }, []);

  // Fetch live rate when category changes
  useEffect(() => {
    let cancelled = false;
    setIsLoadingRate(true);
    getLiveRate(category).then((rate) => {
      if (cancelled) return;
      setLiveBaseRate(rate);
      const currentPurity = isCustomPurity ? customPurityValue : purity;
      const ratio = getPurityRatio(category, currentPurity);
      setCostPerGram(String(Math.round(rate * ratio)));
      setIsLoadingRate(false);
    }).catch(() => {
      if (!cancelled) setIsLoadingRate(false);
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  // Update purity when category changes
  useEffect(() => {
    setIsCustomPurity(false);
    setCustomPurityValue('');
    if (category === 'gold') {
      setPurity('24K');
    } else if (category === 'silver') {
      setPurity('99.9%');
    }
  }, [category]);

  // Computed values
  const computedTotalValue = (parseFloat(weight) || 0) * (parseFloat(costPerGram) || 0);
  const formattedTotalValue = computedTotalValue > 0 ? computedTotalValue.toLocaleString('en-IN') : '0';
  const dueCashVal = parseFloat(dueCash || '0');
  const dueMetalVal = parseFloat(dueMetal || '0');

  const categories: { value: AssetCategory; label: string }[] = [
    { value: 'gold', label: 'Gold' },
    { value: 'silver', label: 'Silver' },
  ];

  const getCurrentPurityOptions = (): string[] => {
    return PURITY_OPTIONS[category] ?? [];
  };

  const handlePuritySelect = (p: string) => {
    if (p === 'Custom') {
      setIsCustomPurity(true);
      setCustomPurityValue('');
      setPurity('');
      setShowPurityModal(false);
      return;
    }
    setIsCustomPurity(false);
    setCustomPurityValue('');
    setPurity(p);
    const ratio = getPurityRatio(category, p);
    const adjusted = Math.round(liveBaseRate * ratio);
    setCostPerGram(String(adjusted));
    setShowPurityModal(false);
  };

  const handleCustomPurityChange = (text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    setCustomPurityValue(cleaned);
    setPurity(cleaned ? `${cleaned}%` : '');
    const ratio = getPurityRatio(category, cleaned);
    const adjusted = Math.round(liveBaseRate * ratio);
    setCostPerGram(String(adjusted));
  };

  const handleAddShop = async (shopData: ShopFormData) => {
    try {
      const newCustomer = await CustomerRepository.create({
        name: shopData.shopName,
        phone: shopData.phone ? `+91 ${shopData.phone}` : '',
        govId: shopData.gstin,
        aadhaar: shopData.aadhaar,
        address: shopData.address,
        type: 'wholesaler',
        syncStatus: 'pending' as SyncStatus,
      });
      customersAndBranches.addCustomer(newCustomer);
      setShowAddShopModal(false);
    } catch (error: any) {
      const msg = (error?.message ?? '').toLowerCase();
      const isDuplicate = msg.includes('unique') || msg.includes('duplicate');
      if (isDuplicate && msg.includes('customer.name')) {
        showToast('A wholesaler with this name already exists.', 'error');
      } else if (isDuplicate && msg.includes('customer.phone')) {
        showToast('A wholesaler with this phone number already exists.', 'error');
      } else if (isDuplicate) {
        showToast('A wholesaler with this name or phone already exists.', 'error');
      } else {
        showToast('Failed to add wholesaler. Please try again.', 'error');
      }
    }
  };

  const handleCloseCustomerModal = () => {
    setShowCustomerModal(false);
    customersAndBranches.setCustomerSearch('');
    setTimeout(() => {
      if (customerSearchInputRef.current?.blur) {
        customerSearchInputRef.current.blur();
      }
    }, 100);
  };

  const renderCategoryIcon = (type: string, size = 20) => {
    if (type === 'gold') {
      return <Image source={goldIcon} style={{ width: size, height: size }} resizeMode="contain" />;
    }
    return <Image source={silverIcon} style={{ width: size, height: size }} resizeMode="contain" />;
  };

  const formatDate = (date: Date) => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleDateChange = (
    event: any,
    selectedDate: Date | undefined,
    dateType: 'purchased' | 'dueReturn'
  ) => {
    if (Platform.OS === 'android') {
      if (dateType === 'purchased') {
        setShowPurchasedDatePicker(false);
      } else {
        setShowDueReturnDatePicker(false);
      }
    }
    if (selectedDate) {
      if (dateType === 'purchased') {
        setPurchasedDate(selectedDate);
      } else {
        setDueReturnDate(selectedDate);
      }
    }
  };

  const validateForm = (): boolean => {
    if (!category) {
      showToast('Please select a category', 'warning');
      return false;
    }
    if (!weight) {
      showToast('Please enter weight', 'warning');
      return false;
    }
    if (computedTotalValue <= 0) {
      showToast('Please enter weight and rate per gram', 'warning');
      return false;
    }
    if (!customersAndBranches.selectedBranch) {
      showToast('Please select a branch', 'warning');
      return false;
    }
    if (!customersAndBranches.selectedCustomer) {
      showToast('Please select a supplier (Purchased From)', 'warning');
      return false;
    }
    return true;
  };

  const handleAddItem = async () => {
    if (!validateForm()) return;
    if (!databaseService.isInitialized()) {
      showToast('Database not ready. Please restart the app.', 'error');
      return;
    }

    try {
      const finalPurity = isCustomPurity ? `${customPurityValue}%` : purity;
      const branch = customersAndBranches.selectedBranch!;
      const supplier = customersAndBranches.selectedCustomer!;

      await InventoryRepository.createInventoryPurchase({
        asset: {
          name: `${category.charAt(0).toUpperCase() + category.slice(1)} Item`,
          type: category as any,
          weight: parseFloat(weight),
          purity: finalPurity,
          value: computedTotalValue,
          costPerGram: costPerGram ? parseFloat(costPerGram) : undefined,
          making: 0,
          discount: 0,
        },
        dueCash: dueCashVal || null,
        dueMetal: dueMetalVal || null,
        customerId: supplier.id,
        branchId: branch.id,
      });

      showToast('Inventory item added successfully!', 'success');
      router.back();
    } catch (error) {
      const humanizedError = humanizeError(error);
      showToast(humanizedError, 'error');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton onPress={() => Alert.alert(
            'Discard Changes?',
            'All entered details will be lost.',
            [
              { text: 'Keep Editing', style: 'cancel' },
              { text: 'Discard', style: 'destructive', onPress: () => router.back() },
            ]
          )} />
        <Text style={styles.headerTitle}>Add Inventory Item</Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 100 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Branch Selection */}
          {customersAndBranches.selectedBranch ? (
            <MerchantCard
              name={customersAndBranches.selectedBranch.name}
              address={customersAndBranches.selectedBranch.address}
              gstin={customersAndBranches.selectedBranch.gstin}
              logoUri={customersAndBranches.selectedBranch.logoUri}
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

          {/* Category and Weight Row */}
          <View style={styles.row}>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>CATEGORY*</Text>
              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => setShowCategoryModal(true)}
              >
                {renderCategoryIcon(category, 20)}
                <Text style={styles.dropdownText}>
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </Text>
                <Feather name="chevron-down" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.halfWidth}>
              <Text style={styles.label}>WEIGHT*</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  value={weight}
                  onChangeText={setWeight}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#999"
                />
                <Text style={styles.unitSuffix}>g</Text>
              </View>
            </View>
          </View>

          {/* Purity and Total Value Row */}
          <View style={styles.row}>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>PURITY*</Text>
              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => setShowPurityModal(true)}
              >
                {renderCategoryIcon(category, 20)}
                <Text style={styles.dropdownText}>
                  {isCustomPurity ? (customPurityValue ? `${customPurityValue}%` : 'Custom') : purity}
                </Text>
                <Feather name="chevron-down" size={20} color="#666" />
              </TouchableOpacity>
              {isCustomPurity && (
                <View style={styles.customPurityContainer}>
                  <TextInput
                    style={styles.customPurityInput}
                    placeholder="e.g. 91.6"
                    placeholderTextColor="#999"
                    value={customPurityValue}
                    onChangeText={handleCustomPurityChange}
                    keyboardType="decimal-pad"
                    autoFocus
                  />
                  <Text style={styles.customPuritySuffix}>%</Text>
                </View>
              )}
            </View>

            <View style={styles.halfWidth}>
              <Text style={styles.label}>TOTAL VALUE*</Text>
              <View style={[styles.inputContainer, styles.totalValueContainer]}>
                <Text style={styles.currencySymbol}>₹</Text>
                <Text style={[styles.totalValueText, { color: computedTotalValue > 0 ? '#000' : '#999' }]}>
                  {computedTotalValue > 0 ? formattedTotalValue : '0'}
                </Text>
              </View>
            </View>
          </View>

          {/* Rate Per Gram (full width) */}
          <View style={styles.totalValueRow}>
            <Text style={styles.label}>RATE PER GRAM*</Text>
            <View style={styles.inputContainer}>
              {isLoadingRate ? (
                <ActivityIndicator size="small" color="#999" />
              ) : (
                <>
                  <Text style={styles.currencySymbol}>₹</Text>
                  <TextInput
                    style={styles.input}
                    value={costPerGram}
                    onChangeText={setCostPerGram}
                    placeholder="0"
                    keyboardType="numeric"
                    placeholderTextColor="#999"
                  />
                </>
              )}
            </View>
          </View>

          {/* Dates Row */}
          <View style={styles.row}>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>PURCHASED DATE</Text>
              <TouchableOpacity
                style={styles.dateInputContainer}
                onPress={() => setShowPurchasedDatePicker(true)}
              >
                <Text style={styles.dateText}>{formatDate(purchasedDate)}</Text>
                <Feather name="calendar" size={16} color="#999" />
              </TouchableOpacity>
            </View>

            <View style={styles.halfWidth}>
              <Text style={styles.label}>DUE RETURN DATE</Text>
              <TouchableOpacity
                style={styles.dateInputContainer}
                onPress={() => setShowDueReturnDatePicker(true)}
              >
                <Text style={styles.dateText}>{formatDate(dueReturnDate)}</Text>
                <Feather name="calendar" size={16} color="#999" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Due Cash and Due Metal Row */}
          <View style={styles.row}>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>DUE CASH</Text>
              <View style={styles.inputContainer}>
                <Text style={styles.currencySymbol}>₹</Text>
                <TextInput
                  style={styles.input}
                  value={dueCash}
                  onChangeText={setDueCash}
                  placeholder="0"
                  keyboardType="numeric"
                  placeholderTextColor="#999"
                />
              </View>
            </View>

            <View style={styles.halfWidth}>
              <Text style={styles.label}>DUE METAL</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  value={dueMetal}
                  onChangeText={setDueMetal}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#999"
                />
                <Text style={styles.unitSuffix}>g</Text>
              </View>
            </View>
          </View>

          {/* Purchased From Section (Customer Pattern) */}
          <View style={styles.sectionDivider} />
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>PURCHASED FROM*</Text>

            {customersAndBranches.selectedCustomer ? (
              <>
                <View style={styles.selectedSupplierCard}>
                  <View style={styles.supplierInfo}>
                    <Text style={styles.supplierName}>{customersAndBranches.selectedCustomer.name}</Text>
                    {customersAndBranches.selectedCustomer.phone && (
                      <Text style={styles.supplierPhone}>{customersAndBranches.selectedCustomer.phone}</Text>
                    )}
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => customersAndBranches.resetSelection()}
                  style={styles.changeLink}
                >
                  <Text style={styles.changeLinkText}>Change Supplier</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.searchContainer}>
                <Feather name="search" size={20} color="#999" style={styles.searchIcon} />
                <TextInput
                  ref={customerSearchInputRef}
                  style={styles.searchInput}
                  placeholder="Search supplier here"
                  placeholderTextColor="#999"
                  value={customersAndBranches.customerSearch}
                  onChangeText={(text) => {
                    customersAndBranches.setCustomerSearch(text);
                    if (!showCustomerModal) setShowCustomerModal(true);
                  }}
                  onFocus={() => setShowCustomerModal(true)}
                />
              </View>
            )}
          </View>

          {/* Add Shop Button */}
          <TouchableOpacity
            style={styles.outlineButton}
            onPress={() => setShowAddShopModal(true)}
          >
            <Feather name="plus" size={20} color="#666" style={{ marginRight: 8 }} />
            <Text style={styles.outlineButtonText}>+ Add Shop</Text>
          </TouchableOpacity>

          {/* Summary Card */}
          {computedTotalValue > 0 && (
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Summary</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Value</Text>
                <Text style={styles.summaryTotalValue}>₹{formattedTotalValue}</Text>
              </View>
              {dueCashVal > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Due Cash</Text>
                  <Text style={styles.summaryValue}>₹{dueCashVal.toLocaleString('en-IN')}</Text>
                </View>
              )}
              {dueMetalVal > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Due Metal</Text>
                  <Text style={styles.summaryValue}>{dueMetalVal.toFixed(2)}g</Text>
                </View>
              )}
            </View>
          )}

          {/* Attach Documents */}
          <TouchableOpacity style={[styles.attachButton, { marginTop: 12 }]}>
            <Feather name="camera" size={16} color="#666" />
            <Text style={styles.attachButtonText}>Attach Supported Documents (Optional)</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Bottom Buttons */}
        <View style={[styles.bottomButtons, { paddingBottom: 16 + insets.bottom }]}>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              title="Add"
              onPress={handleAddItem}
            />
          </View>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => Alert.alert(
              'Discard Changes?',
              'All entered details will be lost.',
              [
                { text: 'Keep Editing', style: 'cancel' },
                { text: 'Discard', style: 'destructive', onPress: () => router.back() },
              ]
            )}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Category Modal */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowCategoryModal(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Category</Text>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.value}
                style={styles.modalOption}
                onPress={() => {
                  setCategory(cat.value);
                  setShowCategoryModal(false);
                }}
              >
                {renderCategoryIcon(cat.value, 22)}
                <Text style={styles.modalOptionText}>{cat.label}</Text>
                {category === cat.value && (
                  <Feather name="check" size={20} color="#E0A844" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Purity Modal */}
      <Modal
        visible={showPurityModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPurityModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowPurityModal(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Purity</Text>
            {getCurrentPurityOptions().map((p) => (
              <TouchableOpacity
                key={p}
                style={styles.modalOption}
                onPress={() => handlePuritySelect(p)}
              >
                <Text style={styles.modalOptionText}>{p}</Text>
                {!isCustomPurity && purity === p && (
                  <Feather name="check" size={20} color="#E0A844" />
                )}
                {isCustomPurity && p === 'Custom' && (
                  <Feather name="check" size={20} color="#E0A844" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Branches Bottom Sheet */}
      <BranchesBottomSheet
        visible={showBranchesModal}
        branches={customersAndBranches.branches}
        onClose={() => setShowBranchesModal(false)}
        onSelectBranch={customersAndBranches.selectBranch}
        onAddShop={() => {
          setShowBranchesModal(false);
          setShowAddShopModal(true);
        }}
      />

      {/* Date Pickers */}
      {showPurchasedDatePicker && (
        <DateTimePicker
          value={purchasedDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, date) => handleDateChange(event, date, 'purchased')}
        />
      )}
      {showDueReturnDatePicker && (
        <DateTimePicker
          value={dueReturnDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, date) => handleDateChange(event, date, 'dueReturn')}
        />
      )}

      {/* Add Shop Bottom Sheet */}
      <AddShopsBottomSheet
        visible={showAddShopModal}
        onClose={() => setShowAddShopModal(false)}
        onAddShop={handleAddShop}
      />

      {/* Customer Search Bottom Sheet (for supplier selection) */}
      <CustomerSearchBottomSheet
        visible={showCustomerModal}
        searchQuery={customersAndBranches.customerSearch}
        onSearchChange={customersAndBranches.setCustomerSearch}
        customers={customersAndBranches.allCustomers}
        filteredCustomers={customersAndBranches.filteredCustomers}
        onClose={handleCloseCustomerModal}
        onSelectCustomer={customersAndBranches.selectCustomer}
        onAddCustomer={() => {
          setShowCustomerModal(false);
          setShowAddShopModal(true);
        }}
        filterType="wholesaler"
        searchPlaceholder="Search supplier here"
        addButtonLabel="Add Shop"
        searchInputRef={customerSearchInputRef}
      />

    </SafeAreaView>
  );
}

const FIELD_HEIGHT = 48;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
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
    flex: 1,
    textAlign: 'left',
    marginLeft: 12,
  },
  scrollContent: {
    padding: 20,
  },

  // Branch select
  selectBranchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 16,
    marginBottom: 20,
    gap: 8,
  },
  selectBranchText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#666',
    flex: 1,
  },

  // Form layout
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  halfWidth: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: FIELD_HEIGHT,
    gap: 8,
  },
  dropdownText: {
    flex: 1,
    fontSize: 15,
    color: '#000',
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: FIELD_HEIGHT,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#000',
  },
  currencySymbol: {
    fontSize: 15,
    color: '#666',
    marginRight: 4,
  },
  unitSuffix: {
    fontSize: 15,
    fontWeight: '500',
    color: '#666',
    marginLeft: 4,
  },

  // Total value
  totalValueRow: {
    marginBottom: 20,
  },
  totalValueContainer: {
    backgroundColor: '#F0F0F0',
  },
  totalValueText: {
    flex: 1,
    fontSize: 15,
  },

  // Custom purity
  customPurityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: FIELD_HEIGHT,
    marginTop: 8,
  },
  customPurityInput: {
    flex: 1,
    fontSize: 15,
    color: '#000',
  },
  customPuritySuffix: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginLeft: 4,
  },

  // Section dividers
  sectionDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  section: {
    marginBottom: 20,
  },

  // Date
  dateText: {
    fontSize: 15,
    color: '#333',
  },
  dateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: FIELD_HEIGHT,
  },

  // Purchased From (customer pattern)
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
  outlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#999',
    borderRadius: 12,
    height: 50,
  },
  outlineButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  selectedSupplierCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 8,
  },
  supplierInfo: {
    flex: 1,
  },
  supplierName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  supplierPhone: {
    fontSize: 14,
    color: '#666',
  },
  changeLink: {
    marginBottom: 12,
  },
  changeLinkText: {
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
    textDecorationLine: 'underline',
  },

  // Attach
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 8,
    height: FIELD_HEIGHT,
    gap: 8,
    marginBottom: 20,
  },
  attachButtonText: {
    fontSize: 14,
    color: '#666',
  },

  // Summary Card
  summaryCard: {
    backgroundColor: '#FAFAFA',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
  },
  summaryValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 12,
  },
  summaryTotalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  summaryTotalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#E0A844',
  },

  // Bottom buttons
  bottomButtons: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 8,
    paddingVertical: 16,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    width: '80%',
    maxHeight: '70%',
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    gap: 12,
  },
  modalOptionText: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
});
