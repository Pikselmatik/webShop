export function formatPrice(amount: number, currency = 'TRY'): string {
  try {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/** Kısa tutar: ₺12,4 B / ₺1,2 Mn (panel kartları için). */
export function formatCompactPrice(amount: number, currency = 'TRY'): string {
  try {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(
      amount,
    );
  } catch {
    return formatPrice(amount, currency);
  }
}

/** "2026-11-28" → "28 Kas" */
export function formatShortDay(isoDay: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(new Date(`${isoDay}T12:00:00`));
  } catch {
    return isoDay;
  }
}
