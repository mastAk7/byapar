import { Feather } from '@expo/vector-icons';
import React, { useState, useEffect } from 'react';
import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from 'react-native';
import { DEFAULT_RATE_PER_GRAM } from '../../utils/paymentCalculations';
import { getLiveRate, getPurityRatio, getCustomPurityRate, saveCustomPurityRate } from '../../services/rateService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface AddItemFormData {
  itemName: string;
  weight: string;
  type: string;
  purity: string;
  making: string;
  discount: string;
  makingType: 'amount' | 'percent';
  discountType: 'amount' | 'percent';
  costPerGram: string;
}

interface AddItemBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onSave: (itemData: AddItemFormData) => void;
  editingItem?: any;
}

const ITEM_TYPES = ['gold', 'silver'];
const PURITY_OPTIONS: Record<string, string[]> = {
  gold:   ['24K', '22K', '20K', '18K', '14K', '9K'],
  silver: ['99.9%', '92.5%', 'Custom'],
};

export default function AddItemBottomSheet({
  visible,
  onClose,
  onSave,
  editingItem,
}: AddItemBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const defaultRate = String(DEFAULT_RATE_PER_GRAM);
  const [formData, setFormData] = useState<AddItemFormData>({
    itemName: '',
    weight: '',
    type: 'gold',
    purity: '24K',
    making: '',
    discount: '',
    makingType: 'amount',
    discountType: 'amount',
    costPerGram: defaultRate,
  });
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showPurityDropdown, setShowPurityDropdown] = useState(false);
  const [isCustomPurity, setIsCustomPurity] = useState(false);
  const [liveBaseRate, setLiveBaseRate] = useState<number>(DEFAULT_RATE_PER_GRAM);
  const [isLoadingRate, setIsLoadingRate] = useState(false);

  // Fetch live rate when sheet opens or metal type changes (skip when editing an existing item)
  useEffect(() => {
    if (!visible) return;
    // if (editingItem) return;

    let cancelled = false;
    setIsLoadingRate(true);
    const type = formData.type as 'gold' | 'silver';
    getLiveRate(type).then(async (rate) => {
      if (cancelled) return;
      setLiveBaseRate(rate);
      const customRate = await getCustomPurityRate(type, formData.purity);
      const costPerGram = customRate !== null
        ? String(customRate)
        : String(Math.round(rate * getPurityRatio(type, formData.purity)));
      setFormData((prev) => ({ ...prev, costPerGram }));
      setIsLoadingRate(false);
    }).catch(() => {
      if (!cancelled) setIsLoadingRate(false);
    });

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, formData.type]);

  // Pre-fill form when editing (show % when item was entered as %)
  React.useEffect(() => {
    if (editingItem && visible) {
      const makingType = editingItem.makingType || 'amount';
      const makingValue =
        makingType === 'percent' && editingItem.makingPercent != null
          ? String(editingItem.makingPercent)
          : String(editingItem.makingCharges) || '';
      const discountType = editingItem.discountType || 'amount';
      const discountValue =
        discountType === 'percent' && editingItem.discountPercent != null
          ? String(editingItem.discountPercent)
          : String(editingItem.discount) || '';
      const itemType = (editingItem.type || 'gold').toLowerCase();
      const itemPurity = editingItem.purity || (PURITY_OPTIONS[itemType]?.[0] ?? '24K');
      const presets = PURITY_OPTIONS[itemType] ?? [];
      const isCustom = itemPurity !== '' && !presets.includes(itemPurity);
      setIsCustomPurity(isCustom);
      setFormData({
        itemName: editingItem.name || '',
        weight: editingItem.weight || '',
        type: itemType,
        purity: isCustom ? itemPurity.replace(/%/g, '') : itemPurity,
        making: makingValue,
        discount: discountValue,
        makingType,
        discountType,
        costPerGram: String(editingItem.costPerGram) || '',
      });
    } else if (!editingItem && visible) {
      // Reset form when adding new item
      setIsCustomPurity(false);
      setFormData({
        itemName: '',
        weight: '',
      type: 'gold',
      purity: '24K',
      making: '',
      discount: '',
      makingType: 'amount',
      discountType: 'amount',
      costPerGram: String(DEFAULT_RATE_PER_GRAM),
      });
    }
  }, [editingItem, visible]);




  // Validate if all required fields are filled
  const isFormValid = () => {
    return (
      formData.itemName.trim() !== '' &&
      formData.weight.trim() !== '' &&
      formData.type.trim() !== ''
    );
  };

  const handlePuritySelect = async (purity: string) => {
    setIsCustomPurity(false);
    setShowPurityDropdown(false);
    const customRate = await getCustomPurityRate(formData.type, purity);
    const costPerGram = customRate !== null
      ? String(customRate)
      : String(Math.round(liveBaseRate * getPurityRatio(formData.type, purity)));
    setFormData((prev) => ({ ...prev, purity, costPerGram }));
  };

  const handleSave = async () => {
    if (!formData.itemName.trim() || !formData.weight.trim()) {
      alert('Item Name and Weight are required');
      return;
    }
    // Pass making as percent if makingType is percent, else as amount
    let makingToSave = formData.making;
    if (formData.makingType === 'percent') {
      // Always pass the percent value (e.g. 5 for 5%)
      makingToSave = formData.making;
    } else {
      // For amount, pass as is
      makingToSave = formData.making;
    }
    let discountToSave = formData.discount;
    if (formData.discountType === 'percent') {
      discountToSave = formData.discount;
    } else {
      discountToSave = formData.discount;
    }
    const finalPurity = isCustomPurity && formData.purity ? `${formData.purity}%` : formData.purity;
    if (formData.costPerGram && formData.type && finalPurity) {
      await saveCustomPurityRate(formData.type, finalPurity, Number(formData.costPerGram));
    }
    onSave({
      ...formData,
      purity: finalPurity,
      making: makingToSave,
      discount: discountToSave,
    });
    setIsCustomPurity(false);
    setFormData({
      itemName: '',
      weight: '',
      type: 'gold',
      purity: '24K',
      making: '',
      discount: '',
      makingType: 'amount',
      discountType: 'amount',
      costPerGram: defaultRate,
    });
  };

  const handleCancel = () => {
    setIsCustomPurity(false);
    setFormData({
      itemName: '',
      weight: '',
      type: 'gold',
      purity: '24K',
      making: '',
      discount: '',
      makingType: 'amount',
      discountType: 'amount',
      costPerGram: defaultRate,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableWithoutFeedback>
            <View style={[styles.bottomSheet, { paddingBottom: insets.bottom }]}>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
              {/* Header with Price */}
              <View style={styles.header}>
              <View>
                <Text style={styles.title}>
                  {editingItem ? 'Edit Bill Item' : 'Add Item'}
                </Text>
              </View>
              <View style={styles.priceContainer}>
                <Text style={styles.priceLabel}>Price/gm:</Text>
                <View style={styles.priceInputContainer}>
                  {isLoadingRate ? (
                    <ActivityIndicator size="small" color="#999" style={{ marginHorizontal: 8 }} />
                  ) : (
                    <>
                      <Text style={styles.priceRupeeSymbol}>₹</Text>
                      <TextInput
                        style={styles.priceInput}
                        value={formData.costPerGram}
                        onChangeText={(text) =>
                          setFormData({ ...formData, costPerGram: text })
                        }
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#999"
                      />
                    </>
                  )}
                </View>
              </View>
            </View>

            {/* Form Container */}
            <View style={styles.formContainer}>
              {/* Item Name and Weight Row */}
              <View style={styles.gridRow}>
                {/* Item Name */}
                <View style={styles.gridFieldContainer}>
                  <Text style={styles.gridLabel}>
                    Item Name <Text style={styles.required}>*</Text>
                  </Text>
                  <TextInput
                    style={styles.gridInput}
                    placeholder="e.g., Ring"
                    placeholderTextColor="#999"
                    value={formData.itemName}
                    onChangeText={(text) =>
                      setFormData({ ...formData, itemName: text })
                    }
                  />
                </View>

                {/* Weight */}
                <View style={styles.gridFieldContainer}>
                  <Text style={styles.gridLabel}>
                    Weight (g) <Text style={styles.required}>*</Text>
                  </Text>
                  <TextInput
                    style={styles.gridInput}
                    placeholder="0.00"
                    placeholderTextColor="#999"
                    keyboardType="decimal-pad"
                    value={formData.weight}
                    onChangeText={(text) =>
                      setFormData({ ...formData, weight: text })
                    }
                  />
                </View>
              </View>

              {/* Type and Making Row */}
              <View style={styles.gridRow}>
                {/* Type */}
                <View style={[styles.gridFieldContainer, styles.relativePosition]}>
                  <View style={styles.labelRow}>
                    <Text style={styles.gridLabel}>
                      Type <Text style={styles.required}>*</Text>
                    </Text>
                    <View style={styles.labelRowSpacer} />
                  </View>
                  <TouchableOpacity
                    style={styles.dropdownInput}
                    onPress={() => setShowTypeDropdown(!showTypeDropdown)}
                  >
                    <Text style={styles.dropdownText}>{formData.type.charAt(0).toUpperCase() + formData.type.slice(1)}</Text>
                    <Feather
                      name={showTypeDropdown ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color="#666"
                    />
                  </TouchableOpacity>
                  {showTypeDropdown && (
                    <View style={styles.absoluteDropdownDown}>
                      <ScrollView 
                        style={styles.dropdownScrollView}
                        nestedScrollEnabled={true}
                        showsVerticalScrollIndicator={true}
                      >
                        {ITEM_TYPES.map((type) => (
                          <TouchableOpacity
                            key={type}
                            style={styles.dropdownItem}
                            onPress={async () => {
                              const firstPurity = PURITY_OPTIONS[type]?.[0] ?? '';
                              setIsCustomPurity(false);
                              setShowTypeDropdown(false);
                              setIsLoadingRate(true);
                              try {
                                const rate = await getLiveRate(type as 'gold' | 'silver');
                                setLiveBaseRate(rate);
                                const ratio = getPurityRatio(type, firstPurity);
                                setFormData((prev) => ({
                                  ...prev,
                                  type,
                                  purity: firstPurity,
                                  costPerGram: String(Math.round(rate * ratio)),
                                }));
                              } finally {
                                setIsLoadingRate(false);
                              }
                            }}
                          >
                            {type === 'gold' && (
                              <Image source={require('../../../assets/gold-bars.png')} style={{ width: 24, height: 24, marginRight: 8 }} />
                            )}
                            {type === 'silver' && (
                              <Image source={require('../../../assets/silver-bars.png')} style={{ width: 24, height: 24, marginRight: 8 }} />
                            )}
                            <Text style={styles.dropdownItemText}>{type.charAt(0).toUpperCase() + type.slice(1)}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {/* Making */}
                <View style={styles.gridFieldContainer}>
                  <View style={styles.labelRow}>
                    <Text style={styles.gridLabel}>
                      Making <Text style={styles.required}>*</Text>
                    </Text>
                    <View style={styles.toggleButtonGroup}>
                      <TouchableOpacity
                        style={[
                          styles.toggleButton,
                          formData.makingType === 'percent' && styles.toggleButtonActive,
                        ]}
                        onPress={() => setFormData({ ...formData, makingType: 'percent' })}
                      >
                        <Text style={[styles.toggleButtonText, formData.makingType === 'percent' && styles.toggleButtonTextActive]}>%</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.toggleButton,
                          formData.makingType === 'amount' && styles.toggleButtonActive,
                        ]}
                        onPress={() => setFormData({ ...formData, makingType: 'amount' })}
                      >
                        <Text style={[styles.toggleButtonText, formData.makingType === 'amount' && styles.toggleButtonTextActive]}>₹</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <TextInput
                    style={styles.gridInput}
                    placeholder={formData.makingType === 'percent' ? 'e.g., 5%' : 'e.g., 500'}
                    placeholderTextColor="#999"
                    keyboardType="number-pad"
                    value={formData.making}
                    onChangeText={(text) =>
                      setFormData({ ...formData, making: text })
                    }
                  />
                  {/* Making preview removed for code cleanup */}
                </View>
              </View>

              {/* Purity and Discount Row */}
              <View style={styles.gridRow}>
                {/* Purity */}
                <View style={[styles.gridFieldContainer, styles.relativePosition]}>
                  <View style={styles.labelRow}>
                    <Text style={styles.gridLabel}>
                      Purity <Text style={styles.required}>*</Text>
                    </Text>
                    <View style={styles.labelRowSpacer} />
                  </View>
                  <TouchableOpacity
                    style={styles.dropdownInput}
                    onPress={() => setShowPurityDropdown(!showPurityDropdown)}
                  >
                    <Text style={styles.dropdownText}>
                      {isCustomPurity ? 'Custom' : formData.purity}
                    </Text>
                    <Feather
                      name={showPurityDropdown ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color="#666"
                    />
                  </TouchableOpacity>
                  {showPurityDropdown && (
                    <View style={styles.absoluteDropdown}>
                      <ScrollView 
                        style={styles.dropdownScrollView}
                        nestedScrollEnabled={true}
                        showsVerticalScrollIndicator={true}
                      >
                        {(PURITY_OPTIONS[formData.type] ?? []).map((purity) => (
                          <TouchableOpacity
                            key={purity}
                            style={styles.dropdownItem}
                            onPress={() => {
                              if (purity === 'Custom') {
                                setIsCustomPurity(true);
                                setShowPurityDropdown(false);
                                setFormData((prev) => ({ ...prev, purity: '' }));
                              } else {
                                handlePuritySelect(purity);
                              }
                            }}
                          >
                            <Text style={styles.dropdownItemText}>{purity}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                  {isCustomPurity && (
                    <View style={[styles.customPurityContainer, { marginTop: 6 }]}>
                      <TextInput
                        style={styles.customPurityInput}
                        placeholder="e.g. 91.6"
                        placeholderTextColor="#999"
                        value={formData.purity}
                        onChangeText={(text) => {
                          const purity = text.replace(/[^0-9.]/g, '');
                          const ratio = getPurityRatio(formData.type, purity);
                          const adjusted = Math.round(liveBaseRate * ratio);
                          setFormData({ ...formData, purity, costPerGram: String(adjusted) });
                        }}
                        keyboardType="decimal-pad"
                        autoFocus
                      />
                      <Text style={styles.customPuritySuffix}>%</Text>
                    </View>
                  )}
                </View>

                {/* Discount */}
                <View style={styles.gridFieldContainer}>
                  <View style={styles.labelRow}>
                    <Text style={styles.gridLabel}>Discount</Text>
                    <View style={styles.toggleButtonGroup}>
                      <TouchableOpacity
                        style={[
                          styles.toggleButton,
                          formData.discountType === 'percent' && styles.toggleButtonActive,
                        ]}
                        onPress={() => setFormData({ ...formData, discountType: 'percent' })}
                      >
                        <Text style={[styles.toggleButtonText, formData.discountType === 'percent' && styles.toggleButtonTextActive]}>%</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.toggleButton,
                          formData.discountType === 'amount' && styles.toggleButtonActive,
                        ]}
                        onPress={() => setFormData({ ...formData, discountType: 'amount' })}
                      >
                        <Text style={[styles.toggleButtonText, formData.discountType === 'amount' && styles.toggleButtonTextActive]}>₹</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <TextInput
                    style={styles.gridInput}
                    placeholder={formData.discountType === 'percent' ? 'e.g., 5%' : 'e.g., 500'}
                    placeholderTextColor="#999"
                    keyboardType="number-pad"
                    value={formData.discount}
                    onChangeText={(text) =>
                      setFormData({ ...formData, discount: text })
                    }
                  />
                  {/* Discount preview removed for code cleanup */}
                </View>
              </View>
            </View>

            {/* Buttons */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[styles.saveButton, !isFormValid() && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={!isFormValid()}
              >
                <Text style={[styles.saveButtonText, !isFormValid() && styles.saveButtonTextDisabled]}>
                  {editingItem ? 'Save Item' : 'Add Item'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleCancel}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            <View style={{ height: 12 }} />
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 0,
    maxHeight: '90%',
  },
  header: {
    marginBottom: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  priceContainer: {
    alignItems: 'flex-end',
    gap: 4,
    flexDirection: 'row',
  },
  priceLabel: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
    paddingBottom: 14,
  },
  priceInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 0,
    minWidth: 120,
  },
  priceRupeeSymbol: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginRight: 4,
  },
  priceInput: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    padding: 0,
    minWidth: 60,
    flex: 1,
  },
  formContainer: {
    marginBottom: 24,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 6,
  },
  required: {
    color: '#EF4444',
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#000',
  },
  rowContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  gridFieldContainer: {
    flex: 1,
  },
  gridLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 6,
  },
  gridInput: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#000',
  },
  calculatedAmount: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    marginLeft: 4,
    fontWeight: '500',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
    marginBottom: 6,
  },
  labelRowSpacer: {
    width: 60,
  },
  inputWithToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  relativePosition: {
    position: 'relative',
  },
  dropdownInput: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownText: {
    fontSize: 14,
    color: '#000',
    fontWeight: '500',
  },
  dropdown: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    marginTop: 4,
    zIndex: 100,
  },
  absoluteDropdown: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    marginBottom: 4,
    zIndex: 1000,
    maxHeight: 200,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  absoluteDropdownDown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    marginTop: 4,
    zIndex: 1000,
    maxHeight: 200,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  dropdownScrollView: {
    maxHeight: 200,
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownItemText: {
    fontSize: 14,
    color: '#333',
  },
  customPurityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  customPurityInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#000',
  },
  customPuritySuffix: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginLeft: 4,
  },
  inputWithToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWithToggleField: {
    flex: 1,
  },
  toggleButtonGroup: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderRadius: 6,
    padding: 3,
    gap: 2,
    minWidth: 60,
  },
  toggleButton: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'transparent',
  },
  toggleButtonActive: {
    backgroundColor: '#333',
  },
  toggleButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  toggleButtonTextActive: {
    color: '#fff',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#111111',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  saveButtonDisabled: {
    backgroundColor: '#CCCCCC',
    opacity: 0.6,
  },
  saveButtonTextDisabled: {
    color: '#888888',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#111111',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
