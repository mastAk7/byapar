/**
 * Toast Context
 * Manages toast notifications and error modals across the app
 * - Errors: Show as modal overlay
 * - Success/Info/Warning: Show as toast notifications
 */

import React, { createContext, useCallback, useContext, useState } from 'react';
import ErrorModal from '../components/ui/ErrorModal';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
  action?: ToastAction;
}

interface ErrorModalState {
  visible: boolean;
  message: string;
}

interface ToastContextType {
  toasts: Toast[];
  showToast: (message: string, type?: Toast['type'], duration?: number, action?: ToastAction) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [errorModal, setErrorModal] = useState<ErrorModalState>({
    visible: false,
    message: '',
  });

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: Toast['type'] = 'info', duration = 3500, action?: ToastAction) => {
      // Show error as modal overlay
      if (type === 'error') {
        setErrorModal({ visible: true, message });
        return;
      }

      // Show success/info/warning as toast
      const id = Date.now().toString();
      // Toasts with actions stay longer by default so the user has time to tap
      const effectiveDuration = action ? Math.max(duration, 6000) : duration;
      const newToast: Toast = { id, message, type, duration: effectiveDuration, action };

      setToasts((prev) => [...prev, newToast]);

      if (effectiveDuration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, effectiveDuration);
      }
    },
    [removeToast]
  );

  const closeErrorModal = useCallback(() => {
    setErrorModal({ visible: false, message: '' });
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
      <ErrorModal
        visible={errorModal.visible}
        message={errorModal.message}
        onClose={closeErrorModal}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
