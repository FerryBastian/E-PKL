import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ListToolbar from './ListToolbar.vue';

const open = (props = {}, slots = {}) => mount(ListToolbar, { props: { searchLabel: 'Cari pelamar', ...props }, slots, attachTo: document.body });
const filterButton = (w) => w.findAll('button').find((b) => b.text().startsWith('Filter'));

describe('ListToolbar', () => {
  let wrapper;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
  });

  it('pencarian berjalan sendiri setelah berhenti mengetik, dengan spasi tepi dibuang', async () => {
    wrapper = open({ search: '' });
    await wrapper.find('input[type=search]').setValue('  budi ');
    expect(wrapper.emitted('update:search')).toBeUndefined();
    vi.advanceTimersByTime(350);
    expect(wrapper.emitted('update:search')).toEqual([['budi']]);
  });

  it('Enter langsung mencari tanpa menunggu, dan tidak mencari dua kali', async () => {
    wrapper = open({ search: '' });
    const input = wrapper.find('input[type=search]');
    await input.setValue('budi');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('update:search')).toEqual([['budi']]);
    vi.advanceTimersByTime(1000);
    expect(wrapper.emitted('update:search')).toHaveLength(1);
  });

  it('nilai pencarian dari luar (mis. Hapus semua) mengisi kolom tanpa memicu pencarian', async () => {
    wrapper = open({ search: 'budi' });
    await wrapper.setProps({ search: '' });
    expect(wrapper.find('input[type=search]').element.value).toBe('');
    vi.advanceTimersByTime(1000);
    expect(wrapper.emitted('update:search')).toBeUndefined();
  });

  it('tanpa isi filter, tombol Filter tidak tampil', () => {
    wrapper = open();
    expect(filterButton(wrapper)).toBeUndefined();
  });

  it('panel filter tertutup di awal dan terbuka lewat tombol', async () => {
    wrapper = open({}, { default: '<label>Sekolah</label>' });
    expect(wrapper.find('#panel-filter').isVisible()).toBe(false);
    await filterButton(wrapper).trigger('click');
    expect(wrapper.find('#panel-filter').isVisible()).toBe(true);
    expect(filterButton(wrapper).attributes('aria-expanded')).toBe('true');
  });

  it('Escape menutup panel', async () => {
    wrapper = open({}, { default: '<label>Sekolah</label>' });
    await filterButton(wrapper).trigger('click');
    await wrapper.find('#panel-filter').trigger('keydown', { key: 'Escape' });
    expect(wrapper.find('#panel-filter').isVisible()).toBe(false);
  });

  it('filter aktif tampil sebagai chip, bisa dihapus satu per satu atau semuanya', async () => {
    const active = [{ key: 'schoolId', label: 'Sekolah: SMK Contoh' }, { key: 'majorId', label: 'Jurusan: Teknik Mesin' }];
    wrapper = open({ active }, { default: '<label>Sekolah</label>' });
    expect(filterButton(wrapper).text()).toContain('2');
    await wrapper.find('button[aria-label="Hapus filter Sekolah: SMK Contoh"]').trigger('click');
    expect(wrapper.emitted('remove')).toEqual([['schoolId']]);
    await wrapper.findAll('button').find((b) => b.text() === 'Hapus filter').trigger('click');
    expect(wrapper.emitted('clear')).toHaveLength(1);
  });

  it('filter utama tidak dibuatkan chip di layar lebar (isiannya sudah menunjukkan nilai); jumlah hasil tampil', () => {
    const active = [{ key: 'area', label: 'Area: WORKSHOP BENER' }, { key: 'schoolId', label: 'Sekolah: SMK Contoh' }];
    wrapper = open({ active, inlineKeys: ['area'], total: 41, noun: 'peserta' }, { inline: '<select aria-label="Area"></select>', default: '<label>Sekolah</label>' });
    const chips = wrapper.findAll('button[aria-label^="Hapus filter"]').map((b) => [b.attributes('aria-label'), b.element.closest('span').className.includes('md:hidden')]);
    expect(chips).toEqual([['Hapus filter Area: WORKSHOP BENER', true], ['Hapus filter Sekolah: SMK Contoh', false]]);
    // Lencana layar lebar menghitung filter panel saja; lencana HP menghitung semuanya.
    expect(filterButton(wrapper).findAll('span').map((s) => [s.text(), s.classes().includes('md:hidden')])).toEqual([['1', false], ['2', true]]);
    expect(wrapper.text()).toContain('41 peserta');
  });

  it('tanpa filter aktif, baris chip tidak tampil', () => {
    wrapper = open({ active: [] }, { default: '<label>Sekolah</label>' });
    expect(wrapper.text()).not.toContain('Hapus filter');
  });
});
