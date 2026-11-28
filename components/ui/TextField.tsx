import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { fontClass, Text } from './Text';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  helper?: string;
  required?: boolean;
  /** Gri (filled) bir kartın içindeyse beyaz zemin kullan */
  onFilled?: boolean;
  className?: string;
};

/** Dolgulu, yumuşak köşeli metin alanı; odakta mavi çerçeve alır. */
export function TextField({ label, error, helper, required, onFilled, className, onFocus, onBlur, ...props }: TextFieldProps) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View className={cn('gap-1.5', className)}>
      <Text variant="label-medium" className={cn(error ? 'text-error' : 'text-on-surface-variant')}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.outline}
        className={cn(
          'min-h-14 rounded-2xl border-2 px-4 py-3 text-body-large text-on-surface',
          fontClass('body-large'),
          onFilled || focused ? 'bg-surface' : 'bg-surface-container-low',
          error ? 'border-error' : focused ? 'border-primary' : 'border-transparent',
        )}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      />
      {error ? (
        <Text variant="body-small" className="text-error">
          {error}
        </Text>
      ) : helper ? (
        <Text variant="body-small" className="text-on-surface-variant">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}
