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
import { Customer } from '../../middleware/types';

interface CustomerSearchBottomSheetProps {
  visible: boolean;
  searchQuery: string;
  onSearchChange: (text: string) => void;
  customers: Customer[];
  filteredCustomers: Customer[];
  onClose: () => void;
  onSelectCustomer: (customer: Customer) => void;
  onAddCustomer: () => void;
  onEditCustomer?: (customer: Customer) => void;
  searchPlaceholder?: string;
  addButtonLabel?: string;
  filterType?: 'customer' | 'wholesaler';
  searchInputRef?: React.RefObject<TextInput>;
}

export default function CustomerSearchBottomSheet({
  visible,
  searchQuery,
  onSearchChange,
  filteredCustomers,
  onClose,
  onSelectCustomer,
  onAddCustomer,
  onEditCustomer,
  searchPlaceholder = 'Search customer here',
  addButtonLabel = 'Add Customer',
  filterType,
  searchInputRef,
}: CustomerSearchBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const displayedCustomers = filterType
    ? filteredCustomers.filter((c) => c.type === filterType)
    : filteredCustomers;


  const handleSelectCustomer = (customer: Customer) => {
    onSelectCustomer(customer);
    onClose();
  };

  // Blur input on close to release keyboard/cursor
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
                  // Always focus the input when modal is visible
                  if (searchInputRef && searchInputRef.current && visible) {
                    setTimeout(() => {
                      searchInputRef.current.focus();
                    }, 10);
                  }
                }}
              />
            </View>
          </View>

          {/* Customers List */}
          <FlatList
            data={displayedCustomers}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.customerCard}
                onPress={() => handleSelectCustomer(item)}
              >
                <View style={styles.customerInfo}>
                  <Text style={styles.customerName}>{item.name}</Text>
                  <Text style={styles.customerPhone}>{item.phone}</Text>
                </View>
                {onEditCustomer && (
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => { onEditCustomer(item); onClose(); }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Feather name="edit-2" size={16} color="#999" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id}
            scrollEnabled={true}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No {filterType ?? 'customer'}s found</Text>
              </View>
            }
          />

          {/* Add Customer Button */}
          <View style={[styles.buttonContainer, { paddingBottom: 16 + insets.bottom }]}>
            <TouchableOpacity
              style={styles.addCustomerButton}
              onPress={onAddCustomer}
            >
              <Feather name="plus" size={20} color="#fff" />
              <Text style={styles.addCustomerText}>{addButtonLabel}</Text>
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingTop: 12,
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
  customerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
  },
  customerPhone: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  editBtn: {
    padding: 4,
    marginLeft: 12,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
  },
  buttonContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  addCustomerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    borderRadius: 12,
    height: 50,
    gap: 8,
    backgroundColor: '#111111',
  },
  addCustomerText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
});
