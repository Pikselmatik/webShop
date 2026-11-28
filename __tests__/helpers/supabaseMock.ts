/**
 * Zincirlenebilir sahte Supabase sorgu oluşturucusu.
 * Her çağrı `calls` içine kaydedilir; `await` edildiğinde `result` döner.
 */
export type MockResult = { data: unknown; error: unknown; count?: number | null };

export function createQueryMock(result: MockResult) {
  const calls: [string, unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  const methods = ['select', 'insert', 'update', 'upsert', 'delete', 'eq', 'neq', 'in', 'or', 'order', 'range', 'limit'];
  for (const m of methods) {
    builder[m] = (...args: unknown[]) => {
      calls.push([m, args]);
      return builder;
    };
  }
  builder.single = () => {
    calls.push(['single', []]);
    return Promise.resolve(result);
  };
  builder.maybeSingle = () => {
    calls.push(['maybeSingle', []]);
    return Promise.resolve(result);
  };
  builder.then = (resolve: (v: MockResult) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return { builder, calls };
}
