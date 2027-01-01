import { IconSymbol } from '@/components/ui/IconSymbol';
import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, StyleSheet, Text, View } from 'react-native';
import { Glass } from '@/components/ui/Glass';
import { theme } from '@/constants/theme';

const { width } = Dimensions.get('window');

interface FeedbackMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  duration?: number;
}

const ICONS = {
  success: { name: 'checkmark.circle.fill', color: theme.ok },
  error: { name: 'xmark.circle.fill', color: theme.bad },
  warning: { name: 'exclamationmark.triangle.fill', color: theme.lamp },
  info: { name: 'info.circle.fill', color: theme.mist },
} as const;

interface GameFeedbackProps {
  messages: FeedbackMessage[];
  onMessageDismiss: (id: string) => void;
}

export default function GameFeedback({
  messages,
  onMessageDismiss,
}: GameFeedbackProps) {
  return (
    <View style={styles.container}>
      {messages.map((msg) => (
        <FeedbackToast
          key={msg.id}
          message={msg}
          onDismiss={() => onMessageDismiss(msg.id)}
        />
      ))}
    </View>
  );
}

// Individual Toast Component
interface FeedbackToastProps {
  message: FeedbackMessage;
  onDismiss: () => void;
}

function FeedbackToast({ message, onDismiss }: FeedbackToastProps) {
  const [slideAnim] = useState(new Animated.Value(-width));
  const [opacity] = useState(new Animated.Value(0));

  useEffect(() => {
    // Slide in animation
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      handleDismiss();
    }, message.duration || 3000);

    return () => clearTimeout(timer);
  }, []);

  const handleDismiss = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: width,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  return (
    <Animated.View style={[styles.toast, { transform: [{ translateX: slideAnim }], opacity }]}>
      <Glass solid style={styles.toastCard}>
        <IconSymbol name={ICONS[message.type].name} size={22} color={ICONS[message.type].color} />
        <View style={styles.textContainer}>
          <Text style={styles.toastTitle}>{message.title}</Text>
          {!!message.message && <Text style={styles.toastMessage}>{message.message}</Text>}
        </View>
      </Glass>
    </Animated.View>
  );
}

// Hook for managing feedback messages
export const useFeedback = () => {
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);

  const showFeedback = (
    type: FeedbackMessage['type'],
    title: string,
    message?: string,
    duration?: number
  ) => {
    const id = `feedback_${Date.now()}_${Math.random()}`;
    const newMessage: FeedbackMessage = {
      id,
      type,
      title,
      message,
      duration,
    };

    setMessages((prev) => [...prev, newMessage]);
  };

  const dismissFeedback = (id: string) => {
    setMessages((prev) => prev.filter((msg) => msg.id !== id));
  };

  const clearAllFeedback = () => {
    setMessages([]);
  };

  // Convenience methods
  const showSuccess = (title: string, message?: string) =>
    showFeedback('success', title, message, 2000);

  const showError = (title: string, message?: string) =>
    showFeedback('error', title, message, 4000);

  const showInfo = (title: string, message?: string) =>
    showFeedback('info', title, message, 3000);

  const showWarning = (title: string, message?: string) =>
    showFeedback('warning', title, message, 3500);

  return {
    messages,
    showFeedback,
    dismissFeedback,
    clearAllFeedback,
    showSuccess,
    showError,
    showInfo,
    showWarning,
  };
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    zIndex: 1000,
    paddingHorizontal: 16,
  },
  toast: { marginBottom: 8 },
  toastCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16 },
  textContainer: {
    flex: 1,
    marginLeft: 12,
  },
  toastTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.ink,
    marginBottom: 2,
  },
  toastMessage: {
    fontSize: 14,
    color: theme.mist,
    lineHeight: 20,
  },
});
