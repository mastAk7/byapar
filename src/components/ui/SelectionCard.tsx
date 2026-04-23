import { Feather } from '@expo/vector-icons';
import React, { ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface SelectionCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  isSelected: boolean;
  onPress: () => void;
}

export default function SelectionCard({
  icon,
  title,
  description,
  isSelected,
  onPress,
}: SelectionCardProps) {
  return (
    <TouchableOpacity
      style={[styles.card, isSelected && styles.cardSelected]}
      onPress={onPress}
      activeOpacity={0.9}
    >
      <View style={styles.cardHeader}>
        <View
          style={[
            styles.iconCircle,
            isSelected ? styles.iconCircleSelected : styles.iconCircleUnselected,
          ]}
        >
          {icon}
        </View>
        {isSelected && <Feather name="check-circle" size={24} color="#000" />}
      </View>

      <View>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDescription}>{description}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1.5,
    borderColor: '#E5E5E5',
    borderRadius: 20,
    padding: 24,
    backgroundColor: '#FAFAFA',
    gap: 20,
  },
  cardSelected: {
    borderColor: '#000',
    backgroundColor: '#fff',
    borderWidth: 2,
  },

  // Card Header (Icon + Check)
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircleUnselected: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  iconCircleSelected: {
    backgroundColor: '#000',
  },

  // Card Text
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  cardDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});
