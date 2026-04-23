/**
 * OnboardingScreen Component
 * Onboarding carousel showing app features
 */

import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewToken,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface OnboardingSlide {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  description: string;
}

const slides: OnboardingSlide[] = [
  {
    id: '1',
    emoji: 'gold',
    title: 'Jewellery Price Calculation',
    subtitle: 'Instant Price. Zero Math.',
    description: 'Enter weight and purity—we\'ll instantly calculate the exact jewellery price.',
  },
  {
    id: '2',
    emoji: 'gold',
    title: 'Customer Promotions',
    subtitle: 'Stay Close to Your Customers',
    description: 'Reach out instantly with offers, updates, and personalized promotions.',
  },
  {
    id: '3',
    emoji: 'gold',
    title: 'Automatic Due Reminders',
    subtitle: 'Never Miss a Payment',
    description: 'Send automatic due reminders confidently—no uncomfortable follow ups.',
  },
  {
    id: '4',
    emoji: 'gold',
    title: 'Smart Notifications',
    subtitle: 'Only What Matters',
    description: 'Get notified about what\'s important—nothing more, nothing less.',
  },
  {
    id: '5',
    emoji: 'gold',
    title: 'Inventory Insights',
    subtitle: 'Know Your Inventory Better Than Ever',
    description: 'Track, analyse, and understand your stock with complete clarity.',
  },
  {
    id: '6',
    emoji: 'gold',
    title: 'Business at a Glance',
    subtitle: 'Business at a Glance',
    description: 'Track sales, weekly reports, and yearly sales—beautifully organized in one dashboard.',
  },
];

export default function OnboardingScreen() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const handleBack = () => {
    if (currentIndex > 0) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex - 1,
        animated: true,
      });
    }
  };

  const handleSkip = () => {
    router.push('/login');
  };

  const handleNext = () => {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      router.push('/login');
    }
  };

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setCurrentIndex(viewableItems[0].index);
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const renderIcon = (type: string) => {
    if (type === 'gold') {
      return (
        <Image
          source={require('../../assets/gold-bars.png')}
          style={styles.goldBarsIcon}
          resizeMode="contain"
        />
      );
    }
    return null;
  };

  const renderSlide = ({ item }: { item: OnboardingSlide }) => (
    <View style={styles.slide}>
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          {renderIcon(item.emoji)}
        </View>
        
        <Text style={styles.title}>{item.title}</Text>
        {item.subtitle ? <Text style={styles.subtitle}>{item.subtitle}</Text> : null}
        <Text style={styles.description}>{item.description}</Text>
      </View>
    </View>
  );

  return (
    <>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header with Back + Skip buttons */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} disabled={currentIndex === 0} style={{ paddingHorizontal: 8 }}>
          <Feather name="arrow-left" size={24} color={currentIndex === 0 ? '#ccc' : '#000'} />
        </TouchableOpacity>
        <TouchableOpacity onPress={handleSkip}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Carousel */}
      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        bounces={false}
        decelerationRate="fast"
        snapToInterval={SCREEN_WIDTH}
        snapToAlignment="center"
      />

      {/* Pagination Dots */}
      <View style={styles.paginationContainer}>
        {slides.map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              currentIndex === index && styles.activeDot,
            ]}
          />
        ))}
      </View>

      {/* Next Button */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.button} onPress={handleNext}>
          <Text style={styles.buttonText}>Next</Text>
        </TouchableOpacity>
      </View>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backText: {
    fontSize: 16,
    color: '#111111',
    fontWeight: '500',
  },
  backTextDisabled: {
    color: '#D1D5DB',
  },
  skipText: {
    fontSize: 16,
    color: '#666666',
    fontWeight: '500',
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: '#FFFEF5',
    width: '100%',
    borderRadius: 24,
    padding: 32,
  },
  iconContainer: {
    width: 64,
    height: 64,
    marginBottom: 32,
  },
  goldBarsIcon: {
    width: 90,
    height: 90,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 8,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 20,
    color: '#666666',
    marginBottom: 12,
    fontWeight: '500',
  },
  description: {
    fontSize: 18,
    color: '#666666',
    lineHeight: 22,
    textAlign: 'justify',
  },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D1D5DB',
    marginHorizontal: 4,
  },
  activeDot: {
    backgroundColor: '#1A1A1A',
    width: 24,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  button: {
    backgroundColor: '#1A1A1A',
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
});
