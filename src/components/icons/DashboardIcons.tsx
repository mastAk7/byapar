import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

export function ReceiptDollarNavIcon({ color }: { color: string }) {
  return (
    <View style={styles.receiptContainer}>
      <MaterialCommunityIcons name="receipt-outline" size={24} color={color} />
      <Text style={[styles.receiptDollar, { color }]} allowFontScaling={false}>
        $
      </Text>
    </View>
  );
}

export function CalculatorActionIcon() {
  return <MaterialCommunityIcons name="calculator-variant-outline" size={22} color="#000" />;
}

export function LiveRateActionIcon() {
  // Custom icon to match the screenshot: bars + line + dots
  return (
    <View style={styles.liveRateWrap}>
      <View style={styles.liveRateBars}>
        <View style={[styles.liveRateBar, { height: 6 }]} />
        <View style={[styles.liveRateBar, { height: 12 }]} />
        <View style={[styles.liveRateBar, { height: 9 }]} />
      </View>

      <View style={styles.liveRateLine}>
        <View style={[styles.liveRateDot, { left: 1, top: 9 }]} />
        <View style={[styles.liveRateDot, { left: 8, top: 5 }]} />
        <View style={[styles.liveRateDot, { left: 15, top: 7 }]} />

        <View style={[styles.liveRateSeg, { left: 3, top: 10, width: 6, transform: [{ rotate: '-25deg' }] }]} />
        <View style={[styles.liveRateSeg, { left: 10, top: 7, width: 6, transform: [{ rotate: '15deg' }] }]} />
      </View>
    </View>
  );
}

export function CashInventoryIcon() {
  // Screenshot style: green outlined square + banknote mark
  return (
    <View style={styles.cashOuter}>
      <View style={styles.cashInner}>
        <View style={styles.cashDot} />
        <View style={styles.cashDash} />
      </View>
    </View>
  );
}

export function OtherInventoryIcon() {
  // Screenshot style: blue cube outline
  return <MaterialCommunityIcons name="cube-outline" size={22} color="#2563EB" />;
}

const styles = StyleSheet.create({
  receiptContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  receiptDollar: {
    position: 'absolute',
    top: 6,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '800',
    includeFontPadding: false,
  },

  liveRateWrap: {
    width: 22,
    height: 22,
    position: 'relative',
  },
  liveRateBars: {
    position: 'absolute',
    left: 0,
    bottom: 2,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  liveRateBar: {
    width: 4,
    backgroundColor: '#000',
    borderRadius: 1,
  },
  liveRateLine: {
    position: 'absolute',
    left: 6,
    top: 1,
    width: 18,
    height: 18,
  },
  liveRateDot: {
    position: 'absolute',
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#000',
  },
  liveRateSeg: {
    position: 'absolute',
    height: 2,
    backgroundColor: '#000',
    borderRadius: 1,
  },

  cashOuter: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashInner: {
    width: 16,
    height: 12,
    borderWidth: 2,
    borderColor: '#16A34A',
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  cashDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#16A34A',
  },
  cashDash: {
    width: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#16A34A',
  },
});

