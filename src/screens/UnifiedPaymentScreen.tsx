import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useEffect, useMemo, useState } from 'react';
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
  View,
} from 'react-native';
import { InventoryRepository } from '../middleware/repositories/InventoryRepository';
import { TransactionRepository } from '../middleware/repositories/TransactionRepository';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import PrimaryButton from '../components/ui/PrimaryButton';
import { useToast } from '../context/ToastContext';
import { humanizeError } from '../utils/errorHandler';
import { BillType } from './UnifiedCreateBillScreen';
import { getLiveRate } from '../services/rateService';
import {
  DEFAULT_RATE_PER_GRAM,
  getDefaultDueDate,
  getMinDueDate,
  formatDate,
  isValidDueDate,
  calculateTotalMetalWeight,
  calculateTotalCashReceived,
  calculateTotalReceived,
  calculateDueAmount,
  calculatePendingAmount,
  formatCurrency,
  formatWeight,
  buildPaymentAssets,
} from '../utils/paymentCalculations';

export interface PaymentFormState {
  goldWeight: string;
  goldPurity: string;
  silverWeight: string;
  silverPurity: string;
  diamondWeight: string;
  goldRatePerGram?: string;
  silverRatePerGram?: string;
  diamondRatePerGram?: string;
  cashPayment: string;
  bankTransfer: string;
  goldPayment: string;
  silverPayment: string;
}

interface UnifiedPaymentScreenProps {
  billType: BillType;
  totalPayable: number;
  initialValues?: Partial<PaymentFormState>;
  onBack: (savedFormValues: PaymentFormState) => void;
  onContinue: (paymentData: any) => void;
}

export default function UnifiedPaymentScreen({
  billType,
  totalPayable,
  initialValues,
  onBack,
  onContinue,
}: UnifiedPaymentScreenProps) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const minDueDate = useMemo(() => getMinDueDate(), []);

  // Common payment fields
  const [cashPayment, setCashPayment] = useState(initialValues?.cashPayment ?? '');
  const [bankTransfer, setBankTransfer] = useState(initialValues?.bankTransfer ?? '');

  // B2C fields (optional for B2B)
  const [goldPayment, setGoldPayment] = useState(initialValues?.goldPayment ?? '');
  const [silverPayment, setSilverPayment] = useState(initialValues?.silverPayment ?? '');

  // B2B metal fields
  const [goldWeight, setGoldWeight] = useState(initialValues?.goldWeight ?? '');
  const [goldPurity, setGoldPurity] = useState(initialValues?.goldPurity ?? '22K');
  const [silverWeight, setSilverWeight] = useState(initialValues?.silverWeight ?? '');
  const [silverPurity, setSilverPurity] = useState(initialValues?.silverPurity ?? '92.5%');
  const [diamondWeight, setDiamondWeight] = useState(initialValues?.diamondWeight ?? '');
  const defaultPricePerGram = String(DEFAULT_RATE_PER_GRAM);
  const [goldRatePerGram, setGoldRatePerGram] = useState(initialValues?.goldRatePerGram || defaultPricePerGram);
  const [silverRatePerGram, setSilverRatePerGram] = useState(initialValues?.silverRatePerGram || defaultPricePerGram);
  const [diamondRatePerGram, setDiamondRatePerGram] = useState(initialValues?.diamondRatePerGram || defaultPricePerGram);

  // Seed gold/silver rates from live DB on first open (only when not pre-populated)
  useEffect(() => {
    if (!initialValues?.goldRatePerGram) {
      getLiveRate('gold').then((rate) => setGoldRatePerGram(String(rate)));
    }
    if (!initialValues?.silverRatePerGram) {
      getLiveRate('silver').then((rate) => setSilverRatePerGram(String(rate)));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Purity dropdown states
  const [showGoldPurityDropdown, setShowGoldPurityDropdown] = useState(false);
  const [showSilverPurityDropdown, setShowSilverPurityDropdown] = useState(false);

  // Purity options
  const goldPurityOptions = ['24K', '22K', '20K', '18K', '14K', '10K'];
  const silverPurityOptions = ['99.9%', '92.5%', '90%', '80%', '50%'];

  // Common fields
  const [dueReturnDate, setDueReturnDate] = useState<Date>(getDefaultDueDate());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const handleDateChange = (_event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate && isValidDueDate(selectedDate)) {
      setDueReturnDate(selectedDate);
    }
  };

  // Calculate totals for B2B
  const totalMetalWeight = useMemo(
    () => calculateTotalMetalWeight(goldWeight, silverWeight, diamondWeight),
    [goldWeight, silverWeight, diamondWeight]
  );

  // Calculate cash received
  const totalCashReceived = useMemo(
    () => calculateTotalCashReceived(cashPayment, bankTransfer),
    [cashPayment, bankTransfer]
  );

  // Calculate total received (for B2C)
  const totalReceived = useMemo(
    () => calculateTotalReceived(cashPayment, bankTransfer, goldPayment, silverPayment),
    [cashPayment, bankTransfer, goldPayment, silverPayment]
  );

  // Due amount
  const dueAmount = useMemo(
    () => calculateDueAmount(totalPayable, totalCashReceived),
    [totalPayable, totalCashReceived]
  );

  // Convert pending amount to metal weight (grams)
  const pendingMetalWeight = useMemo(() => {
    return dueAmount / DEFAULT_RATE_PER_GRAM;
  }, [dueAmount]);

  const pendingAmount = useMemo(
    () => calculatePendingAmount(totalPayable, totalReceived),
    [totalPayable, totalReceived]
  );

  const isB2B = billType === 'B2B';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton onPress={() => onBack({
            goldWeight, goldPurity, silverWeight, silverPurity, diamondWeight,
            goldRatePerGram, silverRatePerGram, diamondRatePerGram,
            cashPayment, bankTransfer, goldPayment, silverPayment,
          })} />
        <Text style={styles.headerTitle}>Payment</Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          {/* B2B: Metal Payments Section */}
          {isB2B && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>METAL PAYMENTS</Text>

              {/* Gold Payment */}
              <View style={styles.metalPaymentCard}>
                <View style={styles.metalHeader}>
                  <View style={styles.metalIconBox}>
                    <Image
                      source={require('../../assets/gold-bars.png')}
                      style={styles.metalAssetIcon}
                      resizeMode="contain"
                    />
                  </View>
                  <Text style={styles.metalName}>Gold Payment</Text>
                </View>
                <View style={styles.metalInputRow}>
                  <View style={styles.metalInputGroup}>
                    <Text style={styles.metalLabel}>Weight (g)</Text>
                    <TextInput
                      style={styles.metalInput}
                      placeholder="Enter weight"
                      placeholderTextColor="#999"
                      keyboardType="decimal-pad"
                      value={goldWeight}
                      onChangeText={setGoldWeight}
                    />
                  </View>
                  <View style={styles.metalInputGroup}>
                    <Text style={styles.metalLabel}>Purity</Text>
                    <TouchableOpacity 
                      style={styles.puritySelector}
                      onPress={() => setShowGoldPurityDropdown(true)}
                    >
                      <Text style={styles.purityValue}>{goldPurity}</Text>
                      <Feather name="chevron-down" size={16} color="#666" />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.metalInputRow}>
                  <View style={[styles.metalInputGroup, { flex: 1 }]}>
                    <Text style={styles.metalLabel}>Price/gm (₹)</Text>
                    <TextInput
                      style={styles.metalInput}
                      placeholder="Enter rate"
                      placeholderTextColor="#999"
                      keyboardType="decimal-pad"
                      value={goldRatePerGram}
                      onChangeText={setGoldRatePerGram}
                    />
                  </View>
                </View>
              </View>

              {/* Silver Payment */}
              <View style={styles.metalPaymentCard}>
                <View style={styles.metalHeader}>
                  <View style={styles.metalIconBox}>
                    <Image
                      source={require('../../assets/silver-bars.png')}
                      style={styles.metalAssetIcon}
                      resizeMode="contain"
                    />
                  </View>
                  <Text style={styles.metalName}>Silver Payment</Text>
                </View>
                <View style={styles.metalInputRow}>
                  <View style={styles.metalInputGroup}>
                    <Text style={styles.metalLabel}>Weight (g)</Text>
                    <TextInput
                      style={styles.metalInput}
                      placeholder="Enter weight"
                      placeholderTextColor="#999"
                      keyboardType="decimal-pad"
                      value={silverWeight}
                      onChangeText={setSilverWeight}
                    />
                  </View>
                  <View style={styles.metalInputGroup}>
                    <Text style={styles.metalLabel}>Purity</Text>
                    <TouchableOpacity 
                      style={styles.puritySelector}
                      onPress={() => setShowSilverPurityDropdown(true)}
                    >
                      <Text style={styles.purityValue}>{silverPurity}</Text>
                      <Feather name="chevron-down" size={16} color="#666" />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.metalInputRow}>
                  <View style={[styles.metalInputGroup, { flex: 1 }]}>
                    <Text style={styles.metalLabel}>Price/gm (₹)</Text>
                    <TextInput
                      style={styles.metalInput}
                      placeholder="Enter rate"
                      placeholderTextColor="#999"
                      keyboardType="decimal-pad"
                      value={silverRatePerGram}
                      onChangeText={setSilverRatePerGram}
                    />
                  </View>
                </View>
              </View>

              {/* Diamond Payment */}
              <View style={styles.metalPaymentCard}>
                <View style={styles.metalHeader}>
                  <View style={styles.metalIconBox}>
                    <Text style={styles.metalIcon}>💎</Text>
                  </View>
                  <Text style={styles.metalName}>Diamond Payment</Text>
                </View>
                <View style={styles.metalInputRow}>
                  <View style={[styles.metalInputGroup, { flex: 1 }]}>
                    <Text style={styles.metalLabel}>Weight (g)</Text>
                    <TextInput
                      style={styles.metalInput}
                      placeholder="Enter weight"
                      placeholderTextColor="#999"
                      keyboardType="decimal-pad"
                      value={diamondWeight}
                      onChangeText={setDiamondWeight}
                    />
                  </View>
                </View>
                <View style={styles.metalInputRow}>
                  <View style={[styles.metalInputGroup, { flex: 1 }]}>
                    <Text style={styles.metalLabel}>Price/gm (₹)</Text>
                    <TextInput
                      style={styles.metalInput}
                      placeholder="Enter rate"
                      placeholderTextColor="#999"
                      keyboardType="decimal-pad"
                      value={diamondRatePerGram}
                      onChangeText={setDiamondRatePerGram}
                    />
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* B2C: Payment Grid */}
          {!isB2B && (
            <View style={styles.paymentGrid}>
              <View style={styles.paymentRow}>
                {/* Cash Payment */}
                <View style={[styles.b2cCard, styles.paymentItemHalf]}>
                  <View style={styles.b2cLabelRow}>
                    <View style={[styles.b2cIconBox, styles.cashIconBox]}>
                      <Feather name="dollar-sign" size={14} color="#16A34A" />
                    </View>
                    <Text style={styles.b2cLabel}>Cash Payment</Text>
                  </View>
                  <TextInput
                    style={styles.b2cInput}
                    placeholder="₹0"
                    placeholderTextColor="#B6B6B6"
                    keyboardType="decimal-pad"
                    value={cashPayment}
                    onChangeText={setCashPayment}
                  />
                </View>

                {/* Bank Transfer */}
                <View style={[styles.b2cCard, styles.paymentItemHalf]}>
                  <View style={styles.b2cLabelRow}>
                    <View style={[styles.b2cIconBox, styles.bankIconBox]}>
                      <Feather name="credit-card" size={14} color="#6366F1" />
                    </View>
                    <Text style={styles.b2cLabel}>Bank Transfer</Text>
                  </View>
                  <TextInput
                    style={styles.b2cInput}
                    placeholder="₹0"
                    placeholderTextColor="#B6B6B6"
                    keyboardType="decimal-pad"
                    value={bankTransfer}
                    onChangeText={setBankTransfer}
                  />
                </View>
              </View>

              <View style={styles.paymentRow}>
                {/* Gold Payment */}
                <View style={[styles.b2cCard, styles.paymentItemHalf]}>
                  <View style={styles.b2cLabelRow}>
                    <View style={[styles.b2cIconBox, styles.goldIconBox]}>
                      <Image
                        source={require('../../assets/gold-bars.png')}
                        style={styles.b2cAssetIcon}
                        resizeMode="contain"
                      />
                    </View>
                    <Text style={styles.b2cLabel}>Gold Payment</Text>
                  </View>
                  <TextInput
                    style={styles.b2cInput}
                    placeholder="₹0"
                    placeholderTextColor="#B6B6B6"
                    keyboardType="decimal-pad"
                    value={goldPayment}
                    onChangeText={setGoldPayment}
                  />
                </View>

                {/* Silver Payment */}
                <View style={[styles.b2cCard, styles.paymentItemHalf]}>
                  <View style={styles.b2cLabelRow}>
                    <View style={[styles.b2cIconBox, styles.silverIconBox]}>
                      <Image
                        source={require('../../assets/silver-bars.png')}
                        style={styles.b2cAssetIcon}
                        resizeMode="contain"
                      />
                    </View>
                    <Text style={styles.b2cLabel}>Silver Payment</Text>
                  </View>
                  <TextInput
                    style={styles.b2cInput}
                    placeholder="₹0"
                    placeholderTextColor="#B6B6B6"
                    keyboardType="decimal-pad"
                    value={silverPayment}
                    onChangeText={setSilverPayment}
                  />
                </View>
              </View>

              <View style={styles.paymentRow}>
                {/* Due Payment */}
                <View style={[styles.b2cCard, styles.paymentItemHalf]}>
                  <View style={styles.b2cLabelRow}>
                    <View style={[styles.b2cIconBox, styles.dueIconBox]}>
                      <Feather name="lock" size={14} color="#6B7280" />
                    </View>
                    <Text style={styles.b2cLabel}>Due Payment</Text>
                  </View>
                  <View style={[styles.b2cInput, styles.b2cReadOnly]}>
                    <Text style={styles.b2cReadOnlyText}>
                      ₹{formatCurrency(pendingAmount)}
                    </Text>
                  </View>
                </View>

                {/* Due Return Date */}
                <View style={[styles.b2cCard, styles.paymentItemHalf]}>
                  <View style={styles.b2cLabelRow}>
                    <View style={[styles.b2cIconBox, styles.dateIconBox]}>
                      <Feather name="calendar" size={14} color="#6B7280" />
                    </View>
                    <Text style={styles.b2cLabel}>Due Return Date</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.b2cDateButton}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <Text style={styles.b2cDateText}>{formatDate(dueReturnDate)}</Text>
                    <Feather name="calendar" size={16} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
              </View>

              {showDatePicker && (
                <DateTimePicker
                  value={dueReturnDate}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  minimumDate={minDueDate}
                  onChange={handleDateChange}
                />
              )}
            </View>
          )}

          {/* B2B: Cash Payments Section */}
          {isB2B && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>CASH PAYMENTS</Text>

              <View style={styles.paymentRow}>
                {/* Cash Payment */}
                <View style={[styles.paymentItem, styles.paymentItemHalf]}>
                  <View style={styles.paymentLabel}>
                    <View style={[styles.paymentIconBox, { backgroundColor: '#E8F5E9' }]}>
                      <Feather name="check" size={16} color="#4CAF50" />
                    </View>
                    <Text style={styles.paymentName}>Cash Payment</Text>
                  </View>
                  <TextInput
                    style={styles.paymentInput}
                    placeholder="₹0"
                    placeholderTextColor="#999"
                    keyboardType="decimal-pad"
                    value={cashPayment}
                    onChangeText={setCashPayment}
                  />
                </View>

                {/* Bank Transfer */}
                <View style={[styles.paymentItem, styles.paymentItemHalf]}>
                  <View style={styles.paymentLabel}>
                    <View style={[styles.paymentIconBox, { backgroundColor: '#F3E5F5' }]}>
                      <Feather name="arrow-right" size={16} color="#9C27B0" />
                    </View>
                    <Text style={styles.paymentName}>Bank Transfer</Text>
                  </View>
                  <TextInput
                    style={styles.paymentInput}
                    placeholder="₹0"
                    placeholderTextColor="#999"
                    keyboardType="decimal-pad"
                    value={bankTransfer}
                    onChangeText={setBankTransfer}
                  />
                </View>
              </View>

              <View style={styles.paymentRow}>
                {/* Due Payment — auto-calculated, read-only */}
                <View style={[styles.paymentItem, styles.paymentItemHalf]}>
                  <View style={styles.paymentLabel}>
                    <View style={[styles.paymentIconBox, { backgroundColor: '#EEEEEE' }]}>
                      <Feather name="lock" size={16} color="#666" />
                    </View>
                    <Text style={styles.paymentName}>Due Payment</Text>
                  </View>
                  <Text style={styles.dueAmountText}>
                    ₹{formatCurrency(dueAmount)}
                  </Text>
                </View>

                {/* Due Return Date — DateTimePicker */}
                <View style={[styles.paymentItem, styles.paymentItemHalf]}>
                  <View style={styles.paymentLabel}>
                    <View style={[styles.paymentIconBox, { backgroundColor: '#F5F5F5' }]}>
                      <Feather name="calendar" size={16} color="#666" />
                    </View>
                    <Text style={styles.paymentName}>Due Return Date</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.datePickerButton}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <Text style={styles.datePickerText}>{formatDate(dueReturnDate)}</Text>
                    <Feather name="chevron-down" size={14} color="#666" />
                  </TouchableOpacity>
                </View>
              </View>

              {showDatePicker && (
                <DateTimePicker
                  value={dueReturnDate}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  minimumDate={minDueDate}
                  onChange={handleDateChange}
                />
              )}
            </View>
          )}

          {/* Summary Section */}
          <View style={styles.summarySection}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Bill Total</Text>
              <Text style={styles.summaryValue}>
                ₹{totalPayable.toLocaleString('en-IN')}
              </Text>
            </View>

            {isB2B ? (
              <>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Metal Weight</Text>
                  <Text style={styles.summaryValue}>
                    {formatWeight(totalMetalWeight)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Cash Received</Text>
                  <Text style={styles.summaryValue}>
                    ₹{formatCurrency(totalCashReceived)}
                  </Text>
                </View>
                <View style={[styles.summaryRow, styles.pendingRow]}>
                  <Text style={[styles.summaryLabel, styles.pendingLabel]}>
                    Due Metal
                  </Text>
                  <Text style={[styles.summaryValue, styles.pendingValue]}>
                    {formatWeight(pendingMetalWeight)}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Received</Text>
                  <Text style={styles.summaryValue}>
                    ₹{formatCurrency(totalReceived)}
                  </Text>
                </View>
                <View style={[styles.summaryRow, styles.pendingRow]}>
                  <Text style={[styles.summaryLabel, styles.pendingLabel]}>
                    Pending Amount
                  </Text>
                  <Text style={[styles.summaryValue, styles.pendingValue]}>
                    ₹{formatCurrency(pendingAmount)}
                  </Text>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <PrimaryButton
          title="Continue to Summary"
          onPress={async () => {
            try {
              const formState = {
                goldWeight,
                silverWeight,
                diamondWeight,
                goldPurity,
                silverPurity,
                goldRatePerGram,
                silverRatePerGram,
                diamondRatePerGram,
                cashPayment,
                bankTransfer,
                goldPayment,
                silverPayment,
              };
              const assets = buildPaymentAssets(isB2B ? 'B2B' : 'B2C', formState);

              if (assets.length === 0 && dueAmount > 0) {
                // If only due payment, we still proceed but without a transaction or with an empty one?
                // The flow says "if it's a new payment return transaction Object".
                // If there ARE assets, create them and a transaction.
                onContinue({
                  formState,
                  transaction: null,
                  duePayment: isB2B ? dueAmount : pendingAmount,
                  dueReturnDate: formatDate(dueReturnDate),
                });
                return;
              }

              // Create assets as 'credit'
              const assetIds = await InventoryRepository.createAssets(assets, 'credit');

              // Create transaction
              const transaction = await TransactionRepository.createTransaction(assetIds);

              // Return transaction object to parent
              onContinue({
                formState,
                transaction,
                duePayment: isB2B ? dueAmount : pendingAmount,
                dueReturnDate: formatDate(dueReturnDate),
              });
            } catch (error) {
              console.error('Failed to process payment:', error);
              const humanizedError = humanizeError(error, { endpoint: '' });
              showToast(humanizedError, 'error');
            }
          }}
        />
      </View>

      {/* Gold Purity Dropdown Modal */}
      <Modal
        visible={showGoldPurityDropdown}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowGoldPurityDropdown(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowGoldPurityDropdown(false)}
        >
          <View style={styles.purityModal}>
            <Text style={styles.purityModalTitle}>Select Gold Purity</Text>
            {goldPurityOptions.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.purityOption,
                  goldPurity === option && styles.purityOptionSelected,
                ]}
                onPress={() => {
                  setGoldPurity(option);
                  setShowGoldPurityDropdown(false);
                }}
              >
                <Text
                  style={[
                    styles.purityOptionText,
                    goldPurity === option && styles.purityOptionTextSelected,
                  ]}
                >
                  {option}
                </Text>
                {goldPurity === option && (
                  <Feather name="check" size={20} color="#D4A574" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Silver Purity Dropdown Modal */}
      <Modal
        visible={showSilverPurityDropdown}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSilverPurityDropdown(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowSilverPurityDropdown(false)}
        >
          <View style={styles.purityModal}>
            <Text style={styles.purityModalTitle}>Select Silver Purity</Text>
            {silverPurityOptions.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.purityOption,
                  silverPurity === option && styles.purityOptionSelected,
                ]}
                onPress={() => {
                  setSilverPurity(option);
                  setShowSilverPurityDropdown(false);
                }}
              >
                <Text
                  style={[
                    styles.purityOptionText,
                    silverPurity === option && styles.purityOptionTextSelected,
                  ]}
                >
                  {option}
                </Text>
                {silverPurity === option && (
                  <Feather name="check" size={20} color="#D4A574" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  backBtn: {
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },

  scrollContent: {
    padding: 20,
    paddingTop: Platform.OS === 'android' ? 10 : 20,
    paddingBottom: 40,
  },

  // Section
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 12,
  },

  // Payment Grid (for B2C)
  paymentGrid: {
    marginBottom: 24,
  },

  // B2C Cards
  b2cCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ededed',
    padding: 12,
  },
  b2cLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  b2cIconBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashIconBox: {
    backgroundColor: '#E8F8ED',
  },
  bankIconBox: {
    backgroundColor: '#EEF2FF',
  },
  goldIconBox: {
    backgroundColor: '#FFF4E5',
  },
  silverIconBox: {
    backgroundColor: '#F3F4F6',
  },
  dueIconBox: {
    backgroundColor: '#F3F4F6',
  },
  dateIconBox: {
    backgroundColor: '#F3F4F6',
  },
  b2cEmojiIcon: {
    fontSize: 12,
  },
  b2cAssetIcon: {
    width: 12,
    height: 12,
  },
  b2cLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
  },
  b2cInput: {
    backgroundColor: '#F7F7F7',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  b2cReadOnly: {
    justifyContent: 'center',
  },
  b2cReadOnlyText: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
  },
  b2cDateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F7F7F7',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  b2cDateText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },

  // Metal Payment Card
  metalPaymentCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 12,
    marginBottom: 12,
  },
  metalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  metalIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  metalIcon: {
    fontSize: 16,
  },
  metalAssetIcon: {
    width: 16,
    height: 16,
  },
  metalName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  metalInputRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metalInputGroup: {
    flex: 1,
  },
  metalLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
    marginBottom: 4,
  },
  metalInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#000',
  },
  puritySelector: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  purityValue: {
    fontSize: 13,
    color: '#000',
    fontWeight: '500',
  },

  // Payment Row
  paymentRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  paymentItem: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 12,
  },
  paymentItemHalf: {
    flex: 1,
  },
  paymentLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  paymentIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
    textTransform: 'uppercase',
  },
  paymentInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#000',
  },
  dueAmountText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#EF4444',
    paddingVertical: 10,
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  datePickerText: {
    fontSize: 13,
    color: '#000',
    fontWeight: '500',
  },

  // Summary Section
  summarySection: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 16,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  pendingRow: {
    borderBottomWidth: 0,
    paddingVertical: 12,
    marginTop: 4,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
  },
  pendingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  pendingValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#D4A574',
  },

  // Footer
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f5f5f5',
  },

  // Purity Dropdown Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  purityModal: {
    width: '80%',
    maxWidth: 320,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  purityModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
    textAlign: 'center',
  },
  purityOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#f9f9f9',
  },
  purityOptionSelected: {
    backgroundColor: '#FFF8EE',
    borderWidth: 1,
    borderColor: '#D4A574',
  },
  purityOptionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  purityOptionTextSelected: {
    color: '#D4A574',
    fontWeight: '700',
  },
});
