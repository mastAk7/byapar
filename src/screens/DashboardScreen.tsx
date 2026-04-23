import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Modal,
    Platform,
  RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
  Text,
  TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AddBranchBottomSheet, { type BranchFormData } from '../components/ui/AddBranchBottomSheet';
import BranchesBottomSheet from '../components/ui/BranchesBottomSheet';
import type { Branch } from '../components/ui/BranchesBottomSheet';
import InventoryCard from '../components/ui/InventoryCard';
import PaymentCard from '../components/ui/PaymentCard';
import SectionHeader from '../components/ui/SectionHeader';
import {
  CalculatorActionIcon,
  CashInventoryIcon,
  LiveRateActionIcon,
  OtherInventoryIcon,
} from '../components/icons/DashboardIcons';
import BottomNav from '../components/ui/BottomNav';
import { useDatabase } from '../context/DatabaseContext';
import { useToast } from '../context/ToastContext';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { DocumentRepository } from '../middleware/repositories/DocumentRepository';
import { DashboardRepository } from '../middleware/repositories/DashboardRepository';
import type { DashboardSummary } from '../middleware/types';
import { apiService } from '../services/apiService';
import { authService } from '../services/authService';
import { databaseService } from '../services/databaseService';
import * as ImagePicker from 'expo-image-picker';
import { clearRateCache, fetchAndSaveRatesFromBackend } from '../services/rateService';
import { formatWeightDisplay } from '../utils/paymentCalculations';
import { humanizeError } from '../utils/errorHandler';

// Custom Icon Components matching the image
// Diamond icon matching BranchesBottomSheet style
const LogoDiamond = () => (
  <View style={styles.logoDiamond} />
);

const GoldIcon = () => (
  <Image
    source={require('../../assets/gold-bars.png')}
    style={styles.goldBarsIcon}
    resizeMode="contain"
  />
);

const SilverIcon = () => (
  <Image
    source={require('../../assets/silver-bars.png')}
    style={styles.goldBarsIcon}
    resizeMode="contain"
  />
);


export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isInitialized, syncStatus, sync } = useDatabase();
  const { showToast } = useToast();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [branchesModalVisible, setBranchesModalVisible] = useState(false);
  const [addShopsModalVisible, setAddShopsModalVisible] = useState(false);
  const [businessName, setBusinessName] = useState('Your Business');
  const [userInitials, setUserInitials] = useState('U');
  const [greeting, setGreeting] = useState('Good day');
  const [shopLogoUri, setShopLogoUri] = useState<string | null>(null);
  const avatarRef = useRef<View>(null);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
    }, [])
  );

  // Generate initials from name and surname
  const generateInitials = (fullName: string): string => {
    if (!fullName || fullName.trim() === '') return 'U';
    
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 2) {
      // If surname is available, use first letter of name and first letter of surname
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    // If only name is available, use first letter only
    return parts[0][0].toUpperCase();
  };

  // Get time-based greeting
  const getGreeting = (): string => {
    const hour = new Date().getHours();
    
    if (hour >= 5 && hour < 12) {
      return 'Good morning';
    } else if (hour >= 12 && hour < 17) {
      return 'Good afternoon';
    } else if (hour >= 17 && hour < 21) {
      return 'Good evening';
    } else {
      return 'Good night';
    }
  };

  // Load user and business details
  const loadUserDetails = useCallback(async () => {
    try {
      // Get user and business data from backend
      const { data, error } = await apiService.getUser();
      
      if (!error && data) {
        // Set owner name
        if (data.user_details?.name) {
          const ownerFullName = data.user_details.name;
          const initials = generateInitials(ownerFullName);
          setUserInitials(initials);
        }
        
        // Set business name from associated businesses
        if (data.associated_businesses && data.associated_businesses.length > 0) {
          const business = data.associated_businesses[0];
          if (business.name) {
            setBusinessName(business.name);
          }
        }
      }
    } catch {
      // console.error('Failed to load user details:', error);
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!databaseService.isInitialized()) return;
    try {
      const [data, branchData] = await Promise.all([
        DashboardRepository.getSummary(),
        BranchRepository.getActive(),
      ]);
      setSummary(data);
      const mappedBranches = await Promise.all(
        branchData.map(async (b) => ({
          id: b.id,
          name: b.name,
          address: b.address,
          gstin: b.gstin,
          logoUri: (await DocumentRepository.retrieveBranchLogo(b.id)) ?? undefined,
        }))
      );
      setBranches(mappedBranches);
      const activeBranch = selectedBranch ?? (mappedBranches.length > 0 ? mappedBranches[0] : null);
      if (mappedBranches.length > 0 && !selectedBranch) {
        setSelectedBranch(mappedBranches[0]);
      }
      if (activeBranch) {
        const logoUri = await DocumentRepository.retrieveBranchLogo(activeBranch.id);
        setShopLogoUri(logoUri);
      }
    } catch {
      // console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadUserDetails();
    if (isInitialized) {
      loadDashboardData();
    } else {
      setLoading(false);
    }
    // Update greeting based on current time
    setGreeting(getGreeting());
  }, [isInitialized, loadDashboardData, loadUserDetails]);

  // Reload when sync completes
  useEffect(() => {
    if (syncStatus === 'synced') {
      loadDashboardData();
    }
  }, [syncStatus, loadDashboardData]);

  useEffect(() => {
    if (selectedBranch) {
      DocumentRepository.retrieveBranchLogo(selectedBranch.id).then(setShopLogoUri);
    }
  }, [selectedBranch]);

  const onRefresh = () => {
    setRefreshing(true);
    setGreeting(getGreeting()); // Update greeting on refresh
    loadDashboardData();
  };

  const handlePickLogoFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0 && selectedBranch) {
      const uri = result.assets[0].uri;
      const fileName = uri.split('/').pop() || 'shop_logo.jpg';
      await DocumentRepository.uploadBranchLogo(selectedBranch.id, uri, fileName);
      setShopLogoUri(uri);
    }
  };

  const handleTakeLogoPhoto = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0 && selectedBranch) {
      const uri = result.assets[0].uri;
      const fileName = uri.split('/').pop() || 'shop_logo.jpg';
      await DocumentRepository.uploadBranchLogo(selectedBranch.id, uri, fileName);
      setShopLogoUri(uri);
    }
  };

  const handleEditLogo = () => {
    Alert.alert('Edit Shop Logo', 'Choose source', [
      { text: 'Camera', onPress: handleTakeLogoPhoto },
      { text: 'Gallery', onPress: handlePickLogoFromGallery },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleAddShop = async (shopData: BranchFormData) => {
    if (!databaseService.isInitialized()) {
      showToast('Database is not ready. Please try again later.', 'error');
      return;
    }
    try {
      await BranchRepository.create({
        name: shopData.shopName.trim(),
        address: shopData.address?.trim() || '',
        gstin: shopData.gstin?.trim() || '',
        ownerName: '',
        state: '',
        pinCode: '',
        syncStatus: 'pending',
      });
      setAddShopsModalVisible(false);
      showToast('Shop added successfully!', 'success');
      await loadDashboardData();
    } catch (error) {
      const humanizedError = humanizeError(error);
      showToast(humanizedError, 'error');
    }
  };

  const handleSync = async () => {
    try {
      await sync();
      await loadDashboardData();
    } catch {
      // console.error('Manual sync failed:', error);
    }
  };

  const handleFetchRates = async () => {
    setDropdownVisible(false);
    try {
      showToast('Fetching rates…', 'info');
      const success = await fetchAndSaveRatesFromBackend();
      if (success) {
        showToast('Rates updated successfully', 'success');
      } else {
        showToast('Failed to fetch rates. Check your connection.', 'error');
      }
      await loadDashboardData();
    } catch (err: any) {
      showToast('Failed to fetch rates: ' + (err?.message || 'unknown error'), 'error');
    }
  };

  // Check if profile is complete — only required for the single default branch
  const checkProfileCompletion = useCallback(async (): Promise<boolean> => {
    try {
      const branchData = await BranchRepository.getAll();
      // If multiple branches exist, no profile completion check needed
      if (branchData.length !== 1) return true;
      const firstBranch = branchData[0];
      if (!firstBranch.address?.trim() || !firstBranch.aadhaar?.trim() || !firstBranch.gstin?.trim()) {
        return false;
      }
      return true;
    } catch {
      return true; // If there's an error, don't block navigation
    }
  }, []);

  const handleResetDatabase = () => {
    setDropdownVisible(false);
    Alert.alert(
      'Reset Database',
      'This will delete all local data and restore from the remote database. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await databaseService.clearAllLocalData();
              await clearRateCache();
              showToast('Database reset. Please complete your profile.', 'success');
              router.replace('/complete-profile');
            } catch (error) {
              showToast('Reset failed. Please try again.', 'error');
            }
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    setDropdownVisible(false);
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await authService.signOut();
              showToast('Signed out successfully', 'success');
              router.replace('/');
            } catch (error) {
              // console.error('[DashboardScreen] Sign out failed:', error);
              const humanizedError = humanizeError(error);
              showToast(humanizedError, 'error');
            }
          },
        },
      ]
    );
  };

  const handleAvatarPress = () => {
    setDropdownVisible(!dropdownVisible);
  };

  const formatCurrency = (amount: number, unit: 'L' | 'k' | '') => {
    if (unit === 'L') {
      return `₹${(amount / 100000).toFixed(2)}L`;
    }
    if (unit === 'k') {
      return `₹${(amount / 1000).toFixed(0)}k`;
    }
    return `₹${amount.toLocaleString()}`;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E0A844" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* New Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleAvatarPress}
            style={styles.avatarButton}
            ref={avatarRef}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{userInitials}</Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.brandTitle}>Byapar</Text>
          <TouchableOpacity 
            style={styles.notificationButton}
            onPress={() => router.push('/notifications')}
          >
            <Feather name="bell" size={24} color="#000" />
          </TouchableOpacity>
        </View>

        {/* Greeting with Icon */}
        <TouchableOpacity 
          style={styles.greetingContainer}
          onPress={async () => {
            const isComplete = await checkProfileCompletion();
            if (!isComplete) {
              router.push('/complete-profile');
            } else {
              setBranchesModalVisible(true);
            }
          }}
        >
          <TouchableOpacity style={styles.greetingIconContainer} onPress={handleEditLogo} activeOpacity={0.8}>
            {shopLogoUri ? (
              <Image source={{ uri: shopLogoUri }} style={styles.shopLogoImage} />
            ) : (
              <LogoDiamond />
            )}
          </TouchableOpacity>
          <View style={styles.greetingTextContainer}>
            <Text style={styles.greetingText}>{greeting},</Text>
            <Text style={styles.businessNameText}>{selectedBranch?.name ?? businessName}</Text>
          </View>
          <TouchableOpacity onPress={handleEditLogo} style={styles.editLogoButton}>
            <Feather name="edit-2" size={14} color="#999" />
          </TouchableOpacity>
        </TouchableOpacity>

        {/* Calculator and Live Rate Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.actionButton}>
            <CalculatorActionIcon />
            <Text style={styles.actionButtonText}>Calculator</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <LiveRateActionIcon />
            <Text style={styles.actionButtonText}>Live Rate</Text>
          </TouchableOpacity>
        </View>

        {/* Inventory Section */}
        <View style={styles.section}>
          <SectionHeader title="Inventory" linkText="View details" onLinkPress={() => router.push('/inventory')} />

          <View style={styles.gridContainer}>
            <InventoryCard
              icon={<GoldIcon />}
              label="Gold"
              value={summary ? formatWeightDisplay(summary.inventory.gold.weight) : "1,240g"}
              backgroundColor="#FFFBE6"
              onPress={() => router.push({ pathname: '/inventory', params: { filter: 'gold' } } as any)}
            />
            <InventoryCard
              icon={<SilverIcon />}
              label="Silver"
              value={summary ? formatWeightDisplay(summary.inventory.silver.weight) : "4.5kg"}
              backgroundColor="#F3F4F6"
              onPress={() => router.push({ pathname: '/inventory', params: { filter: 'silver' } } as any)}
            />
            <InventoryCard
              icon={<CashInventoryIcon />}
              label="Cash"
              value={summary ? formatCurrency(summary.inventory.cash, 'L') : "₹8.2L"}
              backgroundColor="#ECFDF5"
            />
            <InventoryCard
              icon={<OtherInventoryIcon />}
              label="Other"
              value={summary ? `${summary.inventory.otherItems} items` : "12 items"}
              backgroundColor="#EFF6FF"
            />
          </View>
        </View>

        {/* Pending Payments Section */}
        <View style={styles.section}>
          <SectionHeader title="Pending Payments" linkText="View all" onLinkPress={() => router.push('/pending-payments')} />

          <View style={styles.paymentRow}>
            <PaymentCard
              icon={<Feather name="arrow-down-left" size={16} color="#E0A844" />}
              label="To Receive"
              value={summary ? formatCurrency(summary.payments.toReceive, 'L') : "₹1.45L"}
              variant="dark"
              showBackground={true}
            />
            <PaymentCard
              icon={<Feather name="arrow-up-right" size={16} color="#EF4444" />}
              label="To Pay"
              value={summary ? formatCurrency(summary.payments.toPay, 'k') : "₹85k"}
              variant="light"
            />
          </View>
        </View>

        <View style={{ height: 100 + insets.bottom }} />
      </ScrollView>

      {/* Dropdown Menu */}
      <Modal
        visible={dropdownVisible}
        transparent
        animationType="none"
        onRequestClose={() => setDropdownVisible(false)}
      >
        <TouchableOpacity
          style={styles.dropdownOverlay}
          onPress={() => setDropdownVisible(false)}
          activeOpacity={1}
        >
          <View style={styles.dropdownMenu}>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={handleSync}
            >
              <Feather name="refresh-cw" size={18} color="#333" />
              <Text style={styles.dropdownItemTextSync}>
                {syncStatus === 'syncing' ? 'Syncing…' : 'Sync now'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={handleFetchRates}
            >
              <Feather name="trending-up" size={18} color="#333" />
              <Text style={styles.dropdownItemTextSync}>Fetch Rates</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={handleResetDatabase}
            >
              <Feather name="trash-2" size={18} color="#EF4444" />
              <Text style={styles.dropdownItemText}>Reset Database</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={handleSignOut}
            >
              <Feather name="log-out" size={18} color="#EF4444" />
              <Text style={styles.dropdownItemText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Branches Bottom Sheet Modal */}
      <BranchesBottomSheet
        visible={branchesModalVisible}
        branches={branches}
        onClose={() => setBranchesModalVisible(false)}
        onSelectBranch={(branch) => {
          setSelectedBranch(branch);
        }}
        onAddShop={() => {
          setBranchesModalVisible(false);
          setAddShopsModalVisible(true);
        }}
      />

      {/* Add Branch Bottom Sheet Modal */}
      <AddBranchBottomSheet
        visible={addShopsModalVisible}
        onClose={() => setAddShopsModalVisible(false)}
        onAddBranch={handleAddShop}
      />

      <BottomNav activeTab="Home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarButton: {
    padding: 4,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
    textAlign: 'center',
  },
  notificationButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 20,
    padding: 16,
    borderRadius: 16,
  },
  greetingIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: '#1A1A1A',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  logoDiamond: {
    width: 16,
    height: 16,
    backgroundColor: '#E0A844',
    transform: [{ rotate: '45deg' }],
  },
  shopLogoImage: {
    width: 48,
    height: 48,
    borderRadius: 18,
  },
  editLogoButton: {
    padding: 6,
  },
  goldBarsIcon: {
    width: 30,
    height: 30,
  },
  greetingTextContainer: {
    flex: 1,
  },
  greetingText: {
    fontSize: 14,
    color: '#999',
    marginBottom: 2,
  },
  businessNameText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 24,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    paddingVertical: 14,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
  },
  section: {
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  paymentRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dropdownOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    paddingTop: Platform.OS === 'android' ? 70 : 70,
  },
  dropdownMenu: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 70 : 70,
    left: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingVertical: 4,
    minWidth: 150,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  dropdownItemText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#EF4444',
  },
  dropdownItemTextSync: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
});
