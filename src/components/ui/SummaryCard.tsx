import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatCurrency } from '../../utils/currency';

interface SummaryCardProps {
  itemsTotal: number;
  gstAmount: number;
  totalPayable: number;
  gstPercentage?: number;
}

export default function SummaryCard({
  itemsTotal,
  gstAmount,
  totalPayable,
  gstPercentage = 3,
}: SummaryCardProps) {
  return (
    <View style={styles.summaryCard}>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Items Total</Text>
        <Text style={styles.summaryValue}>₹{formatCurrency(itemsTotal, 2)}</Text>
      </View>
      <View style={[styles.summaryRow, { marginBottom: 16 }]}>
        <Text style={styles.summaryLabel}>GST ({gstPercentage}%)</Text>
        <Text style={styles.summaryValue}>₹{formatCurrency(gstAmount, 2)}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.summaryRow}>
        <Text style={styles.totalLabel}>Total Payable</Text>
        <Text style={styles.totalValue}>₹{formatCurrency(totalPayable, 2)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    backgroundColor: '#FAFAFA',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
  },
  summaryValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 12,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#E0A844',
  },
});
