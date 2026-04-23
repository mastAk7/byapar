import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface TabSwitchProps {
  options: string[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  labels?: { [key: string]: string };
}

export default function TabSwitch({ options, activeTab, onTabChange, labels }: TabSwitchProps) {
  return (
    <View style={styles.tabContainer}>
      {options.map((option) => (
        <TouchableOpacity
          key={option}
          style={[styles.tab, activeTab === option && styles.activeTab]}
          onPress={() => onTabChange(option)}
        >
          <Text style={[styles.tabText, activeTab === option && styles.activeTabText]}>
            {labels?.[option] || option}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 13,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#1C1C1E',
  },
  tabText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#fff',
    fontWeight: '600',
  },
});
