import { Feather } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { BillingRepository } from '../middleware/repositories/BillingRepository';
import { DocumentRepository } from '../middleware/repositories/DocumentRepository';
import type { Branch as BranchType, Customer, SyncStatus } from '../middleware/types';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCurrency } from '../utils/currency';
import { DEFAULT_RATE_PER_GRAM, formatDate, safeParseFloat } from '../utils/paymentCalculations';
import AddCustomerBottomSheet from '../components/ui/AddCustomerBottomSheet';
import BackButton from '../components/ui/BackButton';
import AddItemBottomSheet from '../components/ui/AddItemBottomSheet';
import AddShopsBottomSheet, { ShopFormData } from '../components/ui/AddShopsBottomSheet';
import BranchesBottomSheet from '../components/ui/BranchesBottomSheet';
import CustomerSearchBottomSheet from '../components/ui/CustomerSearchBottomSheet';
import MerchantCard from '../components/ui/MerchantCard';
import PrimaryButton from '../components/ui/PrimaryButton';
import SummaryCard from '../components/ui/SummaryCard';
import { CustomerRepository } from '../middleware/repositories/CustomerRepository';
import { databaseService } from '../services/databaseService';
import { useBillForm, useCustomersAndBranches } from '../hooks';
import { useToast } from '../context/ToastContext';
import { humanizeError } from '../utils/errorHandler';
import BillSummaryScreen from './BillSummaryScreen';
import UnifiedPaymentScreen, { PaymentFormState } from './UnifiedPaymentScreen';

export type BillType = 'B2B' | 'B2C';

interface UnifiedCreateBillScreenProps {
  billType: BillType;
}

const getLabels = (billType: BillType) => ({
  headerTitle: billType === 'B2B' ? 'Create Bill B2B' : 'Create Bill B2C',
  selectLabel: billType === 'B2B' ? 'SELECT WHOLESALER' : 'SELECT CUSTOMER',
  searchPlaceholder: billType === 'B2B' ? 'Search wholesaler here' : 'Search customer here',
  addButtonLabel: billType === 'B2B' ? 'Add Wholesaler' : 'Add Customer',
  changeLabel: billType === 'B2B' ? 'Change Wholesaler' : 'Change Customer',
  entityName: billType === 'B2B' ? 'Wholesaler' : 'Customer',
  customerType: billType === 'B2B' ? 'wholesaler' : 'customer',
});

export default function UnifiedCreateBillScreen({ billType }: UnifiedCreateBillScreenProps) {
  // Ref for search input in CustomerSearchBottomSheet
  const customerSearchInputRef = React.useRef<any>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Handler to close customer modal and blur input
  const handleCloseCustomerModal = () => {
    setShowCustomerModal(false);
    customersAndBranches.setCustomerSearch('');
    setTimeout(() => {
      if (customerSearchInputRef.current && customerSearchInputRef.current.blur) {
        customerSearchInputRef.current.blur();
      }
    }, 100);
  };
  const labels = getLabels(billType);
  const { showToast } = useToast();
  
  // Use custom hooks
  const billForm = useBillForm();
  const customersAndBranches = useCustomersAndBranches();

  // Local states for modal visibility
  const [showBranchesModal, setShowBranchesModal] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [showPaymentScreen, setShowPaymentScreen] = useState(false);
  const [showSummaryScreen, setShowSummaryScreen] = useState(false);
  const [showAddShopModal, setShowAddShopModal] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<any>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [generatedInvoiceNumber, setGeneratedInvoiceNumber] = useState<string>('');
  const [paymentFormState, setPaymentFormState] = useState<PaymentFormState>({
    goldWeight: '',
    goldPurity: '22K',
    silverWeight: '',
    silverPurity: '92.5%',
    diamondWeight: '',
    goldRatePerGram: String(DEFAULT_RATE_PER_GRAM),
    silverRatePerGram: String(DEFAULT_RATE_PER_GRAM),
    diamondRatePerGram: String(DEFAULT_RATE_PER_GRAM),
    cashPayment: '',
    bankTransfer: '',
    goldPayment: '',
    silverPayment: '',
  });

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      Alert.alert(
        'Discard Bill?',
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

  // Generate invoice number preview when branch is selected
  useEffect(() => {
    const generateInvoicePreview = async () => {
      if (customersAndBranches.selectedBranch && databaseService.isInitialized()) {
        try {
          const invoiceNum = await BillingRepository.generateInvoiceNumber(customersAndBranches.selectedBranch.id);
          setGeneratedInvoiceNumber(invoiceNum);
        } catch (error) {
          console.error('Error generating invoice preview:', error);
        }
      }
    };
    generateInvoicePreview();
  }, [customersAndBranches.selectedBranch]);

  const updateSelectedItemId = (nextId: string | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedItemId(nextId);
  };

  // Date picker state
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Generate current invoice date
  const invoiceDate = formatDate(selectedDate);

  const handleDateChange = (event: any, date?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (date) {
      setSelectedDate(date);
    }
  };

  const handleDatePickerConfirm = () => {
    setShowDatePicker(false);
  };

  const handleAddShop = (shopData: ShopFormData) => {
    const newBranch: BranchType = {
      id: `branch-${Date.now()}`,
      name: shopData.shopName,
      address: shopData.address,
      gstin: shopData.gstin,
      ownerName: '',
      state: '',
      pinCode: '',
      branchStatus: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    };
    customersAndBranches.addBranch(newBranch);
  };

  const handleAddCustomer = async (customerData: any) => {
    try {
      const newCustomer = await CustomerRepository.create({
        name: customerData.name,
        phone: `+91 ${customerData.contactNo}`,
        type: labels.customerType as 'wholesaler' | 'customer',
        syncStatus: 'pending' as SyncStatus,
      });
      customersAndBranches.addCustomer(newCustomer);
      setShowAddCustomerModal(false);
    } catch (error: any) {
      const msg = (error?.message ?? '').toLowerCase();
      const isDuplicate = msg.includes('unique') || msg.includes('duplicate');
      if (isDuplicate && msg.includes('customer.name')) {
        showToast('A customer with this name already exists.', 'error');
      } else if (isDuplicate && msg.includes('customer.phone')) {
        showToast('A customer with this phone number already exists.', 'error');
      } else if (isDuplicate) {
        showToast('A customer with this name or phone already exists.', 'error');
      } else {
        showToast('Failed to add customer. Please try again.', 'error');
      }
    }
  };



  const handleEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer);
    setShowAddCustomerModal(true);
  };

  const handleUpdateCustomer = async (id: string, customerData: any) => {
    try {
      await CustomerRepository.update(id, {
        name: customerData.name,
        phone: `+91 ${customerData.contactNo}`,
        govId: customerData.gstin || undefined,
        aadhaar: customerData.aadhaarNo || undefined,
        address: customerData.address || undefined,
      });
      const updated = await CustomerRepository.getById(id);
      if (updated) customersAndBranches.updateCustomer(updated);
      setShowAddCustomerModal(false);
      setEditingCustomer(null);
      showToast(`${labels.entityName} updated successfully.`, 'success');
    } catch (error: any) {
      const msg = (error?.message ?? '').toLowerCase();
      if (msg.includes('unique') || msg.includes('duplicate')) {
        showToast('A customer with this name or phone already exists.', 'error');
      } else {
        showToast('Failed to update. Please try again.', 'error');
      }
    }
  };

  const handleAddItem = (itemData: any) => {
    billForm.addOrUpdateItem(itemData, billForm.editingItemId);
    setShowAddItemModal(false);
    updateSelectedItemId(null);
  };

  const handleSaveBill = async (attachedDocuments: any[] = []) => {
    // console.log('[UnifiedCreateBillScreen] handleSaveBill initiated');
    
    // Guards with toast notifications
    if (!databaseService.isInitialized()) {
      console.error('[UnifiedCreateBillScreen] Save failed: Database not initialized');
      showToast('Database is not initialized. Please restart the app.', 'error');
      return;
    }

    if (!customersAndBranches.selectedBranch) {
      console.error('[UnifiedCreateBillScreen] Save failed: No branch selected');
      showToast('Please select a branch before saving.', 'warning');
      return;
    }

    if (billForm.billItems.length === 0) {
      console.error('[UnifiedCreateBillScreen] Save failed: No items in bill');
      showToast('Please add at least one item to the bill.', 'warning');
      return;
    }

    try {
      // Always generate invoice number at save for accuracy
      let billNumber = generatedInvoiceNumber;
      if (customersAndBranches.selectedBranch && databaseService.isInitialized()) {
        billNumber = await BillingRepository.generateInvoiceNumber(customersAndBranches.selectedBranch.id);
      }
      // console.log('[UnifiedCreateBillScreen] Step 1: Creating bill record...', billNumber);
      
      // 1. Create the bill entry
      const billId = await BillingRepository.createBill({
        branchId: customersAndBranches.selectedBranch.id,
        customerId: customersAndBranches.selectedCustomer?.id || 'walk-in',
        itemTotal: billForm.itemsTotal,
        gst: billForm.gstApplicable ? billForm.gstAmount : 0,
        totalAmount: billForm.totalPayable,
        billType: billType.toLowerCase() as 'b2b' | 'b2c',
        billNumber: billNumber,
      });

      // console.log('[UnifiedCreateBillScreen] Step 2: Adding items (assets)...', billId);
      // 2. Add items (creates assets and links them)
      const items = billForm.billItems.map((item: any) => ({
        name: item.name,
        type: (item.type || 'gold') as any,
        weight: safeParseFloat(item.weight),
        purity: item.purity || '22K',
        making: safeParseFloat(item.makingCharges),
        discount: safeParseFloat(item.discount),
        costPerGram: safeParseFloat(item.costPerGram),
        value: safeParseFloat(item.price),
      }));
      await BillingRepository.addItems(billId, items);

      // 3. Link transaction if exists
      if (paymentDetails?.transaction?.transactionId) {
        // console.log('[UnifiedCreateBillScreen] Step 3: Linking transaction...', paymentDetails.transaction.transactionId);
        await BillingRepository.addBillTransaction(billId, paymentDetails.transaction.transactionId);
      }

      // 4. Mark bill as paid if a payment transaction was recorded and nothing is due
      if (paymentDetails?.transaction?.transactionId && !(paymentDetails?.duePayment > 0)) {
        await BillingRepository.updateStatus(billId, 'paid');
      }

      // 5. Handle documents
      if (attachedDocuments.length > 0) {
        // console.log('[UnifiedCreateBillScreen] Step 5: Uploading documents...', attachedDocuments.length);
        for (const doc of attachedDocuments) {
          if (doc.isNew) {
            await DocumentRepository.uploadBillDocument(billId, doc.uri, doc.name);
          }
        }
      }

      // console.log('[UnifiedCreateBillScreen] Bill saved successfully! ID:', billId);

      // Return billId so BillSummaryScreen knows it's done
      return billId;
    } catch (error) {
      console.error('[UnifiedCreateBillScreen] Failed to save bill:', error);
      const humanizedError = humanizeError(error);
      showToast(humanizedError, 'error');
      throw error; // Rethrow so BillSummaryScreen can catch and show error alert
    }
  };

  if (showSummaryScreen) {
    return (
      <BillSummaryScreen
        billType={billType}
        branch={customersAndBranches.selectedBranch}
        customer={customersAndBranches.selectedCustomer}
        billItems={billForm.billItems}
        itemsTotal={billForm.itemsTotal}
        gstAmount={billForm.gstAmount}
        totalPayable={billForm.totalPayable}
        paymentDetails={paymentDetails}
        invoiceNumber={generatedInvoiceNumber}
        onBack={() => setShowSummaryScreen(false)}
        onSave={handleSaveBill}
        onNavigateToDashboard={() => {
          setShowSummaryScreen(false);
          router.replace('/dashboard');
        }}
      />
    );
  }

  if (showPaymentScreen) {
    return (
      <UnifiedPaymentScreen
        billType={billType}
        totalPayable={billForm.totalPayable}
        initialValues={paymentFormState}
        onBack={(savedValues) => {
          setPaymentFormState(savedValues);
          setShowPaymentScreen(false);
        }}
        onContinue={(paymentData: any) => {
          // Save the form state from the payment screen component
          if (paymentData.formState) {
            setPaymentFormState(paymentData.formState);
          }

          // Build the complete paymentDetails from form state
          const formStateToUse = paymentData.formState || paymentFormState;
          const details = billType === 'B2B'
            ? {
                ...paymentData,
                goldWeight: safeParseFloat(formStateToUse.goldWeight),
                goldPurity: formStateToUse.goldPurity,
                silverWeight: safeParseFloat(formStateToUse.silverWeight),
                silverPurity: formStateToUse.silverPurity,
                diamondWeight: safeParseFloat(formStateToUse.diamondWeight),
                goldRatePerGram: formStateToUse.goldRatePerGram ?? '',
                silverRatePerGram: formStateToUse.silverRatePerGram ?? '',
                diamondRatePerGram: formStateToUse.diamondRatePerGram ?? '',
                cash: safeParseFloat(formStateToUse.cashPayment),
                bank: safeParseFloat(formStateToUse.bankTransfer),
              }
            : {
                ...paymentData,
                gold: safeParseFloat(formStateToUse.goldPayment),
                silver: safeParseFloat(formStateToUse.silverPayment),
                cash: safeParseFloat(formStateToUse.cashPayment),
                bank: safeParseFloat(formStateToUse.bankTransfer),
              };
          setPaymentDetails(details);
          // Invoice number already generated, just proceed to summary
          setShowSummaryScreen(true);
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton
          onPress={() => {
            Alert.alert(
              'Discard Bill?',
              'All items and details will be lost.',
              [
                { text: 'Keep Editing', style: 'cancel' },
                { text: 'Discard', style: 'destructive', onPress: () => router.back() },
              ]
            );
          }}
        />
        <Text style={styles.headerTitle}>{labels.headerTitle}</Text>
        
        {/* Edit/Delete Icons - Show when item is selected */}
        {selectedItemId && (
          <View style={styles.headerActionIcons}>
            <TouchableOpacity 
              style={styles.headerIconBtn}
              onPress={() => {
                billForm.editItem(selectedItemId);
                setShowAddItemModal(true);
              }}
            >
              <Feather name="edit-2" size={20} color="#333" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.headerIconBtn}
              onPress={() => {
                billForm.deleteItem(selectedItemId);
                updateSelectedItemId(null);
              }}
            >
              <Feather name="trash-2" size={20} color="#EF4444" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 180 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          onTouchStart={() => {
            if (selectedItemId) {
              updateSelectedItemId(null);
            }
          }}
        >
          {/* Merchant Card */}
          {customersAndBranches.selectedBranch && (
            <View style={selectedItemId ? styles.dimmedSection : undefined}>
              <MerchantCard
                name={customersAndBranches.selectedBranch.name}
                address={customersAndBranches.selectedBranch.address}
                gstin={customersAndBranches.selectedBranch.gstin}
                logoUri={customersAndBranches.selectedBranch.logoUri}
                onPress={() => setShowBranchesModal(true)}
              />
            </View>
          )}

          {/* Select Customer Section - Only show when no customer selected */}
          {!customersAndBranches.selectedCustomer && (
            <View style={[styles.section, selectedItemId ? styles.dimmedSection : undefined]}>
              <Text style={styles.sectionLabel}>{labels.selectLabel}</Text>

              {/* Search Bar */}
              <View style={styles.searchContainer}>
                <Feather
                  name="search"
                  size={20}
                  color="#999"
                  style={styles.searchIcon}
                />
                <TextInput
                  ref={customerSearchInputRef}
                  style={styles.searchInput}
                  placeholder={labels.searchPlaceholder}
                  placeholderTextColor="#999"
                  value={customersAndBranches.customerSearch}
                  onChangeText={(text) => {
                    customersAndBranches.setCustomerSearch(text);
                    if (!showCustomerModal) setShowCustomerModal(true);
                    // Always focus the input when typing
                    if (customerSearchInputRef.current && customerSearchInputRef.current.focus) {
                      customerSearchInputRef.current.focus();
                    }
                  }}
                  onFocus={() => setShowCustomerModal(true)}
                />
              </View>

              {/* Add Customer Button */}
              <TouchableOpacity 
                style={styles.outlineButton}
                onPress={() => setShowAddCustomerModal(true)}
              >
                <Feather
                  name="plus"
                  size={20}
                  color="#666"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.outlineButtonText}>{labels.addButtonLabel}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Invoice Header - Only show when customer is selected */}
          {customersAndBranches.selectedCustomer && (
            <>
              <View style={selectedItemId ? styles.dimmedSection : undefined}>
                <View style={styles.invoiceHeader}>
                  <Text style={styles.invoiceNumber}>Invoice number: {generatedInvoiceNumber || 'Generating...'}</Text>
                </View>

                <View style={styles.invoiceCustomerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.invoiceCustomerName}>
                      {customersAndBranches.selectedCustomer.name}
                    </Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.dateSelectorInline}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <Text style={styles.invoiceDate}>{invoiceDate}</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => customersAndBranches.resetSelection()}
                  style={styles.changeCustomerLink}
                >
                  <Text style={styles.changeCustomerLinkText}>{labels.changeLabel}</Text>
                </TouchableOpacity>

                <View style={styles.invoiceDivider} />
              </View>

              {/* Bill Items Section */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionLabel}>BILL ITEMS</Text>
                  <Text style={styles.itemCountText}>{billForm.itemsCount} Items</Text>
                </View>

                {billForm.billItems.map((item, index) => (
                  <View
                    key={item.id}
                    style={[
                      styles.billItemWrapper,
                      selectedItemId === item.id && styles.billItemWrapperSelected,
                      selectedItemId && selectedItemId !== item.id && styles.dimmedSection,
                    ]}
                  >
                    <TouchableOpacity
                      style={[
                        styles.billItemCard,
                        selectedItemId === item.id && styles.billItemCardSelected,
                      ]}
                      onLongPress={() => updateSelectedItemId(item.id)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.billItemTop}>
                        <View style={styles.billItemContent}>
                          <View style={styles.billItemNameRow}>
                            <Image
                              source={
                                item.type === 'silver'
                                  ? require('../../assets/silver-bars.png')
                                  : require('../../assets/gold-bars.png')
                              }
                              style={styles.metalIcon}
                            />
                            <Text style={styles.billItemName}>
                              {item.name} ({item.purity})
                            </Text>
                          </View>
                          <Text style={styles.billItemWeight}>
                            {item.weight}g
                          </Text>
                          <Text style={styles.billItemMaking}>
                            Making charges•{' '}
                            {item.makingType === 'percent' && item.makingPercent != null
                              ? `${item.makingPercent % 1 === 0 ? item.makingPercent : item.makingPercent.toFixed(1)}%`
                              : `₹${formatCurrency(item.makingCharges)}`}
                          </Text>
                        </View>
                        <Text style={styles.billItemPrice}>
                          ₹{formatCurrency(item.price)}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {selectedItemId === item.id && Platform.OS === 'ios' && (
                      <View style={styles.inlineActionMenu}>
                        <TouchableOpacity
                          style={styles.inlineActionItem}
                          onPress={() => {
                            billForm.editItem(item.id);
                            setShowAddItemModal(true);
                          }}
                        >
                          <Feather name="edit-2" size={16} color="#666" />
                          <Text style={styles.inlineActionText}>Edit</Text>
                        </TouchableOpacity>
                        <View style={styles.inlineActionDivider} />
                        <TouchableOpacity
                          style={styles.inlineActionItem}
                          onPress={() => {
                            billForm.deleteItem(item.id);
                            updateSelectedItemId(null);
                          }}
                        >
                          <Feather name="trash-2" size={16} color="#EF4444" />
                          <Text style={styles.inlineActionDeleteText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {index < billForm.billItems.length - 1 && <View style={styles.divider} />}
                  </View>
                ))}

                <View style={selectedItemId ? styles.dimmedSection : undefined}>
                  <TouchableOpacity 
                    style={styles.outlineButton}
                    onPress={() => setShowAddItemModal(true)}
                  >
                    <Feather
                      name="plus"
                      size={20}
                      color="#666"
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.outlineButtonText}>Add Item</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* GST Checkbox */}
              <View style={selectedItemId ? styles.dimmedSection : undefined}>
                <TouchableOpacity
                  style={styles.checkboxRow}
                  activeOpacity={0.8}
                  onPress={() => billForm.setGstApplicable(!billForm.gstApplicable)}
                >
                  {billForm.gstApplicable ? (
                    <Feather name="check-square" size={20} color="#000" />
                  ) : (
                    <Feather name="square" size={20} color="#999" />
                  )}
                  <Text style={styles.checkboxText}>
                    GST
                  </Text>
                </TouchableOpacity>

                {/* Summary Card */}
                <SummaryCard
                  itemsTotal={billForm.itemsTotal}
                  gstAmount={billForm.gstAmount}
                  totalPayable={billForm.totalPayable}
                />
              </View>
            </>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: (Platform.OS === 'ios' ? 24 : 12) + insets.bottom }]}>
        <PrimaryButton
          title="Continue to Payment"
          onPress={() => setShowPaymentScreen(true)}
          disabled={billForm.itemsCount === 0}
        />
      </View>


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

      {/* Add Shop Bottom Sheet */}
      <AddShopsBottomSheet
        visible={showAddShopModal}
        onClose={() => setShowAddShopModal(false)}
        onAddShop={handleAddShop}
      />

      {/* Customer Search Bottom Sheet */}
      <CustomerSearchBottomSheet
        visible={showCustomerModal}
        searchQuery={customersAndBranches.customerSearch}
        onSearchChange={customersAndBranches.setCustomerSearch}
        customers={customersAndBranches.allCustomers}
        filteredCustomers={customersAndBranches.filteredCustomers}
        onClose={handleCloseCustomerModal}
        onSelectCustomer={customersAndBranches.selectCustomer}
        onAddCustomer={() => {
          setEditingCustomer(null);
          setShowCustomerModal(false);
          setShowAddCustomerModal(true);
        }}
        onEditCustomer={handleEditCustomer}
        searchPlaceholder={labels.searchPlaceholder}
        addButtonLabel={labels.addButtonLabel}
        filterType={labels.customerType as 'wholesaler' | 'customer'}
        searchInputRef={customerSearchInputRef}
      />

      {/* Add / Edit Customer Bottom Sheet */}
      <AddCustomerBottomSheet
        visible={showAddCustomerModal}
        onClose={() => { setShowAddCustomerModal(false); setEditingCustomer(null); }}
        onSave={handleAddCustomer}
        onUpdate={handleUpdateCustomer}
        editingCustomer={editingCustomer}
        entityName={labels.entityName}
      />

      {/* Add Item Bottom Sheet */}
      <AddItemBottomSheet
        visible={showAddItemModal}
        onClose={() => {
          setShowAddItemModal(false);
          billForm.editItem('');
          updateSelectedItemId(null);
        }}
        onSave={handleAddItem}
        editingItem={
          billForm.editingItemId
            ? billForm.billItems.find(item => item.id === billForm.editingItemId)
            : undefined
        }
      />

      {/* Date Time Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={selectedDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
          onTouchCancel={() => setShowDatePicker(false)}
          maximumDate={new Date()}
        />
      )}
      {Platform.OS === 'ios' && showDatePicker && (
        <View style={styles.datePickerFooter}>
          <TouchableOpacity 
            style={styles.datePickerButton}
            onPress={() => setShowDatePicker(false)}
          >
            <Text style={styles.datePickerButtonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.datePickerButton, styles.datePickerConfirm]}
            onPress={handleDatePickerConfirm}
          >
            <Text style={styles.datePickerConfirmText}>Done</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
    position: 'relative',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
    position: 'relative',
    zIndex: 3,
  },
  backBtn: {
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
  },
  headerActionIcons: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  headerIconBtn: {
    padding: 8,
    borderRadius: 6,
  },

  scrollContent: {
    padding: 20,
    paddingTop: Platform.OS === 'android' ? 10 : 20,
  },

  // Invoice Header Styles
  invoiceHeader: {
    marginBottom: 16,
  },
  invoiceNumber: {
    fontSize: 13,
    color: '#999',
    fontWeight: '500',
  },
  invoiceCustomerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  invoiceCustomerName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
  },
  invoiceDate: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  dateSelectorInline: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  changeCustomerLink: {
    marginBottom: 12,
  },
  changeCustomerLinkText: {
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  invoiceDivider: {
    height: 1,
    backgroundColor: '#e5e5e5',
    marginBottom: 16,
  },

  // Meta Row
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  metaText: {
    fontSize: 14,
    color: '#666',
  },
  dateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },

  // Sections
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  itemCountText: {
    fontSize: 12,
    color: '#999',
  },

  // Search & Buttons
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
  
  // Selected Customer Card
  selectedCustomerCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  selectedCustomerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  selectedCustomerPhone: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  changeCustomerBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  changeCustomerText: {
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
  },

  // Bill Items
  billItemWrapper: {
    marginBottom: 12,
  },
  billItemWrapperSelected: {
    position: 'relative',
    zIndex: 2,
    elevation: 3,
  },
  billItemCard: {
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  billItemCardSelected: {
    backgroundColor: '#fafafa',
    borderRadius: 10,
    paddingHorizontal: 8,
  },
  billItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  billItemContent: {
    flex: 1,
  },
  billItemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  metalIcon: {
    width: 24,
    height: 24,
  },
  billItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  billItemWeight: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
    marginLeft: 32,
    marginBottom: 2,
  },
  billItemMaking: {
    fontSize: 12,
    color: '#D4A574',
    fontWeight: '500',
    marginLeft: 32,
  },
  billItemPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: '#D4A574',
  },
  inlineActionMenu: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    paddingVertical: 6,
    minWidth: 110,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  inlineActionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inlineActionText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  inlineActionDeleteText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '500',
  },
  inlineActionDivider: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginTop: 12,
  },

  dimmedSection: {
    opacity: 0.25,
  },

  // Checkbox
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 10,
  },
  checkboxText: {
    fontSize: 14,
    color: '#444',
  },

  // Footer
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f5f5f5',
  },

  // Date Picker Footer
  datePickerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#e5e5e5',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
  },
  datePickerButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  datePickerConfirm: {
    backgroundColor: '#D4A574',
  },
  datePickerButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  datePickerConfirmText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
});
