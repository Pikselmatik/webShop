import { useState } from 'react';
import { View } from 'react-native';
import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';

import { Banner, Button, Card, Chip, ChipRow, Text } from '@/components/ui';
import { bumpCatalogVersion } from '@/hooks/useDataVersion';
import { useSession } from '@/hooks/useSession';
import {
  DATASETS,
  exportRows,
  importCategories,
  importCustomers,
  importProducts,
  parseCategories,
  parseCustomers,
  parseProducts,
  type Dataset,
  type ImportResult,
  type RowError,
  type SheetRows,
} from '@/services/dataTransfer';

type Pending =
  | { dataset: 'products'; rows: ReturnType<typeof parseProducts>['rows'] }
  | { dataset: 'categories'; rows: ReturnType<typeof parseCategories>['rows'] }
  | { dataset: 'customers'; rows: ReturnType<typeof parseCustomers>['rows'] };

/** Kullanıcının seçtiği .xlsx dosyası (yalnız web; DOM'a doğrudan erişim bu dosyada kalır). */
function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

/** Excel ile içe / dışa aktarım: ürünler, kategoriler (katalog izni) ve müşteri bilgileri (üye yönetimi izni). */
export function DataTransfer() {
  const { can } = useSession();
  const available = (Object.keys(DATASETS) as Dataset[]).filter((d) =>
    d === 'customers' ? can('members.manage') : can('catalog.manage'),
  );
  const [dataset, setDataset] = useState<Dataset>(available[0] ?? 'products');
  const [busy, setBusy] = useState<'export' | 'read' | 'import' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [rowErrors, setRowErrors] = useState<RowError[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);

  const reset = () => {
    setError(null);
    setPending(null);
    setRowErrors([]);
    setResult(null);
  };

  const doExport = async () => {
    reset();
    setBusy('export');
    try {
      const rows = await exportRows(dataset);
      await writeXlsxFile(rows.map((r) => r.map((v) => (v === undefined ? null : v))), {
        columns: DATASETS[dataset].headers.map(() => ({ width: 22 })),
        stickyRowsCount: 1,
      }).toFile(DATASETS[dataset].fileName);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Dışa aktarılamadı');
    } finally {
      setBusy(null);
    }
  };

  const doRead = async () => {
    reset();
    const file = await pickFile();
    if (!file) return;
    setBusy('read');
    try {
      const sheet = (await readSheet(file)) as SheetRows;
      if (dataset === 'products') {
        const p = parseProducts(sheet);
        setPending({ dataset, rows: p.rows });
        setRowErrors(p.errors);
      } else if (dataset === 'categories') {
        const p = parseCategories(sheet);
        setPending({ dataset, rows: p.rows });
        setRowErrors(p.errors);
      } else {
        const p = parseCustomers(sheet);
        setPending({ dataset, rows: p.rows });
        setRowErrors(p.errors);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Dosya okunamadı; .xlsx biçiminde olmalı');
    } finally {
      setBusy(null);
    }
  };

  const doImport = async () => {
    if (!pending) return;
    setBusy('import');
    setError(null);
    try {
      const r =
        pending.dataset === 'products'
          ? await importProducts(pending.rows)
          : pending.dataset === 'categories'
            ? await importCategories(pending.rows)
            : await importCustomers(pending.rows);
      setResult(r);
      setPending(null);
      if (pending.dataset !== 'customers') bumpCatalogVersion();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yüklenemedi');
    } finally {
      setBusy(null);
    }
  };

  if (available.length === 0) return <Banner tone="error" message="Bu işlem için yetkiniz yok." />;
  const info = DATASETS[dataset];
  const errors = [...rowErrors, ...(result?.errors ?? [])];

  return (
    <View className="gap-4">
      <ChipRow>
        {available.map((d) => (
          <Chip
            key={d}
            label={DATASETS[d].label}
            selected={dataset === d}
            onPress={() => {
              setDataset(d);
              reset();
            }}
          />
        ))}
      </ChipRow>

      <Card variant="outlined" className="gap-3 p-6">
        <Text variant="title-large">{"Excel'e aktar"}</Text>
        <Text variant="body-medium" className="text-on-surface-variant">
          {info.label} .xlsx dosyası olarak iner. Bu dosyayı düzenleyip geri yükleyebilirsiniz.
        </Text>
        <Button
          title="Excel'e aktar"
          icon="download"
          variant="tonal"
          className="self-start"
          loading={busy === 'export'}
          onPress={() => void doExport()}
        />
      </Card>

      <Card variant="outlined" className="gap-3 p-6">
        <Text variant="title-large">{"Excel'den yükle"}</Text>
        <Text variant="body-medium" className="text-on-surface-variant">
          İlk satır başlık olmalı: {info.headers.join(', ')}.
        </Text>
        <Text variant="body-small" className="text-on-surface-variant">
          {dataset === 'products'
            ? 'Stok koduna göre eşleşir: mevcut ürün güncellenir, yeni stok kodu yeni ürün olarak eklenir. Kategori adı veya adresi mevcut bir kategori olmalı. Boş hücre mevcut değeri değiştirmez.'
            : dataset === 'categories'
              ? 'Adrese (boşsa addan üretilir) göre eşleşir: mevcut kategori güncellenir, yenisi eklenir.'
              : 'Müşteri koduna göre eşleşir ve yalnız mevcut müşterilerin bilgileri güncellenir; yeni müşteri hesabı Excel ile açılmaz. Boş hücre mevcut bilgiyi silmez.'}{' '}
          Excel ile kayıt silinmez.
        </Text>
        <Button
          title="Dosya seç"
          icon="upload-file"
          className="self-start"
          loading={busy === 'read'}
          onPress={() => void doRead()}
        />
        {pending ? (
          <View className="gap-3 rounded-2xl bg-surface-container-low p-4">
            <Text variant="title-small">
              {pending.rows.length} satır yüklemeye hazır{rowErrors.length ? `, ${rowErrors.length} satır hatalı (atlanacak)` : ''}.
            </Text>
            <View className="flex-row flex-wrap gap-3">
              <Button
                title="Yükle"
                icon="check"
                disabled={pending.rows.length === 0}
                loading={busy === 'import'}
                onPress={() => void doImport()}
              />
              <Button title="Vazgeç" variant="text" onPress={reset} />
            </View>
          </View>
        ) : null}
        {result ? (
          <Banner
            tone={result.errors.length ? 'warning' : 'success'}
            message={`Tamamlandı: ${result.created} eklendi, ${result.updated} güncellendi${result.errors.length ? `, ${result.errors.length} kayıt işlenemedi` : ''}.`}
          />
        ) : null}
      </Card>

      {error ? <Banner tone="error" message={error} /> : null}
      {errors.length ? (
        <Card variant="filled" className="gap-2 p-5">
          <Text variant="title-small">Hatalar</Text>
          {errors.slice(0, 50).map((e, i) => (
            <Text key={i} variant="body-small" className="text-on-surface-variant">
              {e.row ? `Satır ${e.row}: ` : ''}
              {e.message}
            </Text>
          ))}
          {errors.length > 50 ? (
            <Text variant="body-small" className="text-on-surface-variant">
              … ve {errors.length - 50} hata daha
            </Text>
          ) : null}
        </Card>
      ) : null}
    </View>
  );
}
