import { Feather } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ShareModalData } from '../../hooks/useInvoiceDownload';

interface ShareLinkModalProps {
  data: ShareModalData | null;
  onDismiss: () => void;
}

export default function ShareLinkModal({ data, onDismiss }: ShareLinkModalProps) {
  const handleShare = async () => {
    try {
      await Share.share({ message: data!.url, title: data!.filename });
    } catch {
      // user cancelled — ignore
    }
  };

  return (
    <Modal
      visible={!!data}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.title}>Invoice Link</Text>
            <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Feather name="x" size={22} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Filename */}
          <Text style={styles.filename} numberOfLines={1}>{data?.filename}</Text>

          {/* URL box */}
          <View style={styles.urlBox}>
            <Feather name="link" size={14} color="#666" style={styles.urlIcon} />
            <Text style={styles.urlText} numberOfLines={3} selectable>{data?.url}</Text>
          </View>

          {/* Share button */}
          <TouchableOpacity style={styles.btnShare} onPress={handleShare} activeOpacity={0.75}>
            <Feather name="share-2" size={16} color="#fff" />
            <Text style={styles.btnShareText}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111',
  },
  filename: {
    fontSize: 13,
    color: '#888',
    marginBottom: 16,
  },
  urlBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    padding: 12,
    marginBottom: 20,
    gap: 8,
  },
  urlIcon: {
    marginTop: 2,
  },
  urlText: {
    flex: 1,
    fontSize: 13,
    color: '#333',
    lineHeight: 20,
  },
  btnShare: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000',
    borderRadius: 10,
    paddingVertical: 13,
  },
  btnShareText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});
