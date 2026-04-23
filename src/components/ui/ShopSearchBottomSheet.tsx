import { Feather } from '@expo/vector-icons';
import React from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Branch } from '../../middleware/types';

interface ShopSearchBottomSheetProps {
  visible: boolean;
  searchQuery: string;
  onSearchChange: (text: string) => void;
  shops: Branch[];
  filteredShops: Branch[];
  onClose: () => void;
  onSelectShop: (shop: Branch) => void;
  onAddShop: () => void;
  searchInputRef?: React.RefObject<TextInput | null>;
}

export default function ShopSearchBottomSheet({
  visible,
  searchQuery,
  onSearchChange,
  filteredShops,
  onClose,
  onSelectShop,
  onAddShop,
  searchInputRef,
}: ShopSearchBottomSheetProps) {
  const insets = useSafeAreaInsets();

  const handleSelectShop = (shop: Branch) => {
    onSelectShop(shop);
    onClose();
  };

  const handleClose = () => {
    if (searchInputRef && searchInputRef.current) searchInputRef.current.blur();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={styles.container}>
          <StatusBar barStyle="dark-content" />

          {/* Header with Back Button and Search */}
          <View style={styles.headerContainer}>
            <TouchableOpacity onPress={handleClose} style={styles.backBtn}>
              <Feather name="arrow-left" size={24} color="#000" />
            </TouchableOpacity>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <Feather name="search" size={20} color="#999" />
              <TextInput
                ref={searchInputRef}
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={(text) => {
                  onSearchChange(text);
                  if (searchInputRef && searchInputRef.current && visible) {
                    setTimeout(() => {
                      searchInputRef.current?.focus();
                    }, 10);
                  }
                }}
                placeholder="Search shop here"
                placeholderTextColor="#999"
              />
            </View>
          </View>

          {/* Shops List */}
          <FlatList
            data={filteredShops}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.shopCard}
                onPress={() => handleSelectShop(item)}
              >
                <View style={styles.shopInfo}>
                  <Text style={styles.shopName}>{item.name}</Text>
                </View>
                <Text style={styles.shopPhone}>{item.gstin || 'No GSTIN'}</Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id}
            scrollEnabled={true}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No shops found</Text>
              </View>
            }
          />

          {/* Add Shop Button */}
          <View style={[styles.buttonContainer, { paddingBottom: 16 + insets.bottom }]}>
            <TouchableOpacity
              style={styles.addShopButton}
              onPress={onAddShop}
            >
              <Feather name="plus" size={20} color="#fff" />
              <Text style={styles.addShopText}>Add Shop</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backBtn: {
    padding: 8,
    marginRight: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    height: 40,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    marginLeft: 8,
  },
  shopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  shopInfo: {
    flex: 1,
  },
  shopName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
  },
  shopPhone: {
    fontSize: 14,
    color: '#666',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  buttonContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  addShopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  addShopText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
