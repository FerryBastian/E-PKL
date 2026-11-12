import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { completeNurturing, getNurturing, updateNurturing } from '../../api/nurturings';
import { useAuthStore } from '../../stores/auth';
import NurturingDetailView from './NurturingDetailView.vue';

const route = reactive({ name: 'nurturing-detail', params: { id: '5' }, query: {} });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../api/nurturings');

const nurturing = (patch = {}) => ({
  id: 5, status: 'dilaporkan', kategori: 'absensi', tanggalKejadian: '2026-11-02', kronologi: 'Tidak hadir tiga hari.', createdAt: '2026-11-03T01:00:00.000Z',
  tanggal: null, waktu: null, lokasi: null, kontakHrd: null, hasil: null, catatan: null, cancelReason: null,
  reporter: { id: 2, name: 'PIC Produksi', role: 'divisi' }, completer: null,
  participant: { id: 9, nama: 'Andi', kodePeserta: 'PKL-2026-0009', status: 'aktif', school: { name: 'SMK Contoh' }, division: { name: 'Produksi' }, workshop: null },
  ...patch,
});
const open = async (role) => {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, name: 'Akun', role, division: role === 'divisi' ? { id: 3, name: 'Produksi' } : null };
  const wrapper = mount(NurturingDetailView, { attachTo: document.body, global: { stubs: { RouterLink: { props: ['to'], template: '<a><slot /></a>' } } } });
  await flushPromises();
  return wrapper;
};
const buttons = (wrapper) => wrapper.findAll('button').map((b) => b.text()).filter(Boolean);

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
});

describe('ubah laporan', () => {
  it('HRD dan Divisi pelapor bisa mengubah laporan yang belum selesai; Divisi lain dan laporan selesai tidak', async () => {
    getNurturing.mockResolvedValue(nurturing());
    expect(buttons(await open('hrd'))).toContain('Ubah laporan');
    expect(buttons(await open('divisi'))).not.toContain('Ubah laporan');
    getNurturing.mockResolvedValue(nurturing({ reporter: { id: 1, name: 'Akun', role: 'divisi' } }));
    expect(buttons(await open('divisi'))).toContain('Ubah laporan');
    getNurturing.mockResolvedValue(nurturing({ status: 'selesai', hasil: 'sp1', catatan: 'Sudah dibina.' }));
    expect(buttons(await open('hrd'))).not.toContain('Ubah laporan');
  });

  it('dialog terisi laporan sekarang dan mengirim kategori, tanggal, dan kronologi baru', async () => {
    getNurturing.mockResolvedValue(nurturing());
    updateNurturing.mockResolvedValue(nurturing({ kategori: 'kedisiplinan', kronologi: 'Terlambat dua jam tanpa kabar.' }));
    const wrapper = await open('hrd');
    await wrapper.findAll('button').find((b) => b.text() === 'Ubah laporan').trigger('click');
    const form = wrapper.findAll('dialog form').find((f) => f.text().includes('Bila pesertanya salah'));
    expect(form.find('select').element.value).toBe('absensi');
    expect(form.find('textarea').element.value).toBe('Tidak hadir tiga hari.');
    expect(form.find('button[type="submit"]').attributes('disabled')).toBeDefined();
    await form.find('select').setValue('kedisiplinan');
    await form.find('textarea').setValue('Terlambat dua jam tanpa kabar.');
    await form.trigger('submit');
    await flushPromises();
    expect(updateNurturing).toHaveBeenCalledWith(5, { kategori: 'kedisiplinan', tanggalKejadian: '2026-11-02', kronologi: 'Terlambat dua jam tanpa kabar.' });
    expect(wrapper.text()).toContain('Terlambat dua jam tanpa kabar.');
  });
});

describe('detail nurturing', () => {
  it('HRD menjadwalkan laporan baru; Divisi hanya membaca', async () => {
    getNurturing.mockResolvedValue(nurturing());
    expect(buttons(await open('hrd'))).toEqual(expect.arrayContaining(['Jadwalkan panggilan', 'Batalkan laporan']));
    const divisi = await open('divisi');
    expect(buttons(divisi)).not.toContain('Jadwalkan panggilan');
    expect(divisi.text()).toContain('Menunggu HRD menjadwalkan panggilan siswa.');
  });

  it('mencatat hasil wajib memilih hasil, lalu mengirim hasil dan catatan', async () => {
    getNurturing.mockResolvedValue(nurturing({ status: 'dijadwalkan', tanggal: '2026-11-12', waktu: '09:00', lokasi: 'Ruang HRD', kontakHrd: 'Bu Ani' }));
    completeNurturing.mockRejectedValueOnce(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'hasil', message: 'Pilih hasil nurturing.' }] }));
    const wrapper = await open('hrd');
    expect(buttons(wrapper)).toEqual(expect.arrayContaining(['Catat hasil', 'Ubah jadwal']));
    await wrapper.findAll('button').find((b) => b.text() === 'Catat hasil').trigger('click');
    const form = wrapper.findAll('dialog form').find((f) => f.text().includes('Catatan untuk instansi'));
    await form.find('textarea').setValue('Sudah dibina.');
    await form.trigger('submit');
    await flushPromises();
    expect(form.text()).toContain('Pilih hasil nurturing.');

    completeNurturing.mockResolvedValueOnce(nurturing({ status: 'selesai', hasil: 'sp1', catatan: 'Sudah dibina.' }));
    await form.find('input[value="sp1"]').setValue(true);
    await form.trigger('submit');
    await flushPromises();
    expect(completeNurturing).toHaveBeenLastCalledWith(5, { hasil: 'sp1', catatan: 'Sudah dibina.' });
    expect(wrapper.text()).toContain('SP 1');
  });

  it('hasil Dikembalikan memperingatkan bahwa PKL diakhiri dengan kalimat surat sesuai kategori, lalu menyimpan', async () => {
    getNurturing.mockResolvedValue(nurturing({ status: 'dijadwalkan', kategori: 'kedisiplinan', tanggal: '2026-11-12', waktu: '09:00', lokasi: 'Ruang HRD', kontakHrd: 'Bu Ani' }));
    const wrapper = await open('hrd');
    await wrapper.findAll('button').find((b) => b.text() === 'Catat hasil').trigger('click');
    const form = wrapper.findAll('dialog form').find((f) => f.text().includes('Catatan untuk instansi'));
    expect(form.text()).not.toContain('Menyimpan hasil ini mengakhiri PKL');
    await form.find('input[value="dikembalikan"]').setValue(true);
    expect(form.text()).toContain('Menyimpan hasil ini mengakhiri PKL Andi');
    expect(form.text()).toContain('"mengenai pelanggaran kedisiplinan yang dilakukan oleh siswa"');
    expect(form.findAll('textarea')).toHaveLength(1);
    await form.find('textarea').setValue('Dikembalikan ke sekolah.');
    expect(form.find('button[type="submit"]').text()).toBe('Simpan dan akhiri PKL');

    completeNurturing.mockResolvedValueOnce(nurturing({
      status: 'selesai', kategori: 'kedisiplinan', hasil: 'dikembalikan', catatan: 'Dikembalikan ke sekolah.', participant: { ...nurturing().participant, status: 'dikembalikan' },
    }));
    await form.trigger('submit');
    await flushPromises();
    expect(completeNurturing).toHaveBeenLastCalledWith(5, { hasil: 'dikembalikan', catatan: 'Dikembalikan ke sekolah.' });
    expect(wrapper.text()).toContain('PKL peserta diakhiri dengan status Dikembalikan.');
    expect(wrapper.text()).toContain('Periksa draft surat pengembalian di menu Surat');
  });

  it('hasil Dikembalikan lama yang pesertanya masih Aktif tetap mengarahkan HRD ke Akhiri PKL', async () => {
    getNurturing.mockResolvedValue(nurturing({ status: 'selesai', hasil: 'dikembalikan', catatan: 'Pelanggaran berulang.', tanggal: '2026-11-12', waktu: '09:00', lokasi: 'Ruang HRD', kontakHrd: 'Bu Ani', completer: { name: 'HRD' }, completedAt: '2026-11-12T03:00:00.000Z' }));
    const wrapper = await open('hrd');
    expect(wrapper.text()).toContain('lalu pilih Akhiri PKL');
    expect(buttons(wrapper)).not.toContain('Catat hasil');
  });
});
