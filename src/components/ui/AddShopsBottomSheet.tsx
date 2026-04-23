import React, { useState, useEffect } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface AddShopsBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onAddShop?: (shopData: ShopFormData) => void;
}

export interface ShopFormData {
  shopName: string;
  phone: string;
  gstin?: string;
  aadhaar?: string;
  address?: string;
}

export default function AddShopsBottomSheet({
  visible,
  onClose,
  onAddShop,
}: AddShopsBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const [formData, setFormData] = useState<ShopFormData>({
    shopName: '',
    phone: '',
    gstin: '',
    aadhaar: '',
    address: '',
  });

  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => {
        setKeyboardVisible(true);
      }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        setKeyboardVisible(false);
      }
    );

    return () => {
      keyboardDidHideListener.remove();
      keyboardDidShowListener.remove();
    };
  }, []);

  const handleInputChange = (field: keyof ShopFormData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const isFormValid = () => {
    return (
      formData.shopName.trim() !== '' &&
      formData.phone.trim() !== ''
    );
  };

  const handleAdd = () => {
    if (!isFormValid()) {
      return;
    }
    if (onAddShop) {
      onAddShop(formData);
    }
    setFormData({
      shopName: '',
      phone: '',
      gstin: '',
      aadhaar: '',
      address: '',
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
        behavior={isKeyboardVisible ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableWithoutFeedback>
            <View style={[styles.bottomSheet, { paddingBottom: insets.bottom }]}>
              {/* Handle Bar */}
              <View style={styles.handleContainer}>
                <View style={styles.handle} />
              </View>

              {/* Content */}
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
                style={styles.content}
              >
                {/* Header */}
                <Text style={styles.title}>Add Shop</Text>

                {/* Name Field */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>NAME *</Text>
                  <TextInput
                    style={styles.inputSmall}
                    placeholder="e.g. Gupta Jwellers"
                    placeholderTextColor="#CCC"
                    value={formData.shopName}
                    onChangeText={(value) => handleInputChange('shopName', value)}
                  />
                </View>

                {/* Contact No. and GSTIN Row */}
                <View style={styles.rowContainer}>
                  <View style={[styles.fieldGroup, styles.halfWidth]}>
                    <Text style={styles.fieldLabel}>CONTACT NO. *</Text>
                    <View style={styles.phoneInputContainer}>
                      <Text style={styles.phonePrefix}>+91 </Text>
                      <TextInput
                        style={styles.phoneInput}
                        placeholder=""
                        placeholderTextColor="#CCC"
                        value={formData.phone}
                        onChangeText={(value) => handleInputChange('phone', value)}
                        keyboardType="numeric"
                        maxLength={10}
                      />
                    </View>
                  </View>
                  <View style={[styles.fieldGroup, styles.halfWidth]}>
                    <Text style={styles.fieldLabel}>GSTIN (OPTIONAL)</Text>
                    <TextInput
                      style={styles.inputSmall}
                      placeholder=""
                      placeholderTextColor="#CCC"
                      value={formData.gstin}
                      onChangeText={(value) => handleInputChange('gstin', value)}
                      maxLength={15}
                    />
                  </View>
                </View>

                {/* Aadhaar Number Field */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>AADHAAR NUMBER (OPTIONAL)</Text>
                  <TextInput
                    style={styles.inputSmall}
                    placeholder=""
                    placeholderTextColor="#CCC"
                    value={formData.aadhaar}
                    onChangeText={(value) => handleInputChange('aadhaar', value)}
                    keyboardType="numeric"
                    maxLength={12}
                  />
                </View>

                {/* Address Field */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>ADDRESS (OPTIONAL)</Text>
                  <TextInput
                    style={[styles.inputSmall, styles.addressInput]}
                    placeholder=""
                    placeholderTextColor="#CCC"
                    multiline={true}
                    numberOfLines={4}
                    value={formData.address}
                    onChangeText={(value) => handleInputChange('address', value)}
                  />
                </View>

                {/* Action Buttons */}
                <View style={styles.buttonGroup}>
                  <TouchableOpacity
                    style={[styles.addButton, !isFormValid() && styles.addButtonDisabled]}
                    onPress={handleAdd}
                    disabled={!isFormValid()}
                  >
                    <Text style={[styles.addButtonText, !isFormValid() && styles.addButtonTextDisabled]}>Save Shop</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={onClose}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.spacer} />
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    maxHeight: '90%',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
  },
  content: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginBottom: 24,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  inputSmall: {
    width: '100%',
    paddingVertical: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#333',
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  addressInput: {
    textAlignVertical: 'top',
    paddingTop: 12,
    minHeight: 80,
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    paddingHorizontal: 12,
  },
  phonePrefix: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  phoneInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: '#333',
  },
  rowContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 16,
  },
  addButton: {
    flex: 1,
    backgroundColor: '#111111',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    backgroundColor: '#CCCCCC',
    opacity: 0.6,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  addButtonTextDisabled: {
    color: '#888888',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333333',
  },
  spacer: {
    height: 12,
  },
});
