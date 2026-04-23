import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface MerchantCardProps {
  name: string;
  address: string;
  gstin: string;
  logoUri?: string;
  onPress?: () => void;
}

export default function MerchantCard({
  name,
  address,
  gstin,
  logoUri,
  onPress,
}: MerchantCardProps) {
  return (
    <TouchableOpacity
      style={styles.merchantCard}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.merchantLogo}>
        {logoUri ? (
          <Image source={{ uri: logoUri }} style={styles.logoImage} />
        ) : (
          <View style={styles.logoDiamond} />
        )}
      </View>
      <View style={styles.merchantInfo}>
        <Text style={styles.merchantName}>{name}</Text>
        <Text style={styles.merchantAddress}>{address}</Text>
        {gstin && <Text style={styles.merchantGstin}>GSTIN : {gstin}</Text>}
      </View>
      <Feather name="chevron-down" size={20} color="#999" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  merchantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 16,
    marginBottom: 20,
    backgroundColor: '#fff',
  },
  merchantLogo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logoDiamond: {
    width: 16,
    height: 16,
    backgroundColor: '#E0A844',
    transform: [{ rotate: '45deg' }],
  },
  logoImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  merchantInfo: {
    flex: 1,
  },
  merchantName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
    marginBottom: 2,
  },
  merchantAddress: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  merchantGstin: {
    fontSize: 11,
    color: '#888',
  },
});
