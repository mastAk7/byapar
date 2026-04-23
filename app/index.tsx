import WelcomeScreen from '@/src/screens/WelcomeScreen';
import React, { useEffect, useState } from 'react';
import { authService } from '@/src/services/authService';
import { apiService } from '@/src/services/apiService';
import { useDatabase } from '@/src/context/DatabaseContext';
import { CONFIG } from '@/src/config/constants';
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

export default function Index() {
  const { initializeDatabase } = useDatabase();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    checkAuth();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkAuth = async () => {
    // Dev bypass — skips Firebase entirely and boots straight to dashboard.
    // Set CONFIG.SKIP_AUTH = false to restore normal auth flow.
    if (CONFIG.SKIP_AUTH) {
      if (CONFIG.DEV_DB_NAME) {
        await initializeDatabase(CONFIG.DEV_DB_NAME);
      }
      setIsAuthenticated(true);
      setIsLoading(false);
      return;
    }

    try {
      const user = await authService.checkAuthState();
      if (user && !user.new_user) {
        // User is authenticated — fetch their businesses and init DB
        const { data, error } = await apiService.getUser();
        if (!error && data?.associated_businesses?.length > 0) {
          const dbName = data.associated_businesses[0].db_name;
          if (dbName) {
            console.log('[DEV] db_name:', dbName); // Copy this into CONFIG.DEV_DB_NAME
            await initializeDatabase(dbName);
          }
        }
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Initial auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#E0A844" />
      </View>
    );
  }

  if (isAuthenticated) {
    return <Redirect href="/dashboard" />;
  }

  return <WelcomeScreen />;
}
