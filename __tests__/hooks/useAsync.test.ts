import { renderHook, waitFor } from '@testing-library/react-native';

import { useAsync } from '@/hooks/useAsync';

describe('useAsync', () => {
  it('veriyi yükler', async () => {
    const { result } = await renderHook(() => useAsync(() => Promise.resolve(42), []));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBe(42);
  });

  it('hatayı yakalar', async () => {
    const { result } = await renderHook(() => useAsync(() => Promise.reject(new Error('x')), []));
    await waitFor(() => expect(result.current.error?.message).toBe('x'));
  });
});
