import React from 'react';
import {
    FlatList,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface Branch {
  id: string;
  name: string;
  address: string;
  gstin: string;
  logoUri?: string;
}

interface BranchesBottomSheetProps {
  visible: boolean;
  branches: Branch[];
  onClose: () => void;
  onSelectBranch: (branch: Branch) => void;
  onAddShop?: () => void;
}

export default function BranchesBottomSheet({
  visible,
  branches,
  onClose,
  onSelectBranch,
  onAddShop,
}: BranchesBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const handleSelectBranch = (branch: Branch) => {
    onSelectBranch(branch);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableWithoutFeedback>
            <View style={[styles.bottomSheet, { paddingBottom: insets.bottom }]}>
              {/* Handle Bar */}
              <View style={styles.handleContainer}>
                <View style={styles.handle} />
              </View>

          {/* Title with Add Shops */}
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Branches</Text>
            <TouchableOpacity onPress={onAddShop}>
              <Text style={styles.addShopsLink}>Add Shops</Text>
            </TouchableOpacity>
          </View>

          {/* Branches List */}
          <FlatList
            data={branches}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.branchCard}
                onPress={() => handleSelectBranch(item)}
              >
                <View style={styles.logoContainer}>
                  {item.logoUri ? (
                    <Image source={{ uri: item.logoUri }} style={styles.logoImage} />
                  ) : (
                    <View style={styles.logoDiamond} />
                  )}
                </View>
                <View style={styles.branchInfo}>
                  <Text style={styles.branchName}>{item.name}</Text>
                  <Text style={styles.branchAddress}>{item.address}</Text>
                  {item.gstin && <Text style={styles.branchGstin}>GSTIN : {item.gstin}</Text>}
                </View>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id}
            scrollEnabled={true}
            nestedScrollEnabled={true}
          />
            </View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
  },
  titleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  addShopsLink: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E0A844',
  },
  branchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  logoContainer: {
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
  branchInfo: {
    flex: 1,
  },
  branchName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
    marginBottom: 2,
  },
  branchAddress: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  branchGstin: {
    fontSize: 11,
    color: '#888',
  },
});
