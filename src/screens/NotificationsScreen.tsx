import { Feather } from '@expo/vector-icons';
import BackButton from '../components/ui/BackButton';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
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

interface Notification {
  id: string;
  type: 'payment-due' | 'upcoming' | 'system' | 'received' | 'alert';
  title: string;
  description: string;
  time: string;
  category: 'all' | 'payment' | 'reminder' | 'system';
}

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'all' | 'payment' | 'reminder' | 'system'>('all');

  const notifications: Notification[] = [
    {
      id: '1',
      type: 'payment-due',
      title: 'Payment Due Today',
      description: 'Mehta Traders — ₹4,200 due today',
      time: '2h ago',
      category: 'payment',
    },
    {
      id: '2',
      type: 'upcoming',
      title: 'Upcoming Payment',
      description: 'Rajesh Kumar — ₹12,500 due',
      time: '5h ago',
      category: 'reminder',
    },
    {
      id: '3',
      type: 'system',
      title: 'System Update',
      description: 'Inventory synced successfully',
      time: '1d ago',
      category: 'system',
    },
    {
      id: '4',
      type: 'received',
      title: 'Payment Received',
      description: 'Received ₹50,000 from Sneha Gupt',
      time: '1d ago',
      category: 'payment',
    },
    {
      id: '5',
      type: 'alert',
      title: 'Low Stock Alert',
      description: 'Silver Coins (10g) below reorder lev',
      time: '2d ago',
      category: 'system',
    },
  ];

  const filteredNotifications = notifications.filter(
    (notif) => activeTab === 'all' || notif.category === activeTab
  );

  const getIconConfig = (type: Notification['type']) => {
    switch (type) {
      case 'payment-due':
        return { icon: 'alert-triangle', color: '#EF4444', bgColor: '#FEE2E2' };
      case 'upcoming':
        return { icon: 'clock', color: '#F59E0B', bgColor: '#FEF3C7' };
      case 'system':
        return { icon: 'bell', color: '#3B82F6', bgColor: '#DBEAFE' };
      case 'received':
        return { icon: 'check-circle', color: '#10B981', bgColor: '#D1FAE5' };
      case 'alert':
        return { icon: 'alert-triangle', color: '#EF4444', bgColor: '#FEE2E2' };
      default:
        return { icon: 'bell', color: '#999', bgColor: '#F5F5F5' };
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={styles.tab}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
            All
          </Text>
          {activeTab === 'all' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tab}
          onPress={() => setActiveTab('payment')}
        >
          <Text style={[styles.tabText, activeTab === 'payment' && styles.tabTextActive]}>
            Payment Alerts
          </Text>
          {activeTab === 'payment' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tab}
          onPress={() => setActiveTab('reminder')}
        >
          <Text style={[styles.tabText, activeTab === 'reminder' && styles.tabTextActive]}>
            Reminders
          </Text>
          {activeTab === 'reminder' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tab}
          onPress={() => setActiveTab('system')}
        >
          <Text style={[styles.tabText, activeTab === 'system' && styles.tabTextActive]}>
            System
          </Text>
          {activeTab === 'system' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
      </View>

      {/* Notifications List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {filteredNotifications.map((notification) => {
          const iconConfig = getIconConfig(notification.type);
          return (
            <TouchableOpacity
              key={notification.id}
              style={styles.notificationCard}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.notificationIcon,
                  { backgroundColor: iconConfig.bgColor },
                ]}
              >
                <Feather
                  name={iconConfig.icon as any}
                  size={20}
                  color={iconConfig.color}
                />
              </View>
              <View style={styles.notificationContent}>
                <View style={styles.notificationHeader}>
                  <Text style={styles.notificationTitle}>
                    {notification.title}
                  </Text>
                  <Text style={styles.notificationTime}>{notification.time}</Text>
                </View>
                <Text style={styles.notificationDescription}>
                  {notification.description}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 10 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
    textAlign: 'center',
    marginLeft: -40, // Compensate for back button to center text
  },
  headerSpacer: {
    width: 40,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    backgroundColor: '#FFFFFF',
  },
  tab: {
    marginRight: 24,
    paddingVertical: 12,
    position: 'relative',
  },
  tabText: {
    fontSize: 15,
    color: '#999',
    fontWeight: '500',
  },
  tabTextActive: {
    color: '#000',
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#E0A844',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 40,
  },
  notificationCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  notificationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    flex: 1,
  },
  notificationTime: {
    fontSize: 13,
    color: '#999',
    marginLeft: 8,
  },
  notificationDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});
