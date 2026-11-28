import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { IconButton } from './IconButton';
import { fontClass } from './Text';

export type SearchFieldProps = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (text: string) => void;
  accessibilityLabel?: string;
  className?: string;
};

/** Hap biçimli arama kutusu: büyüteç ikonu + temizle butonu. */
export function SearchField({
  value,
  onChangeText,
  accessibilityLabel = 'Ara',
  placeholder = 'Ara',
  className,
  onFocus,
  onBlur,
  ...props
}: SearchFieldProps) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View
      className={cn(
        'min-h-12 flex-row items-center rounded-full border-2 pl-4',
        focused ? 'border-primary bg-surface' : 'border-transparent bg-surface-container-low',
        className,
      )}
    >
      <MaterialIcons name="search" size={22} color={c['on-surface-variant']} />
      <TextInput
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.outline}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        className={cn('min-h-11 flex-1 px-3 text-body-large text-on-surface', fontClass('body-large'))}
        style={{ outlineWidth: 0 }}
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
      {value ? (
        <IconButton icon="close" accessibilityLabel="Aramayı temizle" onPress={() => onChangeText('')} />
      ) : (
        <View className="w-3" />
      )}
    </View>
  );
}
