import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { typography, type TypographyVariant } from '@/constants/theme';

import { cn } from './cn';

type Variant = TypographyVariant;

const sizeClass: Record<Variant, string> = {
  'display-large': 'text-display-large',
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

// NativeWind sınıfları derleme anında taranır; dinamik sınıf adı üretilemez, bu yüzden tam liste.
const familyClass = {
  '400': 'font-w400',
  '500': 'font-w500',
  '600': 'font-w600',
  '700': 'font-w700',
  '800': 'font-w800',
} as const;

export type Weight = keyof typeof familyClass;

/** Varyantın kalınlığına (veya `weight` ile verilen kalınlığa) uygun font dosyası sınıfı. */
export function fontClass(variant: Variant, weight?: Weight): string {
  return familyClass[weight ?? typography[variant].fontWeight];
}

export type TextProps = RNTextProps & { variant?: Variant; weight?: Weight; className?: string };

// className içinde renk verilmişse varsayılan renk eklenmez (iki renk sınıfı çakışmasın).
const colorClass =
  /(^|\s)text-(primary|secondary|tertiary|error|on-[a-z-]+|surface[a-z-]*|outline[a-z-]*|inverse-[a-z-]+|background|promo-[a-z]+)(\/\d+)?(\s|$)/;

export function defaultTextColor(className: string | undefined): string | undefined {
  return className && colorClass.test(className) ? undefined : 'text-on-surface';
}

export function Text({ variant = 'body-medium', weight, className, ...props }: TextProps) {
  const color = defaultTextColor(className);
  return <RNText className={cn(color, sizeClass[variant], fontClass(variant, weight), className)} {...props} />;
}
