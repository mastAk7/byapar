import React, { useState, useEffect } from 'react';
import {
  Keyboard,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface BranchFormData {
  shopName: string;
  gstin?: string;
  address?: string;
}

interface AddBranchBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onAddBranch: (data: BranchFormData) => void;
}

export default function AddBranchBottomSheet({
  visible,
  onClose,
  onAddBranch,
}: AddBranchBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const [shopName, setShopName] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [errors, setErrors] = useState<{ shopName?: string; gstin?: string }>({});
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showListener = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideListener = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);

  const validate = (): boolean => {
    const newErrors: { shopName?: string; gstin?: string } = {};
    if (!shopName.trim()) {
      newErrors.shopName = 'Shop name is required';
    }
    if (gstin.trim() && gstin.trim().length !== 15) {
      newErrors.gstin = 'GSTIN must be exactly 15 characters';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAdd = () => {
    if (!validate()) return;
    onAddBranch({
      shopName: shopName.trim(),
      gstin: gstin.trim() || undefined,
      address: address.trim() || undefined,
    });
    // Reset form
    setShopName('');
    setGstin('');
    setAddress('');
    setErrors({});
  };

  const handleClose = () => {
    setShopName('');
    setGstin('');
    setAddress('');
    setErrors({});
    onClose();
  };

  const isFormValid = shopName.trim().length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : isKeyboardVisible ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={handleClose}
        >
          <TouchableWithoutFeedback>
            <View style={[styles.bottomSheet, { paddingBottom: insets.bottom }]}>
              {/* Handle Bar */}
              <View style={styles.handleContainer}>
                <View style={styles.handle} />
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
                style={styles.content}
              >
                <Text style={styles.title}>Add Branch</Text>

                {/* Shop Name */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>SHOP NAME *</Text>
                  <TextInput
                    style={[styles.input, errors.shopName ? styles.inputError : null]}
                    placeholder="e.g. Royal Jewellers"
                    placeholderTextColor="#CCC"
                    value={shopName}
                    onChangeText={(v) => {
                      setShopName(v);
                      if (errors.shopName) setErrors((prev) => ({ ...prev, shopName: undefined }));
                    }}
                  />
                  {errors.shopName ? (
                    <Text style={styles.errorText}>{errors.shopName}</Text>
                  ) : null}
                </View>

                {/* GSTIN */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>GSTIN</Text>
                  <TextInput
                    style={[styles.input, errors.gstin ? styles.inputError : null]}
                    placeholder="15-digit GSTIN"
                    placeholderTextColor="#CCC"
                    value={gstin}
                    onChangeText={(v) => {
                      setGstin(v);
                      if (errors.gstin) setErrors((prev) => ({ ...prev, gstin: undefined }));
                    }}
                    maxLength={15}
                    autoCapitalize="characters"
                  />
                  {errors.gstin ? (
                    <Text style={styles.errorText}>{errors.gstin}</Text>
                  ) : null}
                </View>

                {/* Address */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>ADDRESS</Text>
                  <TextInput
                    style={[styles.input, styles.addressInput]}
                    placeholder="Street, City, State"
                    placeholderTextColor="#CCC"
                    value={address}
                    onChangeText={setAddress}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />
                </View>

                {/* Buttons */}
                <View style={styles.buttonGroup}>
                  <TouchableOpacity
                    style={[styles.saveButton, !isFormValid && styles.saveButtonDisabled]}
                    onPress={handleAdd}
                    disabled={!isFormValid}
                  >
                    <Text style={[styles.saveButtonText, !isFormValid && styles.saveButtonTextDisabled]}>
                      Save Branch
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.cancelButton} onPress={handleClose}>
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
    backgroundColor: '#FFF',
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
    backgroundColor: '#DDD',
    borderRadius: 2,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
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
  input: {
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
  inputError: {
    borderColor: '#EF4444',
  },
  addressInput: {
    minHeight: 80,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 8,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#111111',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#CCCCCC',
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  saveButtonTextDisabled: {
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
});
