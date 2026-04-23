import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import WelcomeScreen from '@/src/screens/WelcomeScreen';
import OnboardingScreen from '@/src/screens/OnboardingScreen';
import HomeScreen from '@/src/screens/HomeScreen';

const Stack = createStackNavigator();

export default function AppNavigator() {
  const [isOnboardingComplete, setIsOnboardingComplete] = useState(false);

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animationEnabled: true,
        }}
      >
        {!isOnboardingComplete ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen 
              name="Onboarding" 
              component={OnboardingScreen}
              initialParams={{ onComplete: () => setIsOnboardingComplete(true) }}
            />
          </>
        ) : (
          <Stack.Screen name="Home" component={HomeScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
