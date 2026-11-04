import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToastStore } from './toast';

describe('toast pesan masuk', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
  });
  afterEach(() => vi.useRealTimers());
  const to = (id) => ({ name: 'pesan-instansi-detail', params: { id } });

  it('pesan beruntun dari chat yang sama memperbarui satu toast', () => {
    const toast = useToastStore();
    toast.notify({ message: 'Pesan baru dari SMK A', detail: 'Halo', to: to(1) });
    toast.notify({ message: 'Pesan baru dari SMK A', detail: 'Mau tanya', to: to(1) });
    expect(toast.items).toHaveLength(1);
    expect(toast.items[0].detail).toBe('Mau tanya');
  });

  it('chat yang berbeda mendapat toast sendiri', () => {
    const toast = useToastStore();
    toast.notify({ message: 'Pesan baru dari SMK A', detail: 'Halo', to: to(1) });
    toast.notify({ message: 'Pesan baru dari SMK B', detail: 'Halo', to: to(2) });
    expect(toast.items).toHaveLength(2);
  });

  it('hilang sendiri, lebih lama dari toast konfirmasi', () => {
    const toast = useToastStore();
    toast.notify({ message: 'Pesan baru dari HRD', detail: 'Halo', to: { name: 'pesan-hrd' } });
    vi.advanceTimersByTime(9000);
    expect(toast.items).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(toast.items).toEqual([]);
  });
});
