import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DatabaseProvider } from '@/src/context/DatabaseContext';
import { ToastProvider } from '@/src/context/ToastContext';
import ToastDisplay from '@/src/components/ui/ToastDisplay';

// Filter out verbose Turso HTTP logs
const originalLog = console.log;
console.log = (...args: any[]) => {
  const message = args.join(' ');
  // Skip Turso HTTP request logs (they contain auth tokens)
  if (message.includes('[Turso HTTP] Request:')) {
    return;
  }
  originalLog.apply(console, args);
};

export default function RootLayout() {

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <DatabaseProvider>
          <Stack screenOptions={{ headerShown: false }} />
          <ToastDisplay />
        </DatabaseProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
