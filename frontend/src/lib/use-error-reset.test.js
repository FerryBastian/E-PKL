import { describe, expect, it } from 'vitest';
import { nextTick, reactive, ref } from 'vue';
import { useErrorReset } from './use-error-reset';

describe('useErrorReset', () => {
  it('pesan isian hilang begitu nilainya diubah; isian lain dan pesan umum tetap', async () => {
    const form = reactive({ nama: '', students: [{ phone: '' }] });
    const errors = ref({});
    useErrorReset(errors, () => form);
    errors.value = { nama: 'Wajib diisi.', 'students.0.phone': 'Wajib diisi.', umum: 'Periksa isian.' };
    await nextTick();
    form.nama = 'Rina';
    await nextTick();
    expect(errors.value).toEqual({ 'students.0.phone': 'Wajib diisi.', umum: 'Periksa isian.' });
    form.students[0].phone = '0812';
    await nextTick();
    expect(errors.value).toEqual({ umum: 'Periksa isian.' });
  });
});
