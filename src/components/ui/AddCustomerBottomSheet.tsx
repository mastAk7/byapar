import React, { useState, useEffect } from 'react';
import {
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
import { Feather } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Customer } from '../../middleware/types';

interface AddCustomerFormData {
  name: string;
  contactNo: string;
  gstin: string;
  aadhaarNo: string;
  address: string;
}

interface AddCustomerBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onSave: (customerData: AddCustomerFormData) => void;
  onUpdate?: (id: string, customerData: AddCustomerFormData) => void;
  editingCustomer?: Customer | null;
  entityName?: string;
}

export default function AddCustomerBottomSheet({
  visible,
  onClose,
  onSave,
  onUpdate,
  editingCustomer,
  entityName = 'Customer',
}: AddCustomerBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const [formData, setFormData] = useState<AddCustomerFormData>({
    name: '',
    contactNo: '',
    gstin: '',
    aadhaarNo: '',
    address: '',
  });

  // Pre-fill form when editing an existing customer
  useEffect(() => {
    if (editingCustomer && visible) {
      setFormData({
        name: editingCustomer.name ?? '',
        contactNo: (editingCustomer.phone ?? '').replace(/^\+91\s?/, ''),
        gstin: editingCustomer.govId ?? '',
        aadhaarNo: editingCustomer.aadhaar ?? '',
        address: editingCustomer.address ?? '',
      });
    } else if (!editingCustomer && visible) {
      setFormData({ name: '', contactNo: '', gstin: '', aadhaarNo: '', address: '' });
    }
  }, [editingCustomer, visible]);

  const handleSelectContact = async () => {
    try {
      const permission = await Contacts.requestPermissionsAsync();
      if (permission.status !== 'granted') return;

      const contact = await Contacts.presentContactPickerAsync();
      if (!contact) return;

      const fullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim();

      let phoneNumber = '';
      if (contact.phoneNumbers && contact.phoneNumbers.length > 0) {
        phoneNumber = (contact.phoneNumbers[0].number || '').replace(/\D/g, '');
        if (phoneNumber.startsWith('91') && phoneNumber.length === 12) {
          phoneNumber = phoneNumber.slice(2);
        }
        if (phoneNumber.length > 10) {
          phoneNumber = phoneNumber.slice(-10);
        }
      }

      setFormData((prev) => ({
        ...prev,
        ...(fullName ? { name: fullName } : {}),
        ...(phoneNumber ? { contactNo: phoneNumber } : {}),
      }));
    } catch (error) {
      console.error('Error selecting contact:', error);
    }
  };

  const isFormValid = () => {
    return (
      formData.name.trim() !== '' &&
      formData.contactNo.trim() !== '' &&
      /^\d{10}$/.test(formData.contactNo)
    );
  };

  const handleSave = () => {
    if (!formData.name.trim() || !formData.contactNo.trim()) {
      alert('Name and Contact No. are required');
      return;
    }
    if (!/^\d{10}$/.test(formData.contactNo)) {
      alert('Contact No. must be exactly 10 digits');
      return;
    }
    if (editingCustomer && onUpdate) {
      onUpdate(editingCustomer.id, formData);
    } else {
      onSave(formData);
    }
    setFormData({ name: '', contactNo: '', gstin: '', aadhaarNo: '', address: '' });
  };

  const handleCancel = () => {
    setFormData({ name: '', contactNo: '', gstin: '', aadhaarNo: '', address: '' });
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
            <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
              <View style={styles.handleBar} />

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                <View style={styles.inner}>
                  <Text style={styles.title}>{editingCustomer ? 'Edit' : 'Add'} {entityName}</Text>

                  <View style={styles.form}>
                    {/* Name */}
                    <View>
                      <View style={styles.labelRow}>
                        <Text style={styles.label}>Name</Text>
                        <Text style={styles.required}>*</Text>
                      </View>
                      <View style={styles.inputContainer}>
                        <TextInput
                          style={styles.input}
                          placeholder="e.g. Aryan Mishra"
                          placeholderTextColor="#999"
                          value={formData.name}
                          onChangeText={(text) => setFormData({ ...formData, name: text })}
                        />
                      </View>
                    </View>

                    {/* Contact No. */}
                    <View>
                      <View style={styles.labelRow}>
                        <Text style={styles.label}>Contact No.</Text>
                        <Text style={styles.required}>*</Text>
                      </View>
                      <View style={styles.phoneContainer}>
                        <Text style={styles.countryCode}>+91</Text>
                        <TextInput
                          style={styles.phoneInput}
                          placeholder="XXXXX XXXXX"
                          placeholderTextColor="#999"
                          keyboardType="phone-pad"
                          maxLength={10}
                          value={formData.contactNo}
                          onChangeText={(text) =>
                            setFormData({ ...formData, contactNo: text.replace(/\D/g, '').slice(0, 10) })
                          }
                        />
                        <TouchableOpacity onPress={handleSelectContact} activeOpacity={0.7}>
                          <Feather name="smartphone" size={20} color="#999" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* GSTIN / PAN */}
                    <View>
                      <Text style={styles.label}>GSTIN / PAN</Text>
                      <View style={styles.inputContainer}>
                        <TextInput
                          style={styles.input}
                          placeholder="GSTIN / PAN"
                          placeholderTextColor="#999"
                          autoCapitalize="characters"
                          value={formData.gstin}
                          onChangeText={(text) => setFormData({ ...formData, gstin: text })}
                        />
                      </View>
                    </View>

                    {/* Aadhaar Number */}
                    <View>
                      <Text style={styles.label}>Aadhaar Number (optional)</Text>
                      <View style={styles.inputContainer}>
                        <TextInput
                          style={styles.input}
                          placeholder="Aadhaar number"
                          placeholderTextColor="#999"
                          keyboardType="number-pad"
                          maxLength={12}
                          value={formData.aadhaarNo}
                          onChangeText={(text) => setFormData({ ...formData, aadhaarNo: text })}
                        />
                      </View>
                    </View>

                    {/* Address */}
                    <View>
                      <Text style={styles.label}>Address (optional)</Text>
                      <View style={styles.inputContainer}>
                        <TextInput
                          style={[styles.input, styles.textArea]}
                          placeholder="Enter address"
                          placeholderTextColor="#999"
                          multiline
                          numberOfLines={3}
                          value={formData.address}
                          onChangeText={(text) => setFormData({ ...formData, address: text })}
                        />
                      </View>
                    </View>

                    {/* Buttons */}
                    <View style={styles.actions}>
                      <TouchableOpacity
                        style={[styles.saveButton, !isFormValid() && styles.saveButtonDisabled]}
                        onPress={handleSave}
                        disabled={!isFormValid()}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.saveButtonText}>{editingCustomer ? 'Save Changes' : `Save ${entityName}`}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
                        <Text style={styles.cancelButtonText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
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
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  handleBar: {
    width: 40,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  inner: {
    padding: 24,
    paddingTop: 0,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 20,
  },
  form: {
    gap: 16,
    marginBottom: 8,
  },
  labelRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#888',
    marginBottom: 2,
    marginLeft: 4,
  },
  required: {
    fontSize: 13,
    color: '#FF4444',
    marginLeft: 2,
  },
  inputContainer: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  input: {
    fontSize: 14,
    color: '#000',
    paddingVertical: 10,
  },
  textArea: {
    paddingVertical: 12,
    textAlignVertical: 'top',
  },
  phoneContainer: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  countryCode: {
    fontSize: 14,
    color: '#000',
    fontWeight: '500',
    marginRight: 6,
  },
  phoneInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#000',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#111111',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#CCCCCC',
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#1A1A1A',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
});
