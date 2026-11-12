import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FilterCombobox from './FilterCombobox.vue';

const options = [
  { value: '1', label: 'SMK Negeri 1 Salatiga', hint: 'Salatiga' },
  { value: '2', label: 'SMK Muhammadiyah Muntilan', hint: 'Magelang' },
  { value: '3', label: 'Politeknik Negeri Padang' },
];
const mountBox = (modelValue = '') => mount(FilterCombobox, {
  props: { id: 'sekolah', options, noun: 'sekolah', modelValue, 'onUpdate:modelValue': () => {} },
  attachTo: document.body,
});
const optionTexts = (wrapper) => wrapper.findAll('[role="option"]').map((o) => o.text());

describe('pilihan filter yang bisa dicari', () => {
  it('fokus membuka daftar dengan pilihan Semua di atas; ketikan menyaring nama dan keterangan', async () => {
    const wrapper = mountBox();
    const input = wrapper.find('input');
    expect(input.attributes('placeholder')).toBe('Semua sekolah');
    await input.trigger('focus');
    expect(input.attributes('aria-expanded')).toBe('true');
    expect(optionTexts(wrapper)[0]).toBe('Semua sekolah');
    await input.setValue('magelang');
    expect(optionTexts(wrapper)).toEqual(['SMK Muhammadiyah MuntilanMagelang']);
    await input.setValue('tidak ada');
    expect(wrapper.text()).toContain('Tidak ada sekolah yang cocok dengan "tidak ada".');
  });

  it('Enter memilih hasil pertama, Escape membatalkan ketikan, tombol hapus kembali ke semua', async () => {
    const wrapper = mountBox();
    const input = wrapper.find('input');
    await input.trigger('focus');
    await input.setValue('padang');
    await input.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('update:modelValue')).toEqual([['3']]);

    await wrapper.setProps({ modelValue: '3' });
    expect(input.element.value).toBe('Politeknik Negeri Padang');
    await input.trigger('focus');
    await input.setValue('smk');
    await input.trigger('keydown', { key: 'Escape' });
    expect(input.element.value).toBe('Politeknik Negeri Padang');
    expect(input.attributes('aria-expanded')).toBe('false');

    await wrapper.find('button[aria-label="Hapus pilihan sekolah"]').trigger('click');
    expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['']);
    wrapper.unmount();
  });

  it('saat sudah ada pilihan, fokus memilih seluruh teks supaya ketikan baru menggantikannya', async () => {
    const wrapper = mountBox('3');
    const input = wrapper.find('input');
    await input.trigger('focus');
    expect([input.element.selectionStart, input.element.selectionEnd]).toEqual([0, 'Politeknik Negeri Padang'.length]);
    wrapper.unmount();
  });

  it('panah bawah menyorot pilihan lewat aria-activedescendant', async () => {
    const wrapper = mountBox();
    const input = wrapper.find('input');
    await input.trigger('keydown', { key: 'ArrowDown' });
    await input.trigger('keydown', { key: 'ArrowDown' });
    expect(input.attributes('aria-activedescendant')).toBe('sekolah-daftar-1');
    expect(wrapper.find('#sekolah-daftar-1').text()).toContain('SMK Negeri 1 Salatiga');
    wrapper.unmount();
  });
});

// Mode pilih satu yang wajib (2026-11-11, laporan nurturing): tanpa Semua, ketikan dikirim untuk pencarian di server.
describe('isian pilih satu yang bisa diketik', () => {
  const people = [
    { value: 4, label: 'Ferry Siagian (PKL-2026-0159)', hint: 'OP CNC' },
    { value: 5, label: 'Mega Oktaviani (PKL-2026-0010)', hint: 'Produksi' },
  ];
  const mountPicker = (props = {}) => {
    const updates = [];
    const wrapper = mount(FilterCombobox, {
      props: {
        id: 'peserta', options: people, noun: 'peserta', allOption: false, placeholder: 'Ketik nama atau kode peserta',
        modelValue: null, 'onUpdate:modelValue': (v) => { updates.push(v); wrapper.setProps({ modelValue: v }); }, ...props,
      },
      attachTo: document.body,
    });
    return { wrapper, updates };
  };

  it('tanpa pilihan Semua; ketikan dikirim sebagai pencarian dan memilih menyimpan id peserta', async () => {
    const { wrapper, updates } = mountPicker();
    const input = wrapper.find('input');
    expect(input.attributes('placeholder')).toBe('Ketik nama atau kode peserta');
    await input.trigger('focus');
    expect(optionTexts(wrapper)).toEqual(['Ferry Siagian (PKL-2026-0159)OP CNC', 'Mega Oktaviani (PKL-2026-0010)Produksi']);
    await input.setValue('mega');
    expect(wrapper.emitted('search').at(-1)).toEqual(['mega']);
    expect(optionTexts(wrapper)).toEqual(['Mega Oktaviani (PKL-2026-0010)Produksi']);
    await input.trigger('keydown', { key: 'Enter' });
    expect(updates).toEqual([5]);
    expect(input.element.value).toBe('Mega Oktaviani (PKL-2026-0010)');
    // Daftar dari server dikembalikan lengkap setelah memilih.
    expect(wrapper.emitted('search').at(-1)).toEqual(['']);
    wrapper.unmount();
  });

  it('pilihan tetap tertulis walau hasil pencarian server berganti; hapus mengosongkan ke null', async () => {
    const { wrapper, updates } = mountPicker({ modelValue: 4 });
    const input = wrapper.find('input');
    expect(input.element.value).toBe('Ferry Siagian (PKL-2026-0159)');
    await wrapper.setProps({ options: [people[1]] });
    expect(input.element.value).toBe('Ferry Siagian (PKL-2026-0159)');
    await wrapper.find('button[aria-label="Hapus pilihan peserta"]').trigger('click');
    expect(updates.at(-1)).toBeNull();
    wrapper.unmount();
  });

  it('daftar kosong menulis teks kosong; saat memuat tanpa hasil menulis Memuat', async () => {
    const { wrapper } = mountPicker({ options: [], emptyText: 'Belum ada peserta Aktif yang bisa dilaporkan.' });
    await wrapper.find('input').trigger('focus');
    expect(wrapper.text()).toContain('Belum ada peserta Aktif yang bisa dilaporkan.');
    await wrapper.setProps({ loading: true });
    expect(wrapper.text()).toContain('Memuat peserta…');
    wrapper.unmount();
  });
});

// Mode ketik dulu (2026-11-12, isian Peserta rolling dan nurturing): daftar baru muncul setelah huruf pertama diketik.
describe('isian cari yang menunggu ketikan', () => {
  const people = [
    { value: 4, label: 'Ida Bagus Made Jaya (PKL-2026-0001)', hint: 'Integrator Electrical' },
    { value: 5, label: 'Mega Oktaviani (PKL-2026-0010)', hint: 'Produksi' },
  ];
  const mountSearch = (modelValue = null) => {
    const updates = [];
    const wrapper = mount(FilterCombobox, {
      props: {
        id: 'peserta', options: people, noun: 'peserta', allOption: false, typeToSearch: true, modelValue,
        'onUpdate:modelValue': (v) => { updates.push(v); wrapper.setProps({ modelValue: v }); },
      },
      attachTo: document.body,
    });
    return { wrapper, updates };
  };

  it('ditekan atau panah bawah tidak membuka daftar; huruf pertama langsung menampilkan yang cocok', async () => {
    const { wrapper, updates } = mountSearch();
    const input = wrapper.find('input');
    expect(wrapper.find('button[aria-label="Tampilkan daftar peserta"]').exists()).toBe(false);
    await input.trigger('focus');
    await input.trigger('click');
    await input.trigger('keydown', { key: 'ArrowDown' });
    expect(input.attributes('aria-expanded')).toBe('false');
    await input.setValue('m');
    expect(input.attributes('aria-expanded')).toBe('true');
    expect(optionTexts(wrapper)).toEqual(['Ida Bagus Made Jaya (PKL-2026-0001)Integrator Electrical', 'Mega Oktaviani (PKL-2026-0010)Produksi']);
    await input.setValue('ida jaya');
    expect(optionTexts(wrapper)).toEqual(['Ida Bagus Made Jaya (PKL-2026-0001)Integrator Electrical']);
    await input.setValue('');
    expect(input.attributes('aria-expanded')).toBe('false');
    await input.setValue('oktav');
    await input.trigger('keydown', { key: 'Enter' });
    expect(updates).toEqual([5]);
    wrapper.unmount();
  });

  it('saat sudah ada pilihan, menekan isian tidak membuka daftar; tombol hapus mengosongkan', async () => {
    const { wrapper, updates } = mountSearch(4);
    const input = wrapper.find('input');
    expect(input.element.value).toBe('Ida Bagus Made Jaya (PKL-2026-0001)');
    await input.trigger('focus');
    expect(input.attributes('aria-expanded')).toBe('false');
    await wrapper.find('button[aria-label="Hapus pilihan peserta"]').trigger('click');
    expect(updates.at(-1)).toBeNull();
    expect(input.attributes('aria-expanded')).toBe('false');
    wrapper.unmount();
  });
});
