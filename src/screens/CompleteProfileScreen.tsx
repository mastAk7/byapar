import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomSheet from '../components/ui/BottomSheet';
import PhoneInput from '../components/ui/PhoneInput';
import PrimaryButton from '../components/ui/PrimaryButton';
import SelectField from '../components/ui/SelectField';
import { useToast } from '../context/ToastContext';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { apiService } from '../services/apiService';
import { databaseService } from '../services/databaseService';
import { humanizeError } from '../utils/errorHandler';

export default function CompleteProfileScreen() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [pincode, setPincode] = useState('');
  const [address, setAddress] = useState('');
  const [state, setState] = useState('');
  const [businessType, setBusinessType] = useState('Jeweller (Retail)');
  const [modalVisible, setModalVisible] = useState(false);
  const [shopLogoUri, setShopLogoUri] = useState<string>('');
  const [ownerPhotoUri, setOwnerPhotoUri] = useState<string>('');
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [selectedImageUri, setSelectedImageUri] = useState<string>('');

  const canSave =
    businessName.trim().length > 0 &&
    ownerName.trim().length > 0 &&
    contactNo.trim().length > 0 &&
    gstin.trim().length > 0 &&
    aadhaar.trim().length > 0 &&
    address.trim().length > 0;

  const businessTypes = [
    'Jeweller (Retail)',
    'Gold Trader (Wholesale)',
    'Silver Merchant',
    'Manufacturer',
    'Other',
  ];

  const loadProfileData = useCallback(async () => {
    try {
      if (!databaseService.isInitialized()) {
        showToast('Database is not ready. Please try again later.', 'error');
        router.back();
        return;
      }

      // Fetch user and business data from backend
      const { data, error } = await apiService.getUser();
      
      if (!error && data) {
        // Set owner name from user details
        if (data.user_details?.name) {
          setOwnerName(data.user_details.name);
        }
        
        // Set contact number from user details
        if (data.user_details?.phone_number) {
          setContactNo(cleanPhoneNumber(data.user_details.phone_number));
        }
        
        // Set business name from associated businesses
        if (data.associated_businesses && data.associated_businesses.length > 0) {
          const business = data.associated_businesses[0];
          if (business.name) {
            setBusinessName(business.name);
          }
        }
      }

      // Fetch branch data for address, gstin, and other fields
      const branches = await BranchRepository.getAll();
      if (branches.length > 0) {
        const firstBranch = branches[0];
        setBranchId(firstBranch.id);
        setAddress(firstBranch.address || '');
        setGstin(firstBranch.gstin || '');
        setState(firstBranch.state || '');
        setPincode(firstBranch.pinCode || '');
        setAadhaar(firstBranch.aadhaar || '');
        setBusinessType(firstBranch.businessType || 'Jeweller (Retail)');
        if (firstBranch.shopLogo) {
          setShopLogoUri(firstBranch.shopLogo);
        }
        if (firstBranch.ownerPhoto) {
          setOwnerPhotoUri(firstBranch.ownerPhoto);
        }
      }
    } catch (error) {
      console.error('Failed to load profile data:', error);
      const humanizedError = humanizeError(error);
      showToast(humanizedError, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);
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

  // Load user, business, and branch data on mount
  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  // Helper function to remove +91 prefix from phone number
  const cleanPhoneNumber = (phone: string) => {
    if (!phone) return '';
    return phone.replace(/^\+91/, '').replace(/^91/, '').trim();
  };



  const handleSave = async () => {
    // Format validation — required fields first, then optional-only-if-provided
    if (!/^\d{10}$/.test(contactNo.trim())) {
      showToast('Contact number must be exactly 10 digits.', 'warning');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      showToast('Please enter a valid email address.', 'warning');
      return;
    }
    if (!gstin.trim()) {
      showToast('GSTIN is required.', 'warning');
      return;
    }
    if (gstin.trim().length !== 15) {
      showToast('GSTIN must be exactly 15 characters.', 'warning');
      return;
    }
    if (!aadhaar.trim()) {
      showToast('Aadhaar is required.', 'warning');
      return;
    }
    if (!/^\d{12}$/.test(aadhaar.trim())) {
      showToast('Aadhaar must be exactly 12 digits.', 'warning');
      return;
    }
    if (!address.trim()) {
      showToast('Address is required.', 'warning');
      return;
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      showToast('Pincode must be exactly 6 digits.', 'warning');
      return;
    }

    setSaving(true);
    try {
      if (!branchId) {
        showToast('Branch not found. Please try again.', 'error');
        return;
      }

      // Update the first branch
      await BranchRepository.update(branchId, {
        name: businessName.trim(),
        ownerName: ownerName.trim() || undefined,
        address: address.trim(),
        gstin: gstin.trim(),
        state: state.trim() || undefined,
        pinCode: pincode.trim() || undefined,
        aadhaar: aadhaar.trim() || undefined,
        businessType: businessType || undefined,
        shopLogo: shopLogoUri || undefined,
        ownerPhoto: ownerPhotoUri || undefined,
      });

      showToast('Profile completed successfully!', 'success');
      setTimeout(() => router.back(), 800);
    } catch (error) {
      console.error('Failed to save profile:', error);
      const humanizedError = humanizeError(error);
      showToast(humanizedError, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

  const handleSelectType = (type: string) => {
    setBusinessType(type);
    setModalVisible(false);
  };

  // Handle picking shop logo from gallery
  const handlePickShopLogoFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets.length > 0) {
      setShopLogoUri(result.assets[0].uri);
    }
  };

  // Handle taking shop logo photo with camera
  const handleTakeShopLogoPhoto = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets.length > 0) {
      setShopLogoUri(result.assets[0].uri);
    }
  };

  // Show shop logo attachment options
  const handleAttachShopLogo = () => {
    Alert.alert(
      'Attach Shop Logo',
      'Choose source',
      [
        {
          text: 'Camera',
          onPress: handleTakeShopLogoPhoto,
        },
        {
          text: 'Gallery',
          onPress: handlePickShopLogoFromGallery,
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  // Handle picking owner photo from gallery
  const handlePickOwnerPhotoFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets.length > 0) {
      setOwnerPhotoUri(result.assets[0].uri);
    }
  };

  // Handle taking owner photo with camera
  const handleTakeOwnerPhoto = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets.length > 0) {
      setOwnerPhotoUri(result.assets[0].uri);
    }
  };

  // Show owner photo attachment options
  const handleAttachOwnerPhoto = () => {
    Alert.alert(
      'Attach Owner Photo',
      'Choose source',
      [
        {
          text: 'Camera',
          onPress: handleTakeOwnerPhoto,
        },
        {
          text: 'Gallery',
          onPress: handlePickOwnerPhotoFromGallery,
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  // View image in modal
  const handleViewImage = (uri: string) => {
    setSelectedImageUri(uri);
    setImageModalVisible(true);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1C1C1E" />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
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
          <Text style={styles.headerTitle}>Complete Profile</Text>
          <View style={styles.backButton} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Business Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>BUSINESS NAME*</Text>
            <View style={styles.inputWrapper}>
              <Feather name="home" size={20} color="#888" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Royal Jewellers"
                placeholderTextColor="#ccc"
                value={businessName}
                onChangeText={setBusinessName}
              />
            </View>
          </View>

          {/* Owner Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>OWNER NAME*</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="Owner Name"
                placeholderTextColor="#ccc"
                value={ownerName}
                onChangeText={setOwnerName}
              />
            </View>
          </View>

          {/* Contact No. */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>CONTACT NO.*</Text>
            <PhoneInput
              value={contactNo}
              onChangeText={(text) => {
                const numericText = text.replace(/[^0-9]/g, '').slice(0, 10);
                setContactNo(numericText);
              }}
              placeholder="9876543210"
            />
          </View>

          {/* Email ID */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>EMAIL ID</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="email@example.com"
                placeholderTextColor="#ccc"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
          </View>

          {/* GSTIN */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>GSTIN*</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="GSTIN (15 characters)"
                placeholderTextColor="#ccc"
                value={gstin}
                onChangeText={setGstin}
                maxLength={15}
                autoCapitalize="characters"
              />
            </View>
          </View>

          {/* Aadhaar */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>AADHAAR*</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="Aadhaar (12 digits)"
                placeholderTextColor="#ccc"
                keyboardType="number-pad"
                value={aadhaar}
                onChangeText={setAadhaar}
                maxLength={12}
              />
            </View>
          </View>

          {/* Address */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>ADDRESS*</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="Address"
                placeholderTextColor="#ccc"
                value={address}
                onChangeText={setAddress}
              />
            </View>
          </View>

          {/* Pincode and State Row */}
          <View style={styles.row}>
            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>PINCODE</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Pincode"
                  placeholderTextColor="#ccc"
                  keyboardType="number-pad"
                  value={pincode}
                  onChangeText={setPincode}
                  maxLength={6}
                />
              </View>
            </View>

            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>STATE</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.textInput}
                  placeholder="State"
                  placeholderTextColor="#ccc"
                  value={state}
                  onChangeText={setState}
                />
              </View>
            </View>
          </View>

          {/* Business Type */}
          <SelectField
            label="BUSINESS TYPE"
            value={businessType}
            onPress={() => setModalVisible(true)}
            placeholder="Select business type"
          />

          <View style={{ marginTop: 20 }} />

          {/* Attach Shop Logo */}
          {shopLogoUri ? (
            <View style={styles.imagePreviewContainer}>
              <TouchableOpacity 
                style={styles.imagePreview}
                onPress={() => handleViewImage(shopLogoUri)}
              >
                <Image source={{ uri: shopLogoUri }} style={styles.previewImage} />
                <View style={styles.imagePreviewOverlay}>
                  <Feather name="eye" size={24} color="#fff" />
                </View>
              </TouchableOpacity>
              <View style={styles.imageActions}>
                <Text style={styles.imageLabel}>Shop Logo</Text>
                <TouchableOpacity onPress={() => setShopLogoUri('')}>
                  <Feather name="trash-2" size={20} color="#FF3B30" />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.attachButton} onPress={handleAttachShopLogo}>
              <Feather name="camera" size={20} color="#666" />
              <Text style={styles.attachButtonText}>Attach Shop Logo</Text>
            </TouchableOpacity>
          )}

          {/* Attach Owner Photo */}
          {ownerPhotoUri ? (
            <View style={styles.imagePreviewContainer}>
              <TouchableOpacity 
                style={styles.imagePreview}
                onPress={() => handleViewImage(ownerPhotoUri)}
              >
                <Image source={{ uri: ownerPhotoUri }} style={styles.previewImage} />
                <View style={styles.imagePreviewOverlay}>
                  <Feather name="eye" size={24} color="#fff" />
                </View>
              </TouchableOpacity>
              <View style={styles.imageActions}>
                <Text style={styles.imageLabel}>Owner Photo</Text>
                <TouchableOpacity onPress={() => setOwnerPhotoUri('')}>
                  <Feather name="trash-2" size={20} color="#FF3B30" />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.attachButton} onPress={handleAttachOwnerPhoto}>
              <Feather name="camera" size={20} color="#666" />
              <Text style={styles.attachButtonText}>Attach Owner Photo</Text>
            </TouchableOpacity>
          )}

          {/* Save and Cancel Buttons */}
          <View style={styles.buttonRow}>
            <View style={styles.buttonHalf}>
              <PrimaryButton
                title={saving ? 'Saving...' : 'Save'}
                onPress={handleSave}
                variant="primary"
                disabled={saving || !canSave}
              />
            </View>
            <View style={styles.buttonHalf}>
              <PrimaryButton
                title="Cancel"
                onPress={handleCancel}
                variant="secondary"
                disabled={saving}
              />
            </View>
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>

        {/* Business Type Bottom Sheet */}
        <BottomSheet
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          title="Select Business Type"
          options={businessTypes}
          selectedValue={businessType}
          onSelect={handleSelectType}
        />

        {/* Image Preview Modal */}
        <Modal
          visible={imageModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setImageModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity 
              style={styles.modalCloseArea}
              activeOpacity={1}
              onPress={() => setImageModalVisible(false)}
            >
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setImageModalVisible(false)}>
                  <Feather name="x" size={28} color="#fff" />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
            <Image 
              source={{ uri: selectedImageUri }} 
              style={styles.modalImage}
              resizeMode="contain"
            />
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
  },
  inputIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#000',
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 0,
  },
  halfWidth: {
    flex: 1,
  },
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    height: 56,
    backgroundColor: '#fff',
    marginBottom: 20,
    gap: 8,
  },
  attachButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    paddingBottom: 32, // Add extra space to avoid overlap with bottom nav
  },
  buttonHalf: {
    flex: 1,
  },
  bottomSpacer: {
    height: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  imagePreviewContainer: {
    marginBottom: 20,
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f5f5f5',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  imagePreviewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  imageLabel: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
  },
  modalCloseArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
  },
  modalImage: {
    width: '100%',
    height: '80%',
  },
});
