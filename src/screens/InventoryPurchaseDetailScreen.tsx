import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { DocumentRepository } from '../middleware/repositories/DocumentRepository';
import { databaseService } from '../services/databaseService';
import { getRateForPurity } from '../services/rateService'; // async — uses live DB rate
import { formatCurrency } from '../utils/currency';

const goldIcon = require('../../assets/gold-bars.png');
const silverIcon = require('../../assets/silver-bars.png');

export default function InventoryPurchaseDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { assetId } = useLocalSearchParams<{ assetId?: string }>();

  const [loading, setLoading] = useState(true);
  const [asset, setAsset] = useState<any>(null);
  const [branch, setBranch] = useState<any>(null);
  const [branchLogoUri, setBranchLogoUri] = useState<string | null>(null);
  const [seller, setSeller] = useState<any>(null);
  const [billNumber, setBillNumber] = useState<string | null>(null);
  const [billDate, setBillDate] = useState<string | null>(null);
  const [computedRatePerGram, setComputedRatePerGram] = useState<number>(0);

  useEffect(() => {
    if (!assetId || !databaseService.isInitialized()) {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const rows = await databaseService.query(
          `SELECT
            a.*,
            bi.bill_id,
            b.bill_type, b.bill_number, b.created_at as bill_date,
            c.name as customer_name, c.phone as customer_phone,
            c.gov_id as customer_gstin, c.address as customer_address,
            br.id as branch_id, br.name as branch_name, br.address as branch_address, br.GSTIN as branch_gstin
          FROM assets a
          LEFT JOIN bill_items bi ON bi.asset_id = a.id
          LEFT JOIN bills b ON b.id = bi.bill_id
          LEFT JOIN customer c ON c.id = b.customer_id
          LEFT JOIN branch br ON br.id = b.branch_id
          WHERE a.id = ?`,
          [assetId]
        );

        if (rows.length > 0) {
          const row = rows[0];
          setAsset(row);
          setBillNumber(row.bill_number || null);
          setBillDate(row.bill_date || row.created_at || null);

          if (row.customer_name) {
            setSeller({
              name: row.customer_name,
              phone: row.customer_phone,
              gstin: row.customer_gstin,
              address: row.customer_address,
            });
          }

          if (row.branch_name) {
            setBranch({
              name: row.branch_name,
              address: row.branch_address,
              gstin: row.branch_gstin,
            });
            if (row.branch_id) {
              const logoUri = await DocumentRepository.retrieveBranchLogo(row.branch_id);
              setBranchLogoUri(logoUri);
            }
          }
        }

        // Fallback: load first active branch
        if (!rows[0]?.branch_name) {
          const branches = await databaseService.query(
            "SELECT id, name, address, GSTIN FROM branch WHERE branch_status = 'active' ORDER BY name LIMIT 1"
          );
          if (branches.length > 0) {
            setBranch({
              name: branches[0].name,
              address: branches[0].address,
              gstin: branches[0].GSTIN,
            });
            if (branches[0].id) {
              const logoUri = await DocumentRepository.retrieveBranchLogo(branches[0].id);
              setBranchLogoUri(logoUri);
            }
          }
        }
      } catch (err) {
        console.error('[PurchaseDetail] load error', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [assetId]);

  // Compute purity-adjusted live rate once asset is available
  useEffect(() => {
    if (!asset) return;
    const t = String(asset.type || '').toLowerCase();
    const p = asset.purity || 'N/A';
    getRateForPurity(t, p).then(setComputedRatePerGram);
  }, [asset]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E0A844" />
        </View>
      </SafeAreaView>
    );
  }

  if (!asset) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <BackButton onPress={() => router.back()} />
          <Text style={styles.headerTitle}>Purchase Details</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <Text style={{ color: '#999', fontSize: 15 }}>Entry not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const type = String(asset.type || '').toLowerCase();
  const purity = asset.purity || 'N/A';
  const weight = Number(asset.weight) || 0;
  const value = Number(asset.value) || 0;
  const ratePerGram = computedRatePerGram;
  const costPerGram = ratePerGram > 0 ? ratePerGram : (weight > 0 ? value / weight : 0);
  const totalAmount = ratePerGram > 0 && weight > 0 ? ratePerGram * weight : value;
  const typeName = type.charAt(0).toUpperCase() + type.slice(1);
  const metalIcon = type === 'gold' ? goldIcon : silverIcon;

  const formattedDate = billDate
    ? new Date(billDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

  const supplierName = seller?.name || 'Unknown Supplier';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Purchase Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Branch / Merchant Card */}
        {branch && (
          <MerchantCard
            name={branch.name}
            address={branch.address || ''}
            gstin={branch.gstin || ''}
            logoUri={branchLogoUri ?? undefined}
          />
        )}

        {/* Invoice Header */}
        <View style={styles.invoiceHeader}>
          <View style={styles.invoiceHeaderLeft}>
            <Text style={styles.supplierName}>{supplierName}</Text>
            {billNumber && (
              <Text style={styles.invoiceNumber}>{billNumber}</Text>
            )}
          </View>
          <View style={styles.invoiceHeaderRight}>
            <Text style={styles.invoiceDate}>{formattedDate}</Text>
            <View style={styles.purchaseBadge}>
              <Text style={styles.purchaseBadgeText}>Purchase</Text>
            </View>
          </View>
        </View>

        {/* Supplier Details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Supplier Details</Text>
          {seller ? (
            <>
              {seller.phone && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Contact No.</Text>
                  <Text style={styles.infoValue}>{seller.phone}</Text>
                </View>
              )}
              {seller.gstin && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>GSTIN</Text>
                  <Text style={styles.infoValue}>{seller.gstin}</Text>
                </View>
              )}
              {seller.address && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Address</Text>
                  <Text style={[styles.infoValue, { flex: 1, textAlign: 'right' }]}>{seller.address}</Text>
                </View>
              )}
            </>
          ) : (
            <Text style={styles.noInfoText}>No supplier details available</Text>
          )}
        </View>

        {/* Purchase Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Item Details</Text>

          <View style={styles.itemRow}>
            <View style={styles.itemLeft}>
              <Image source={metalIcon} style={styles.itemIcon} resizeMode="contain" />
              <View>
                <Text style={styles.itemName}>{typeName}</Text>
                {purity !== 'N/A' && <Text style={styles.itemPurity}>{purity}</Text>}
              </View>
            </View>
            <View style={styles.itemRight}>
              {weight > 0 && (
                <Text style={styles.itemWeight}>
                  {weight >= 1000 ? `${(weight / 1000).toFixed(2)}kg` : `${weight.toFixed(2)}g`}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.divider} />

          {costPerGram > 0 && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Rate</Text>
              <Text style={styles.infoValue}>₹{Math.round(costPerGram).toLocaleString('en-IN')}/g</Text>
            </View>
          )}

          {weight > 0 && costPerGram > 0 && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Weight</Text>
              <Text style={styles.infoValue}>
                {weight >= 1000 ? `${(weight / 1000).toFixed(2)}kg` : `${weight.toFixed(2)}g`}
              </Text>
            </View>
          )}

          <View style={[styles.infoRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Metal Total</Text>
            <Text style={styles.totalValue}>₹{formatCurrency(totalAmount, 2)}</Text>
          </View>
        </View>

        {/* Amount Summary */}
        <View style={styles.amountSummaryCard}>
          <View style={styles.amountRow}>
            <Text style={styles.amountLabel}>Metal Value</Text>
            <Text style={styles.amountValue}>₹{formatCurrency(totalAmount, 2)}</Text>
          </View>
          <View style={[styles.amountRow, styles.grandTotalRow]}>
            <Text style={styles.grandTotalLabel}>Total Amount</Text>
            <Text style={styles.grandTotalValue}>₹{formatCurrency(totalAmount, 2)}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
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
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 20,
  },

  // Invoice header
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    marginTop: 4,
  },
  invoiceHeaderLeft: {
    flex: 1,
  },
  invoiceHeaderRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  supplierName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  invoiceNumber: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  invoiceDate: {
    fontSize: 13,
    color: '#666',
  },
  purchaseBadge: {
    backgroundColor: '#E8F5E9',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  purchaseBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E7D32',
  },

  // Cards
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },

  // Item row
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  itemIcon: {
    width: 36,
    height: 36,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  itemPurity: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  itemWeight: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
  },
  divider: {
    height: 1,
    backgroundColor: '#F5F5F5',
    marginBottom: 12,
  },

  // Info rows
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  infoLabel: {
    fontSize: 14,
    color: '#666',
  },
  infoValue: {
    fontSize: 14,
    color: '#000',
    fontWeight: '500',
  },

  // Total row
  totalRow: {
    backgroundColor: '#FFF9E6',
    paddingHorizontal: 12,
    marginHorizontal: -12,
    marginTop: 8,
    borderRadius: 8,
    borderBottomWidth: 0,
  },
  totalLabel: {
    fontSize: 15,
    color: '#000',
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 16,
    color: '#E0A844',
    fontWeight: '700',
  },

  // Amount summary
  amountSummaryCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  amountLabel: {
    fontSize: 14,
    color: '#666',
  },
  amountValue: {
    fontSize: 14,
    color: '#000',
    fontWeight: '500',
  },
  grandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    marginTop: 8,
    paddingTop: 16,
  },
  grandTotalLabel: {
    fontSize: 16,
    color: '#000',
    fontWeight: '700',
  },
  grandTotalValue: {
    fontSize: 18,
    color: '#E0A844',
    fontWeight: '700',
  },

  noInfoText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
});
