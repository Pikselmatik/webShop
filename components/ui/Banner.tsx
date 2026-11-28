import { View } from 'react-native';

import { cn } from './cn';
import { Text } from './Text';

type Tone = 'info' | 'error' | 'success';

const tones: Record<Tone, [string, string]> = {
  info: ['bg-secondary-container', 'text-on-secondary-container'],
  error: ['bg-error-container', 'text-on-error-container'],
  success: ['bg-tertiary-container', 'text-on-tertiary-container'],
};

export function Banner({ tone = 'info', message, className }: { tone?: Tone; message: string; className?: string }) {
  const [bg, fg] = tones[tone];
  return (
    <View accessible accessibilityRole="alert" className={cn('rounded-xl px-4 py-3', bg, className)}>
      <Text variant="body-medium" className={fg}>
        {message}
      </Text>
    </View>
  );
}
