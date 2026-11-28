import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  helper?: string;
  required?: boolean;
  className?: string;
};

/** M3 "outlined text field" */
export function TextField({ label, error, helper, required, className, onFocus, onBlur, ...props }: TextFieldProps) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View className={cn('gap-1', className)}>
      <Text variant="body-small" className={cn(error ? 'text-error' : focused ? 'text-primary' : 'text-on-surface-variant')}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c['on-surface-variant']}
        className={cn(
          'min-h-14 rounded-xl border bg-surface px-4 py-3 text-body-large text-on-surface',
          error ? 'border-2 border-error' : focused ? 'border-2 border-primary' : 'border-outline',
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
