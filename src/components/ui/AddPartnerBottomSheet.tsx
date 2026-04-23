import { Feather } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import React, { useEffect, useState } from 'react';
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
import { useToast } from '../../context/ToastContext';

export interface AddPartnerFormData {
  name: string;
  contactNo: string;
  partnerShare: string;
}

interface AddPartnerBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onSave: (partnerData: AddPartnerFormData) => void;
}

export default function AddPartnerBottomSheet({
  visible,
  onClose,
  onSave,
}: AddPartnerBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [formData, setFormData] = useState<AddPartnerFormData>({
    name: '',
    contactNo: '',
    partnerShare: '0',
  });
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showListener = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideListener = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);

  const isFormValid = () => {
    const phoneRegex = /^\d{10}$/;
    return (
      formData.name.trim() !== '' &&
      phoneRegex.test(formData.contactNo)
    );
  };

  const handleSave = () => {
    if (!formData.name.trim() || !formData.contactNo.trim()) {
      showToast('Name and Contact No. are required', 'error');
      return;
    }
    if (!/^\d{10}$/.test(formData.contactNo)) {
      showToast('Contact No. must be exactly 10 digits', 'error');
      return;
    }
    onSave(formData);
    setFormData({ name: '', contactNo: '', partnerShare: '0' });
  };

  const handleCancel = () => {
    setFormData({ name: '', contactNo: '', partnerShare: '0' });
    onClose();
  };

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

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={isKeyboardVisible ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableWithoutFeedback>
            <View style={[styles.partnerModalContent, { paddingBottom: insets.bottom }]}>
              <View style={styles.handleBar} />

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                <View style={styles.partnerModal}>
                  <Text style={styles.partnerModalTitle}>Add Business Partner</Text>

                  <View style={styles.partnerFormContainer}>
                    <View>
                      <View style={styles.labelContainer}>
                        <Text style={styles.label}>Name</Text>
                        <Text style={styles.required}>*</Text>
                      </View>
                      <View style={styles.inputContainer}>
                        <TextInput
                          style={styles.input}
                          value={formData.name}
                          onChangeText={(text) => setFormData({ ...formData, name: text })}
                          placeholder="e.g. Aryan Mishra"
                          placeholderTextColor="#999"
                        />
                      </View>
                    </View>

                    <View>
                      <View style={styles.labelContainer}>
                        <Text style={styles.label}>Contact No.</Text>
                        <Text style={styles.required}>*</Text>
                      </View>
                      <View style={styles.inputWithIconContainer}>
                        <Text style={styles.countryCode}>+91</Text>
                        <TextInput
                          style={styles.inputWithIcon}
                          value={formData.contactNo}
                          onChangeText={(text) =>
                            setFormData({
                              ...formData,
                              contactNo: text.replace(/\D/g, '').slice(0, 10),
                            })
                          }
                          placeholder="XXXXX XXXXX"
                          placeholderTextColor="#999"
                          keyboardType="phone-pad"
                          maxLength={10}
                        />
                        <TouchableOpacity
                          style={styles.phoneIconContainer}
                          onPress={handleSelectContact}
                          activeOpacity={0.7}
                        >
                          <Feather name="smartphone" size={20} color="#999" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.shareField}>
                      <Text style={styles.label}>% Share in Business</Text>
                      <View style={styles.inputContainer}>
                        <TextInput
                          style={styles.input}
                          value={formData.partnerShare}
                          onChangeText={(text) =>
                            setFormData({ ...formData, partnerShare: text })
                          }
                          placeholderTextColor="#999"
                          keyboardType="numeric"
                        />
                      </View>
                    </View>

                    <View style={styles.partnerActions}>
                      <TouchableOpacity
                        style={[styles.saveButton, !isFormValid() && styles.saveButtonDisabled]}
                        onPress={handleSave}
                        disabled={!isFormValid()}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.saveButtonText}>Save Partner</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={handleCancel}
                      >
                        <Text style={styles.cancelButtonText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  partnerModalContent: {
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
  partnerModal: {
    padding: 24,
    paddingTop: 0,
  },
  partnerModalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 20,
  },
  partnerFormContainer: {
    marginBottom: 24,
    gap: 16,
  },
  labelContainer: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#888',
    marginLeft: 4,
  },
  required: {
    fontSize: 13,
    color: '#FF4444',
    marginLeft: 2,
  },
  inputContainer: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  input: {
    fontSize: 14,
    color: '#000',
    paddingVertical: 10,
  },
  inputWithIconContainer: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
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
  inputWithIcon: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#000',
  },
  phoneIconContainer: {
    marginLeft: 8,
  },
  shareField: {
    width: '50%',
  },
  partnerActions: {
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
