import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import { DocumentRepository } from '../middleware/repositories/DocumentRepository';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import auth from '@react-native-firebase/auth';
import {
  Alert,
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import MerchantCard from '../components/ui/MerchantCard';
import PrimaryButton from '../components/ui/PrimaryButton';
import ShareLinkModal from '../components/ui/ShareLinkModal';
import SuccessScreen from './SuccessScreen';
import { apiService } from '../services/apiService';
import { useInvoiceDownload } from '../hooks';
import { formatDate, safeParseFloat, formatCurrency, formatWeight } from '../utils/paymentCalculations';
import { humanizeError, sanitizeErrorMessage } from '../utils/errorHandler';

interface BillSummaryScreenProps {
  billType?: string;
  branch?: any;
  customer?: any;
  billItems?: any[];
  itemsTotal?: number;
  gstAmount?: number;
  totalPayable?: number;
  paymentDetails?: any;
  invoiceNumber?: string;
  title?: string;
  billDate?: string;
  readOnly?: boolean;
  onBack: () => void;
  onSave: (docs: any[]) => Promise<string | void>;
  onNavigateToDashboard?: () => void;
  attachedDocuments?: any[];
  billId?: string;
}

export default function BillSummaryScreen({
  billType,
  branch,
  customer,
  billItems = [],
  itemsTotal = 0,
  gstAmount = 0,
  totalPayable = 0,
  paymentDetails,
  invoiceNumber = '',
  title,
  billDate,
  readOnly = false,
  onBack,
  onSave,
  onNavigateToDashboard,
  attachedDocuments: initialDocuments = [],
  billId,
}: BillSummaryScreenProps) {
  const insets = useSafeAreaInsets();
  const [attachedDocuments, setAttachedDocuments] = useState<any[]>(initialDocuments);
  
  // Update state if initialDocuments changes (e.g. when loaded asynchronously)
  useEffect(() => {
    if (initialDocuments && initialDocuments.length > 0) {
      setAttachedDocuments(initialDocuments);
    }
  }, [initialDocuments]);

  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [selectedDocumentUri, setSelectedDocumentUri] = useState<string>('');
  const [createdBy, setCreatedBy] = useState<string>('User');
  const { downloadInvoice, downloadingId, shareInvoice, sharingId, shareModalData, dismissShareModal } = useInvoiceDownload();

  const invoiceDate = billDate ? formatDate(new Date(billDate)) : formatDate(new Date());

  // Fetch owner name and business ID from backend API
  useEffect(() => {
    const fetchOwnerName = async () => {
      try {
        const { data, error } = await apiService.getUser();
        if (!error && data?.user_details?.name) {
          setCreatedBy(data.user_details.name);
        }
        if (error) {
          // Fallback to current user if owner name not available
          const currentUser = auth().currentUser;
          if (currentUser) {
            const userName = currentUser.displayName || 'Current User';
            setCreatedBy(userName);
          }
        }
      } catch (err) {
        console.error('Error fetching owner name:', err);
        // Fallback to current user on error
        const currentUser = auth().currentUser;
        if (currentUser) {
          const userName = currentUser.displayName || 'Current User';
          setCreatedBy(userName);
        }
      }
    };
    fetchOwnerName();
  }, []);

  // Sum makingCharges directly from each item (matches modal logic exactly)
  const makingCharges = billItems.reduce((sum, item) => sum + safeParseFloat(item.makingCharges), 0);

  const totalDiscount = billItems.reduce(
    (sum, item) => sum + safeParseFloat(item.discount),
    0
  );

  // Amount received (total payable minus due payment, never negative)
  const amountReceived =
    paymentDetails && typeof totalPayable === 'number'
      ? Math.max(0, totalPayable - (paymentDetails.duePayment || 0))
      : 0;

  // Handle picking image from gallery
  const handlePickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      const fileName = asset.uri.split('/').pop() || 'document.jpg';
      setAttachedDocuments([
        ...attachedDocuments,
        {
          id: Date.now().toString(),
          uri: asset.uri,
          name: fileName,
          type: 'image',
          isNew: true,
        },
      ]);
    }
  };

  // Handle taking photo with camera
  const handleTakePhoto = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      const fileName = asset.uri.split('/').pop() || 'document.jpg';
      setAttachedDocuments([
        ...attachedDocuments,
        {
          id: Date.now().toString(),
          uri: asset.uri,
          name: fileName,
          type: 'image',
          isNew: true,
        },
      ]);
    }
  };

  // Show attachment options
  const handleAttachDocument = () => {
    Alert.alert(
      'Attach Document',
      'Choose source',
      [
        {
          text: 'Camera',
          onPress: handleTakePhoto,
        },
        {
          text: 'Gallery',
          onPress: handlePickFromGallery,
        },
        {
          text: 'Cancel',
          onPress: () => {},
          style: 'cancel',
        },
      ]
    );
  };

  // Remove attached document
  const handleRemoveDocument = (documentId: string) => {
    setAttachedDocuments(attachedDocuments.filter(doc => doc.id !== documentId));
  };

  // View attached document
  const handleViewDocument = (uri: string) => {
    setSelectedDocumentUri(uri);
    setShowDocumentModal(true);
  };

  // Open document externally — use Vercel blob URL if available, else in-app viewer
  const handleOpenDocument = async (remoteUrl: string | null | undefined, localUri: string) => {
    try {
      if (remoteUrl) {
        console.log('[BillSummaryScreen] opening document remote URL:', remoteUrl);
        await Linking.openURL(remoteUrl);
      } else {
        // Not yet synced to remote — fall back to in-app viewer
        console.log('[BillSummaryScreen] no remote URL yet, opening in-app viewer');
        setSelectedDocumentUri(localUri);
        setShowDocumentModal(true);
      }
    } catch (err: any) {
      console.error('[BillSummaryScreen] handleOpenDocument error:', err);
      Alert.alert('Error', `Could not open document:\n${err?.message ?? 'Unknown error'}`);
    }
  };

  const [showSuccessScreen, setShowSuccessScreen] = useState(false);
  const [savedInvoiceNumber, setSavedInvoiceNumber] = useState('');
  const [savedBillId, setSavedBillId] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveBill = async () => {
    if (isSaving) return;
    // console.log('[BillSummaryScreen] Save button clicked');
    setIsSaving(true);

    try {
      // Call onSave to save bill to database/backend
      const newBillId = await onSave(attachedDocuments);
      if (newBillId) setSavedBillId(newBillId);

      // Handle documents for existing bills (when billId is passed as prop)
      // New bills handle documents in their respective parent screens (UnifiedCreateBillScreen)
      if (billId && attachedDocuments.length > 0) {
        for (const doc of attachedDocuments) {
          // Only upload if it's a new document
          if (doc.isNew) {
            await DocumentRepository.uploadBillDocument(billId, doc.uri, doc.name);
          }
        }
      }
      // console.log('[BillSummaryScreen] Bill saved successfully');

      // After successful save, mark documents as no longer new to prevent duplicates if user resaves
      setAttachedDocuments(prev => prev.map(d => ({ ...d, isNew: false })));

      // Use the invoice number passed from parent
      setSavedInvoiceNumber(invoiceNumber);

      // Show success screen
      setShowSuccessScreen(true);
    } catch (err) {
      console.error('[BillSummaryScreen] Failed to save bill:', err);
      const friendlyMessage = sanitizeErrorMessage(humanizeError(err));
      Alert.alert('Couldn’t save bill', friendlyMessage);
    } finally {
      setIsSaving(false);
    }
  };

  if (showSuccessScreen) {
    return (
      <SuccessScreen
        invoiceNumber={savedInvoiceNumber}
        customerName={customer?.name || 'Customer'}
        totalAmount={totalPayable}
        billId={savedBillId ?? billId}
        onDone={() => {
          // console.log('[BillSummaryScreen] Success screen - Done clicked');
          setShowSuccessScreen(false);
          if (onNavigateToDashboard) {
            onNavigateToDashboard();
          }
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton onPress={onBack} />
        <Text style={styles.headerTitle}>{title || 'Bill Summary'}</Text>
        {billId ? (
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.downloadBtn}
              onPress={() => shareInvoice(billId)}
              disabled={sharingId === billId}
            >
              {sharingId === billId
                ? <ActivityIndicator size="small" color="#000" />
                : <Feather name="share-2" size={22} color="#000" />}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.downloadBtn}
              onPress={() => downloadInvoice(billId)}
              disabled={downloadingId === billId}
            >
              {downloadingId === billId
                ? <ActivityIndicator size="small" color="#000" />
                : <Feather name="download" size={22} color="#000" />}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.downloadBtn} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Merchant Card */}
        {branch && (
          <MerchantCard
            name={branch.name}
            address={[branch.address, branch.state, branch.pinCode].filter(Boolean).join(', ')}
            gstin={branch.gstin}
            logoUri={branch.logoUri}
            onPress={() => {}}
          />
        )}

        {/* Invoice Details - Gray Block */}
        <View style={styles.invoiceDetailsBlock}>
          <View style={styles.invoiceMetaRow}>
            <Text style={styles.invoiceLabel}>Invoice number: {invoiceNumber}</Text>
          </View>
          <View style={styles.invoiceMetaRow}>
            <Text style={styles.invoiceLabel}>Created by: {createdBy}</Text>
          </View>
          <View style={styles.customerDateRow}>
            <View style={styles.customerColumn}>
              <Text style={styles.fieldLabel}>Customer</Text>
              <Text style={styles.fieldValue}>{customer?.name || 'Walk-in Customer'}</Text>
            </View>
            <View style={styles.dateColumn}>
              <Text style={styles.fieldLabel}>Date</Text>
              <Text style={styles.fieldValue}>{invoiceDate}</Text>
            </View>
          </View>
        </View>

        {/* Bill Items */}
        {billItems.map((item, index) => (
          <View key={item.id} style={styles.itemContainer}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemName}>
                {item.name} ({item.purity})
              </Text>
              <Text style={styles.itemAmount}>
                ₹{formatCurrency(item.price)}
              </Text>
            </View>
            <Text style={styles.itemWeight}>Net Wt: {item.weight}g</Text>
          </View>
        ))}

        {/* Making Charges & Discount */}
        <View style={styles.chargesContainer}>
          <View style={styles.chargeRow}>
            <Text style={styles.chargeLabel}>Making Charges</Text>
            <Text style={styles.chargeAmount}>
              ₹{formatCurrency(makingCharges)}
            </Text>
          </View>
          <View style={styles.chargeRow}>
            <Text style={styles.chargeLabel}>Discount</Text>
            <Text style={styles.chargeAmount}>
              ₹{formatCurrency(totalDiscount)}
            </Text>
          </View>
        </View>

        {/* Subtotal & GST */}
        <View style={styles.subtotalContainer}>
          <View style={styles.subtotalRow}>
            <Text style={styles.subtotalLabel}>Subtotal</Text>
            <Text style={styles.subtotalAmount}>
              ₹{formatCurrency(itemsTotal)}
            </Text>
          </View>
          <View style={styles.subtotalRow}>
            <Text style={styles.subtotalLabel}>GST (3%)</Text>
            <Text style={styles.subtotalAmount}>
              ₹{formatCurrency(gstAmount)}
            </Text>
          </View>
        </View>

        {/* Final Amount */}
        <View style={styles.finalAmountContainer}>
          <Text style={styles.finalAmountLabel}>Final Amount</Text>
          <Text style={styles.finalAmountValue}>
            ₹{formatCurrency(totalPayable)}
          </Text>
        </View>

        {/* Payment Details */}
        {paymentDetails && (
          <View style={styles.paymentDetailsBlock}>
            <Text style={styles.paymentDetailsTitle}>PAYMENT DETAILS</Text>
            <View style={styles.amountReceivedRow}>
              <Text style={styles.amountReceivedLabel}>Amount Received</Text>
              <Text style={styles.amountReceivedValue}>
                ₹{formatCurrency(amountReceived)}
              </Text>
            </View>
            <View style={styles.paymentBreakdownCard}>
              <View style={styles.paymentMethodsContainer}>
              {/* B2B: Metal weight rows */}
              {billType === 'B2B' && paymentDetails.goldWeight > 0 && (
                <View style={styles.paymentMethodRow}>
                  <Text style={styles.paymentMethodLabel}>GOLD ({paymentDetails.goldPurity})</Text>
                  <Text style={styles.paymentMethodAmount}>
                    {formatWeight(paymentDetails.goldWeight)}
                    {paymentDetails.goldRatePerGram && safeParseFloat(paymentDetails.goldRatePerGram) > 0
                      ? ` @ ₹${formatCurrency(safeParseFloat(paymentDetails.goldRatePerGram))}/g`
                      : ''}
                  </Text>
                </View>
              )}
              {billType === 'B2B' && paymentDetails.silverWeight > 0 && (
                <View style={styles.paymentMethodRow}>
                  <Text style={styles.paymentMethodLabel}>SILVER ({paymentDetails.silverPurity})</Text>
                  <Text style={styles.paymentMethodAmount}>
                    {formatWeight(paymentDetails.silverWeight)}
                    {paymentDetails.silverRatePerGram && safeParseFloat(paymentDetails.silverRatePerGram) > 0
                      ? ` @ ₹${formatCurrency(safeParseFloat(paymentDetails.silverRatePerGram))}/g`
                      : ''}
                  </Text>
                </View>
              )}
              {billType === 'B2B' && paymentDetails.diamondWeight > 0 && (
                <View style={styles.paymentMethodRow}>
                  <Text style={styles.paymentMethodLabel}>DIAMOND</Text>
                  <Text style={styles.paymentMethodAmount}>
                    {formatWeight(paymentDetails.diamondWeight)}
                    {paymentDetails.diamondRatePerGram && safeParseFloat(paymentDetails.diamondRatePerGram) > 0
                      ? ` @ ₹${formatCurrency(safeParseFloat(paymentDetails.diamondRatePerGram))}/g`
                      : ''}
                  </Text>
                </View>
              )}

              {/* B2C: Gold/Silver as rupee values */}
              {billType !== 'B2B' && paymentDetails.gold > 0 && (
                <View style={styles.paymentMethodRow}>
                  <Text style={styles.paymentMethodLabel}>GOLD</Text>
                  <Text style={styles.paymentMethodAmount}>
                    ₹{formatCurrency(paymentDetails.gold)}
                  </Text>
                </View>
              )}
              {billType !== 'B2B' && paymentDetails.silver > 0 && (
                <View style={styles.paymentMethodRow}>
                  <Text style={styles.paymentMethodLabel}>SILVER</Text>
                  <Text style={styles.paymentMethodAmount}>
                    ₹{formatCurrency(paymentDetails.silver)}
                  </Text>
                </View>
              )}

              {/* Both B2B and B2C: Cash and Bank */}
              {paymentDetails.cash > 0 && (
                <View style={styles.paymentMethodRow}>
                  <Text style={styles.paymentMethodLabel}>CASH</Text>
                  <Text style={styles.paymentMethodAmount}>
                    ₹{formatCurrency(paymentDetails.cash)}
                  </Text>
                </View>
              )}
              {paymentDetails.bank > 0 && (
                <View style={styles.paymentMethodRow}>
                  <Text style={styles.paymentMethodLabel}>BANK TRANSFER</Text>
                  <Text style={styles.paymentMethodAmount}>
                    ₹{formatCurrency(paymentDetails.bank)}
                  </Text>
                </View>
              )}

              {/* Due Payment */}
              {paymentDetails.duePayment > 0 && (
                <View style={styles.duePaymentRow}>
                  <Text style={styles.duePaymentLabel}>
                    DUE {paymentDetails.dueReturnDate ? `(${paymentDetails.dueReturnDate})` : ''}
                  </Text>
                  <Text style={styles.duePaymentAmount}>
                    ₹{formatCurrency(paymentDetails.duePayment)}
                  </Text>
                </View>
              )}
              </View>
            </View>
          </View>
        )}

        {/* Attach Documents - Show button if no documents, otherwise show document previews */}
        {attachedDocuments.length === 0 ? (
          !readOnly && (
            <TouchableOpacity
              style={styles.attachButton}
              onPress={handleAttachDocument}
            >
              <Feather name="camera" size={18} color="#666" />
              <Text style={styles.attachButtonText}>
                Attach Supported Documents (Optional)
              </Text>
            </TouchableOpacity>
          )
        ) : (
          <View style={styles.attachedDocumentsContainer}>
            {attachedDocuments.map((doc) => (
              <View key={doc.id} style={styles.documentPreviewCard}>
                <TouchableOpacity
                  style={styles.viewIconButton}
                  onPress={() => handleViewDocument(doc.uri)}
                >
                  <Feather name="eye" size={20} color="#666" />
                </TouchableOpacity>
                <View style={styles.documentIconContainer}>
                  <Feather name="file-text" size={24} color="#666" />
                </View>
                <Text style={styles.documentFileName} numberOfLines={1}>
                  {doc.name}
                </Text>
                {readOnly ? (
                  <TouchableOpacity
                    style={styles.closeButton}
                    onPress={() => handleOpenDocument(doc.remoteUrl, doc.uri)}
                  >
                    <Feather name="download" size={20} color="#666" />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.closeButton}
                    onPress={() => handleRemoveDocument(doc.id)}
                  >
                    <Feather name="x" size={20} color="#666" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Footer */}
      {!readOnly && (
        <View style={styles.footer}>
          <PrimaryButton
            title="Save Bill & Record Payment"
            onPress={handleSaveBill}
            loading={isSaving}
            disabled={isSaving}
          />
        </View>
      )}

      {/* Invoice Share Modal */}
      <ShareLinkModal data={shareModalData} onDismiss={dismissShareModal} />

      {/* Document Viewer Modal */}
      <Modal
        visible={showDocumentModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDocumentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowDocumentModal(false)}
            >
              <Feather name="x" size={28} color="#fff" />
            </TouchableOpacity>
            {selectedDocumentUri ? (
              <Image
                source={{ uri: selectedDocumentUri }}
                style={styles.fullScreenImage}
                resizeMode="contain"
              />
            ) : null}
          </View>
        </View>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
  },
  downloadBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  scrollContent: {
    padding: 20,
    paddingTop: 10,
  },

  // Invoice Details Block - Gray Background
  invoiceDetailsBlock: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  invoiceMetaRow: {
    marginBottom: 4,
  },
  invoiceLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    lineHeight: 18,
  },
  customerDateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 16,
  },
  customerColumn: {
    flex: 1,
  },
  dateColumn: {
    alignItems: 'flex-end',
    flex: 1,
  },
  fieldLabel: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 4,
  },
  fieldValue: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000',
    textAlign: 'left',
  },

  // Bill Items
  itemContainer: {
    marginBottom: 16,
    marginLeft:16
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    marginRight: 16,
    gap: 8,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    flex: 1,
  },
  itemAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    textAlign: 'right',
    minWidth: 80,
  },
  itemWeight: {
    fontSize: 12,
    color: '#9CA3AF',
  },

  // Charges Container
  chargesContainer: {
    marginTop: 4,
    marginBottom: 20,
    marginLeft: 2,
    marginRight: 16,
  },
  chargeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginLeft: 16,
    marginRight: 4,
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  chargeLabel: {
    fontSize: 14,
    fontWeight: '400',
    color: '#000',
    flex: 1,
  },
  chargeAmount: {
    fontSize: 14,
    fontWeight: '400',
    color: '#000',
    textAlign: 'right',
    minWidth: 80,
  },

  // Subtotal Container
  subtotalContainer: {
    marginBottom: 16,
    marginLeft: 2,
    marginRight: 16,
  },
  subtotalRow: {
    marginLeft: 16,
    marginRight: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  subtotalLabel: {
    fontSize: 14,
    color: '#6B7280',
    flex: 1,
  },
  subtotalAmount: {
    fontSize: 14,
    color: '#000',
    fontWeight: '400',
    textAlign: 'right',
    minWidth: 80,
  },

  // Final Amount Container
  finalAmountContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    marginLeft: 16,
    marginRight: 16,
    gap: 8,
  },
  finalAmountLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    flex: 1,
  },
  finalAmountValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#E0A844',
    textAlign: 'right',
    minWidth: 100,
  },

  // Payment Details Block
  paymentDetailsBlock: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    // marginLeft: 16,
    // marginRight: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  paymentDetailsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  amountReceivedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    // gap: 4,
  },
  amountReceivedLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    // flex: 1,
  },
  amountReceivedValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    // textAlign: 'right',
    // minWidth: 80,
  },
  paymentBreakdownCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    // marginLeft: 16,
    // marginRight: 16,
  },
  paymentMethodsContainer: {
    gap: 0,
  },
  paymentMethodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    // gap: 8,
  },
  paymentMethodLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    // flex: 1,
  },
  paymentMethodAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    // textAlign: 'right',
    // minWidth: 100,
  },
  duePaymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    // gap: 8,
  },
  duePaymentLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
    flex: 1,
  },
  duePaymentAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
    textAlign: 'right',
    minWidth: 100,
  },

  // Attach Button
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingVertical: 14,
    marginBottom: 20,
    gap: 8,
  },
  attachButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '400',
  },

  // Attached Documents Container
  attachedDocumentsContainer: {
    marginBottom: 20,
    marginLeft: 16,
    marginRight: 16,
  },
  documentPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 12,
  },
  viewIconButton: {
    padding: 4,
  },
  documentIconContainer: {
    padding: 4,
  },
  documentFileName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '400',
    color: '#000',
  },
  closeButton: {
    padding: 4,
  },

  // Footer
  footer: {
    padding: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f5f5f5',
  },

  // Document Viewer Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 20,
  },
  fullScreenImage: {
    width: '100%',
    height: '100%',
  },
});
