import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import type { typography } from '@/constants/theme';

import { cn } from './cn';

type Variant = keyof typeof typography;

const variantClass: Record<Variant, string> = {
  'display-small': 'text-display-small',
  'headline-large': 'text-headline-large',
  'headline-medium': 'text-headline-medium',
  'headline-small': 'text-headline-small',
  'title-large': 'text-title-large',
  'title-medium': 'text-title-medium',
  'title-small': 'text-title-small',
  'body-large': 'text-body-large',
  'body-medium': 'text-body-medium',
  'body-small': 'text-body-small',
  'label-large': 'text-label-large',
  'label-medium': 'text-label-medium',
  'label-small': 'text-label-small',
};

export type TextProps = RNTextProps & { variant?: Variant; className?: string };

// className içinde renk verilmişse varsayılan renk eklenmez (iki renk sınıfı çakışmasın).
const colorClass = /(^|\s)text-(primary|secondary|tertiary|error|on-[a-z-]+|surface[a-z-]*|outline[a-z-]*|inverse-[a-z-]+|background)(\/\d+)?(\s|$)/;

export function defaultTextColor(className: string | undefined): string | undefined {
  return className && colorClass.test(className) ? undefined : 'text-on-surface';
}

export function Text({ variant = 'body-medium', className, ...props }: TextProps) {
  const color = defaultTextColor(className);
  return <RNText className={cn(color, variantClass[variant], className)} {...props} />;
}
