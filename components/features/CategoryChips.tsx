import { Chip, ChipRow } from '@/components/ui';
import type { Category } from '@/services/catalog';

export function CategoryChips({
  categories,
  selectedId,
  onSelect,
}: {
  categories: Category[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <ChipRow>
      <Chip label="Tümü" icon="apps" selected={selectedId === null} onPress={() => onSelect(null)} />
      {categories.map((c) => (
        <Chip key={c.id} label={c.name} selected={selectedId === c.id} onPress={() => onSelect(c.id)} />
      ))}
    </ChipRow>
  );
}
