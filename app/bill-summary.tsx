import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import BillSummaryScreen from '../src/screens/BillSummaryScreen';
import { BillingRepository } from '../src/middleware/repositories/BillingRepository';

export default function BillSummaryRoute() {
  const { billId, fromSales } = useLocalSearchParams<{ billId?: string; fromSales?: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (billId) {
      (async () => {
        try {
          const details = await BillingRepository.getById(billId);
          setData(details);
        } catch (err) {
          console.error('[BillSummaryRoute] failed to load bill', err);
        } finally {
          setLoading(false);
        }
      })();
    } else {
      setLoading(false);
    }
  }, [billId]);

  if (loading) {
    return <ActivityIndicator style={{ flex: 1 }} size="large" color="#E0A844" />;
  }

  if (!data) {
    return <View style={{ flex: 1 }} />;
  }

  const {
    bill,
    branch,
    customer,
    items,
    itemsTotal,
    gstAmount,
    totalPayable,
    paymentDetails,
    documents,
  } = data;

  // Map raw asset rows to the shape BillSummaryScreen expects
  const mappedItems = (items || []).map((asset: any) => ({
    id: asset.id,
    name: asset.name || asset.type,
    purity: asset.purity || '',
    price: asset.value || 0,
    weight: asset.weight || 0,
    makingCharges: asset.making || 0,
    discount: asset.discount || 0,
  }));

  return (
    <BillSummaryScreen
      billType={bill.billType === 'b2b' ? 'B2B' : 'B2C'}
      branch={branch}
      customer={customer}
      billItems={mappedItems}
      itemsTotal={itemsTotal}
      gstAmount={gstAmount}
      totalPayable={totalPayable}
      paymentDetails={paymentDetails}
      attachedDocuments={documents}
      invoiceNumber={bill.billNumber || ''}
      billId={bill.id}
      billDate={bill.createdAt}
      readOnly={fromSales === '1'}
      title={fromSales === '1' ? 'Sale Summary' : undefined}
      onBack={() => router.back()}
      onSave={() => Promise.resolve()}
    />
  );
}
