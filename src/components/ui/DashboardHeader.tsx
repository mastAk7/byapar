import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface DashboardHeaderProps {
  title: string;
  userName: string;
  hasNotification?: boolean;
  onNotificationPress?: () => void;
  onAvatarPress?: () => void;
  onSync?: () => void;
  syncing?: boolean;
  onSignOut?: () => void;
}

export default function DashboardHeader({
  title,
  userName,
  hasNotification = false,
  onNotificationPress,
  onAvatarPress,
  onSync,
  syncing = false,
  onSignOut,
}: DashboardHeaderProps) {
  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerRight}>
        {onSync && (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onSync}
            disabled={syncing}
          >
            <Feather
              name="refresh-cw"
              size={22}
              color={syncing ? "#999" : "#333"}
              style={syncing ? styles.spinning : undefined}
            />
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.iconBtn} onPress={onNotificationPress}>
          <Feather name="bell" size={24} color="#333" />
          {hasNotification && <View style={styles.notificationDot} />}
        </TouchableOpacity>
        {onSignOut && (
          <TouchableOpacity style={styles.iconBtn} onPress={onSignOut}>
            <Feather name="log-out" size={22} color="#EF4444" />
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.profileAvatar} onPress={onAvatarPress}>
          <Text style={styles.avatarText}>{initials}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconBtn: {
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#FAFAFA',
  },
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  spinning: {
    // Animation would be added with Animated API if needed
  },
});
