import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AddPartnerBottomSheet, { AddPartnerFormData } from '../components/ui/AddPartnerBottomSheet';
import BottomSheet from '../components/ui/BottomSheet';
import InfoMessage from '../components/ui/InfoMessage';
import InputField from '../components/ui/InputField';
import PrimaryButton from '../components/ui/PrimaryButton';
import SelectField from '../components/ui/SelectField';
import { useDatabase } from '../context/DatabaseContext';
import { useToast } from '../context/ToastContext';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { DocumentRepository } from '../middleware/repositories/DocumentRepository';
import { apiService } from '../services/apiService';
import { databaseService } from '../services/databaseService';
import { humanizeError } from '../utils/errorHandler';

interface Partner {
  id: string;
  name: string;
  contact: string;
  share: string;
}

const invitePartners = async (partners: Partner[], businessId: number) => {
  for (const partner of partners) {
    try {
      const inviteResult = await apiService.inviteUser(
        partner.name,
        partner.contact,
        businessId
      );

      if (inviteResult.data?.invite_id) {
        // Temporary: Auto-accept invitation until notification mechanism is implemented
        await apiService.acceptInvite(inviteResult.data.invite_id);
      } else if (inviteResult.error) {
        console.error(`[SetupBusiness] Failed to invite partner ${partner.name}:`, inviteResult.error);
      }
    } catch (error) {
      console.error(`[SetupBusiness] Error processing partner ${partner.name}:`, error);
    }
  }
};

export default function SetupBusinessScreen() {
  const { initializeDatabase } = useDatabase();
  const { showToast } = useToast();
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [partnerModalVisible, setPartnerModalVisible] = useState(false);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [shopLogoUri, setShopLogoUri] = useState('');

  const businessTypes = [
    'Jeweller (Retail)',
    'Gold Trader (Wholesale)',
    'Silver Merchant',
    'Manufacturer',
    'Other',
  ];

  const isFormValid =
    businessName.trim().length > 0 &&
    ownerName.trim().length > 0 &&
    businessType.length > 0;

  const handleSelectType = (type: string) => {
    setBusinessType(type);
    setModalVisible(false);
  };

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

  const handleAttachShopLogo = () => {
    Alert.alert('Attach Shop Logo', 'Choose source', [
      { text: 'Camera', onPress: handleTakeShopLogoPhoto },
      { text: 'Gallery', onPress: handlePickShopLogoFromGallery },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleContinue = async () => {
    setLoading(true);
    try {
      // Create user profile on backend
      const userResult = await apiService.createUser(ownerName.trim());
      if (userResult.error) {
        throw new Error(userResult.error);
      }

      // Create business and provision Turso database
      const bizResult = await apiService.createBusiness(
        businessName.trim(),
        businessType
      );
      if (bizResult.error) {
        throw new Error(bizResult.error);
      }

      const businessId = bizResult.data?.business?.id;
      const dbName = bizResult.data?.business?.db_name;

      // Invite partner after creating the business so that if user cancles creating business we should not invite partner
      if (businessId && partners.length > 0) {
        await invitePartners(partners, businessId);
      }

      if (dbName) {
        await initializeDatabase(dbName);

        // Create default branch/shop after database initialization
        if (databaseService.isInitialized()) {
          try {
            const newBranch = await BranchRepository.create({
              name: businessName.trim(),
              address: '',
              gstin: '',
              ownerName: ownerName.trim(),
              state: '',
              pinCode: '',
              syncStatus: 'pending',
            });
            if (shopLogoUri && newBranch?.id) {
              const fileName = shopLogoUri.split('/').pop() || 'shop_logo.jpg';
              await DocumentRepository.uploadBranchLogo(newBranch.id, shopLogoUri, fileName);
            }
          } catch {
            // Don't throw error - continue to dashboard even if branch creation fails
          }
        }
      }

      showToast('Business setup complete!', 'success');
      router.replace('/dashboard');
    } catch (err: any) {
      const humanizedError = humanizeError(err, { endpoint: 'create-business' });
      showToast(humanizedError, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePartnerSave = (formData: AddPartnerFormData) => {
    const newPartner: Partner = {
      id: Date.now().toString(),
      name: formData.name.trim(),
      contact: formData.contactNo.trim(),
      share: formData.partnerShare.trim(),
    };
    setPartners([...partners, newPartner]);
    setPartnerModalVisible(false);
  };

  const handleDeletePartner = (id: string) => {
    setPartners(partners.filter(p => p.id !== id));
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.contentContainer}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.inner}>
            <View>
              <Text style={styles.title}>Set Up Your Business</Text>
              <Text style={styles.subtitle}>
                Tell us about your jewellery business.
              </Text>

              <View style={styles.formContainer}>
                <InputField
                  label="Business Name"
                  value={businessName}
                  onChangeText={setBusinessName}
                  placeholder="e.g. Royal Jewellers"
                  icon={<Feather name="briefcase" size={20} color="#666" />}
                />

                <InputField
                  label="Owner Name"
                  value={ownerName}
                  onChangeText={setOwnerName}
                  placeholder="Your full name"
                  icon={<Feather name="user" size={20} color="#666" />}
                />

                <SelectField
                  label="Business Type"
                  value={businessType}
                  placeholder="Select type"
                  onPress={() => setModalVisible(true)}
                />

                <TouchableOpacity style={styles.logoPickerBox} onPress={handleAttachShopLogo} activeOpacity={0.7}>
                  {shopLogoUri ? (
                    <>
                      <Image source={{ uri: shopLogoUri }} style={styles.logoPreview} />
                      <View style={styles.logoPreviewTextRow}>
                        <Text style={styles.logoPickerLabel}>Shop Logo</Text>
                        <TouchableOpacity onPress={() => setShopLogoUri('')}>
                          <Feather name="trash-2" size={16} color="#FF4444" />
                        </TouchableOpacity>
                      </View>
                    </>
                  ) : (
                    <>
                      <Feather name="camera" size={24} color="#999" />
                      <Text style={styles.logoPickerLabel}>Add Shop Logo (optional)</Text>
                    </>
                  )}
                </TouchableOpacity>

                <InfoMessage message="You can change these details later in Settings." />

                <TouchableWithoutFeedback onPress={() => setPartnerModalVisible(true)}>
                  <View style={styles.addPartnerButton}>
                    <Feather name="plus" size={20} color="#666" />
                    <Text style={styles.addPartnerText}>Add Business Partner</Text>
                  </View>
                </TouchableWithoutFeedback>

                {/* Display Partners */}
                {partners.map((partner) => (
                  <View key={partner.id} style={styles.partnerCard}>
                    <View style={styles.partnerInfo}>
                      <Text style={styles.partnerName}>{partner.name}</Text>
                      <View style={styles.partnerContactRow}>
                        <Feather name="phone" size={16} color="#999" />
                        <Text style={styles.partnerContactText}>{partner.contact}</Text>
                      </View>
                    </View>
                    <View style={styles.partnerRight}>
                      {partner.share ? (
                        <View style={styles.shareContainer}>
                          <Feather name="pie-chart" size={20} color="#4A9FFF" />
                          <Text style={styles.shareText}>{partner.share}%</Text>
                        </View>
                      ) : null}
                      <TouchableOpacity onPress={() => handleDeletePartner(partner.id)}>
                        <Feather name="trash-2" size={20} color="#FF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.footer}>
              <PrimaryButton
                title={loading ? 'Setting up...' : 'Continue'}
                onPress={handleContinue}
                disabled={!isFormValid || loading}
              />
            </View>
          </View>
        </TouchableWithoutFeedback>

        <BottomSheet
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          title="Select Business Type"
          options={businessTypes}
          selectedValue={businessType}
          onSelect={handleSelectType}
        />

        <AddPartnerBottomSheet
          visible={partnerModalVisible}
          onClose={() => setPartnerModalVisible(false)}
          onSave={handlePartnerSave}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  contentContainer: {
    flex: 1,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 24,
    justifyContent: 'flex-start',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
    marginBottom: 20,
    lineHeight: 22,
  },
  formContainer: {
    gap: 20,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: 24,
  },
  addPartnerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  addPartnerText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  partnerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 16,
  },
  partnerInfo: {
    flex: 1,
  },
  partnerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 6,
  },
  partnerContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  partnerContactText: {
    fontSize: 14,
    color: '#999',
  },
  partnerRight: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
  },
  shareContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shareText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  logoPickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderStyle: 'dashed',
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
  },
  logoPreview: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  logoPreviewTextRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoPickerLabel: {
    fontSize: 15,
    color: '#666',
  },
});
