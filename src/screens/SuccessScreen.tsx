import { Feather } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import {
    ActivityIndicator,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ShareLinkModal from '../components/ui/ShareLinkModal';
import { useInvoiceDownload } from '../hooks';
import { formatCurrency } from '../utils/currency';
import PrimaryButton from '../components/ui/PrimaryButton';

interface SuccessScreenProps {
  invoiceNumber?: string;
  customerName?: string;
  totalAmount?: number;
  billId?: string;
  onDone: () => void;
}

export default function SuccessScreen({
  invoiceNumber = 'INV-2026-001234',
  customerName = 'Anjali Sharma',
  totalAmount = 183546,
  billId,
  onDone,
}: SuccessScreenProps) {
  const { downloadInvoice, downloadingId, shareInvoice, sharingId, shareModalData, dismissShareModal } = useInvoiceDownload();

  useEffect(() => {
    // Optional: Auto-navigate after 2 seconds
    // const timer = setTimeout(onDone, 2000);
    // return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.content}>
        {/* Success Icon */}
        <View style={styles.iconContainer}>
          <View style={styles.checkmarkCircle}>
            <Feather name="check" size={64} color="#fff" strokeWidth={3} />
          </View>
        </View>

        {/* Success Message */}
        <Text style={styles.successTitle}>Bill Created Successfully!</Text>
        <Text style={styles.successMessage}>
          Your bill has been saved and payment recorded
        </Text>

        {/* Details Section */}
        <View style={styles.detailsBox}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Invoice Number</Text>
            <Text style={styles.detailValue}>{invoiceNumber}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Customer Name</Text>
            <Text style={styles.detailValue}>{customerName}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Total Amount</Text>
            <Text style={styles.detailValueAmount}>
              ₹{formatCurrency(totalAmount)}
            </Text>
          </View>
        </View>

        {/* Additional Info */}
        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Feather name="download" size={18} color="#4CAF50" />
            <Text style={styles.infoText}>Bill will be sent to your number</Text>
          </View>
          <View style={styles.infoRow}>
            <Feather name="send" size={18} color="#4CAF50" />
            <Text style={styles.infoText}>Confirmation sent to customer</Text>
          </View>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        {billId && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => shareInvoice(billId)}
              disabled={sharingId === billId}
            >
              {sharingId === billId
                ? <ActivityIndicator size="small" color="#000" />
                : <Feather name="share-2" size={20} color="#000" />}
              <Text style={styles.actionBtnText}>Share</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => downloadInvoice(billId)}
              disabled={downloadingId === billId}
            >
              {downloadingId === billId
                ? <ActivityIndicator size="small" color="#000" />
                : <Feather name="download" size={20} color="#000" />}
              <Text style={styles.actionBtnText}>Download</Text>
            </TouchableOpacity>
          </View>
        )}
        <PrimaryButton
          title="Done"
          onPress={onDone}
        />
      </View>

      <ShareLinkModal data={shareModalData} onDismiss={dismissShareModal} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },

  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },

  // Icon
  iconContainer: {
    marginBottom: 32,
  },
  checkmarkCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Text
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
  },

  // Details Box
  detailsBox: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 16,
    width: '100%',
    marginBottom: 24,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  detailLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  detailValueAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#D4A574',
  },
  divider: {
    height: 1,
    backgroundColor: '#f0f0f0',
  },

  // Info Box
  infoBox: {
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoText: {
    fontSize: 13,
    color: '#2E7D32',
    flex: 1,
  },

  // Footer
  footer: {
    padding: 20,
    gap: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f5f5f5',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  actionBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
  },
});
