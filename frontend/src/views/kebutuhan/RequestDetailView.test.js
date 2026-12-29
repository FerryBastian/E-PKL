import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';
import { closeRequest, getRequest } from '../../api/requests';
import { DRAWER_FOOTER } from '../../lib/detail-modal';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';
import RequestDetailView from './RequestDetailView.vue';

const route = reactive({ name: 'kebutuhan-detail', params: { id: '4' }, query: {} });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/requests');

const request = (patch = {}) => ({
  id: 4, nomor: 'REQ-2026-0004', status: 'dibuka', jumlah: 3, jenis: 'rutin', periodeMulai: '2026-12-01', periodeSelesai: '2027-05-31',
  alasan: 'Pengganti.', persyaratan: null, batasPendaftaran: '2026-11-30', pendaftaranDitutup: false, majors: [{ id: 1, name: 'Teknik Mesin' }],
  division: { id: 2, name: 'Produksi' }, workshop: null, pic: { id: 5, name: 'PIC Produksi' }, reviewer: null, reviewNote: null,
  submittedAt: null, closedAt: null, closer: null, closeReason: null, terisi: 1, pelamarMenunggu: 2, ...patch,
});
const open = async (role) => {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, name: 'Akun', role };
  const wrapper = mount(RequestDetailView, { attachTo: document.body, global: { stubs: { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, RequestFormDialog: true, AddApplicantDialog: true } } });
  await flushPromises();
  return wrapper;
};
// Tombol aksi halaman, bukan tombol di dalam dialog (dialog selalu ada di DOM).
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text && !b.element.closest('dialog'));

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
});

// Alur umum tahap 3 (2026-11-11): HRD menutup pendaftaran sebelum kuota penuh.
describe('tutup pendaftaran kuota', () => {
  it('hanya HRD pada kuota Dibuka; dialog menyebut pelamar yang belum diputuskan dan mengirim alasan', async () => {
    getRequest.mockResolvedValue(request());
    expect(button(await open('divisi'), 'Tutup pendaftaran')).toBeUndefined();
    const wrapper = await open('hrd');
    await button(wrapper, 'Tutup pendaftaran').trigger('click');
    const dialog = wrapper.find('dialog[open]');
    expect(dialog.text()).toContain('Sudah diterima 1 dari 3 peserta.');
    expect(dialog.text()).toContain('2 calon peserta PKL belum diputuskan');
    closeRequest.mockResolvedValue(request({
      status: 'terpenuhi', closedAt: '2026-11-11T03:00:00.000Z', closer: { id: 1, name: 'Bu HRD' }, closeReason: 'Sudah cukup dari jalur lain.',
    }));
    await dialog.find('textarea').setValue('Sudah cukup dari jalur lain.');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(closeRequest).toHaveBeenCalledWith(4, { alasan: 'Sudah cukup dari jalur lain.' });
    expect(wrapper.text()).toContain('Bu HRD menutup pendaftaran');
    expect(wrapper.text()).toContain('dengan 1 dari 3 peserta diterima');
    expect(wrapper.text()).toContain('Alasan: Sudah cukup dari jalur lain.');
    expect(wrapper.text()).toContain('Ditutup HRD');
    expect(button(wrapper, 'Tutup pendaftaran')).toBeUndefined();
  });

  it('galat alasan dari server tampil di isiannya', async () => {
    getRequest.mockResolvedValue(request());
    const wrapper = await open('hrd');
    await button(wrapper, 'Tutup pendaftaran').trigger('click');
    closeRequest.mockRejectedValue(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'alasan', message: 'Tulis alasan minimal 5 karakter.' }] }));
    await wrapper.find('dialog[open] form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('dialog[open]').text()).toContain('Tulis alasan minimal 5 karakter.');
  });
});

describe('review kuota', () => {
  it('jumlah yang disahkan dibatasi usulan Divisi', async () => {
    getRequest.mockResolvedValue(request({ status: 'diajukan', pelamarMenunggu: 0, terisi: 0 }));
    const wrapper = await open('hrd');
    await button(wrapper, 'Setujui').trigger('click');
    const input = wrapper.find('dialog[open] input[type="number"]');
    expect(input.attributes('max')).toBe('3');
    expect(wrapper.find('dialog[open]').text()).toContain('Diajukan 3 peserta. Boleh dikurangi, tidak bisa melebihi usulan.');
  });
});

// Istilah sama dengan portal publik (2026-11-18): kebutuhan yang dibuka adalah program PKL, kuota adalah jumlah tempatnya.
describe('buka program PKL', () => {
  it('kebutuhan Disetujui dibuka sebagai program PKL dengan kuota pesertanya', async () => {
    getRequest.mockResolvedValue(request({ status: 'disetujui', batasPendaftaran: null, pelamarMenunggu: 0, terisi: 0 }));
    const wrapper = await open('hrd');
    expect(wrapper.text()).not.toMatch(/buka kuota/i);
    await button(wrapper, 'Buka program PKL').trigger('click');
    const dialog = wrapper.find('dialog[open]');
    expect(dialog.text()).toContain('Buka program PKL');
    expect(dialog.text()).toContain('Program PKL dengan kuota 3 peserta tampil di portal publik sampai batas pendaftaran.');
  });
});

// HRD merevisi pengajuan sendiri (permintaan klien 2026-11-20); Minta revisi ke Divisi dihapus.
describe('review pengajuan Diajukan', () => {
  it('HRD mendapat Setujui, Ubah pengajuan, dan Tolak tanpa Minta revisi', async () => {
    getRequest.mockResolvedValue(request({ status: 'diajukan', batasPendaftaran: null }));
    const wrapper = await open('hrd');
    expect(button(wrapper, 'Minta revisi')).toBeUndefined();
    expect(['Setujui', 'Ubah pengajuan', 'Tolak'].every((t) => button(wrapper, t))).toBe(true);
    expect(wrapper.findComponent({ name: 'RequestFormDialog' }).exists()).toBe(true);
  });

  it('Divisi tidak bisa mengubah pengajuan yang sudah Diajukan', async () => {
    getRequest.mockResolvedValue(request({ status: 'diajukan', batasPendaftaran: null }));
    expect(button(await open('divisi'), 'Ubah pengajuan')).toBeUndefined();
  });
});

// HRD mendaftarkan pelamar di program yang sudah ditutup (persetujuan klien 2026-11-20).
describe('tambah peserta di program tertutup', () => {
  it('hanya HRD, dan hanya untuk program Terpenuhi atau Dibuka yang batas daftarnya lewat', async () => {
    getRequest.mockResolvedValue(request({ status: 'terpenuhi' }));
    expect(button(await open('hrd'), 'Tambah peserta')).toBeDefined();
    expect(button(await open('divisi'), 'Tambah peserta')).toBeUndefined();
    getRequest.mockResolvedValue(request({ status: 'dibuka', pendaftaranDitutup: true }));
    expect(button(await open('hrd'), 'Tambah peserta')).toBeDefined();
    getRequest.mockResolvedValue(request({ status: 'dibuka', pendaftaranDitutup: false }));
    expect(button(await open('hrd'), 'Tambah peserta')).toBeUndefined();
  });
});

// Laci detail untuk HRD (permintaan pengguna 2026-12-29).
describe('laci HRD', () => {
  it('tombol keputusan berada di kaki laci, dan berhasil selalu disertai toast', async () => {
    getRequest.mockResolvedValue(request({ status: 'dibuka' }));
    const footer = document.body.appendChild(document.createElement('div'));
    setActivePinia(createPinia());
    useAuthStore().user = { id: 1, name: 'Akun', role: 'hrd' };
    const wrapper = mount(RequestDetailView, {
      attachTo: document.body,
      global: { provide: { [DRAWER_FOOTER]: ref(footer) }, stubs: { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, RequestFormDialog: true, AddApplicantDialog: true } },
    });
    await flushPromises();
    expect(footer.textContent).toContain('Tutup pendaftaran');
    footer.querySelector('button').click();
    await flushPromises();
    closeRequest.mockResolvedValue(request({ status: 'terpenuhi' }));
    await wrapper.find('dialog[open] form').trigger('submit');
    await flushPromises();
    expect(useToastStore().items.map((t) => t.message)).toEqual(['Pendaftaran ditutup.']);
    wrapper.unmount();
    footer.remove();
  });

  it('menyebut batas daftar yang lewat dan kuota kosong', async () => {
    getRequest.mockResolvedValue(request({ pendaftaranDitutup: true, batasPendaftaran: '2020-01-01' }));
    const wrapper = await open('hrd');
    expect(wrapper.text()).toMatch(/sudah lewat \d+ hari/);
    expect(wrapper.text()).toContain('Masih ada 2 kuota kosong.');
    expect(wrapper.text()).toContain('1 dari 3 terisi');
  });
});
