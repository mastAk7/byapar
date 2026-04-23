import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_MESSAGE =
  'Dear customer, this is a friendly reminder that you have a pending payment due. Please clear your outstanding balance at the earliest. Thank you!';

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SendReminderScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ids, customerNames } = useLocalSearchParams<{ ids: string; customerNames: string }>();

  const idList = ids ? ids.split(',') : [];
  const count = idList.length;


  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? 8 : 0 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
            <Feather name="chevron-left" size={26} color="#111" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Send Reminder</Text>
          <View style={styles.headerBtn} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 90 }]}
        >
          {/* Summary card */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>
              {count} customer{count !== 1 ? 's' : ''} selected
            </Text>
            {customerNames ? (
              <View style={styles.tagRow}>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>{customerNames}</Text>
                </View>
              </View>
            ) : null}
          </View>

          {/* Default Message */}
          <Text style={styles.sectionTitle}>Default Message</Text>
          <View style={styles.defaultMessage}>
            <Text style={styles.defaultMessageText}>{DEFAULT_MESSAGE}</Text>
          </View>
        </ScrollView>

        {/* Send button */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity
            style={styles.sendBtn}
            activeOpacity={0.85}
            onPress={() => router.back()}
          >
            <Text style={styles.sendBtnText}>Send Reminder</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  headerBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '700', color: '#111', marginLeft: 12 },

  content: { paddingHorizontal: 20, paddingTop: 20 },

  // Summary card
  summaryCard: {
    backgroundColor: '#F9FAFB', borderRadius: 12,
    padding: 16, marginBottom: 24,
  },
  summaryTitle: { fontSize: 15, fontWeight: '700', color: '#111217', marginBottom: 10 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    backgroundColor: '#FEF9EC', borderWidth: 1, borderColor: '#F6D98A',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  tagText: { fontSize: 12, fontWeight: '500', color: '#B45309' },

  // Section title
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111217', marginBottom: 12 },

  // Default message
  defaultMessage: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 14,
    backgroundColor: '#F9FAFB', marginBottom: 24,
  },
  defaultMessageText: { fontSize: 14, color: '#374151', lineHeight: 22 },

  // Footer
  footer: {
    paddingHorizontal: 20, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: '#F0F0F0',
    backgroundColor: '#fff',
  },
  sendBtn: {
    backgroundColor: '#D4A857', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  sendBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
