import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { applyAsStudent, becomeStudent, getStudentProfile, listMyApplications } from '../../api/students';
import StudentApplicationDialog from '../../components/StudentApplicationDialog.vue';
import { useAuthStore } from '../../stores/auth';
import AccountTypeView from './AccountTypeView.vue';
import StudentApplicationsView from './StudentApplicationsView.vue';

// Jalur mahasiswa melamar sendiri (2026-11-11).
const route = reactive({ name: 'jenis-akun', params: {}, query: { redirect: '/cari-lowongan/7?daftar=1' } });
const replace = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace }) }));
vi.mock('../../api/students');
vi.mock('../../api/references');
vi.mock('../../lib/upload-rules', () => ({ loadUploadRules: () => Promise.resolve({ maxSizeMb: 5, allowedMimes: [], accept: '', hint: '' }), formatSize: (n) => `${n} B` }));

const stubs = { RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' } };
const profile = (patch = {}) => ({
  nama: 'Rina', nim: '2201001', jenjang: 's1', semester: 6, major: { name: 'Teknik Mesin' }, school: { name: 'Universitas Uji' },
  transkrip: null, portofolioUrl: null, lengkap: true, ...patch,
});
const quota = { id: 7, periodeMulai: '2026-12-01', periodeSelesai: '2027-05-31' };

beforeEach(() => {
  vi.clearAllMocks();
  setActivePinia(createPinia());
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
});

describe('pilih jenis akun', () => {
  it('menjadi mahasiswa memperbarui sesi lalu membuka profil dengan tujuan semula', async () => {
    const auth = useAuthStore();
    auth.user = { id: 1, role: 'pemohon', school: null };
    auth.refreshSession = vi.fn().mockResolvedValue(true);
    becomeStudent.mockResolvedValue({ data: { role: 'mahasiswa' } });
    const wrapper = mount(AccountTypeView, { global: { stubs } });
    await wrapper.findAll('button').find((b) => b.text() === 'Lanjut sebagai mahasiswa').trigger('click');
    await flushPromises();
    expect(becomeStudent).toHaveBeenCalled();
    expect(auth.refreshSession).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith({ name: 'profil-mahasiswa', query: { redirect: '/cari-lowongan/7?daftar=1' } });
  });
});

describe('dialog lamar magang', () => {
  const open = async () => {
    const wrapper = mount(StudentApplicationDialog, { props: { quota, open: true }, attachTo: document.body, global: { stubs } });
    await flushPromises();
    return wrapper;
  };

  it('profil belum lengkap: arahkan ke profil, tanpa formulir', async () => {
    getStudentProfile.mockResolvedValue(profile({ lengkap: false }));
    const wrapper = await open();
    expect(wrapper.text()).toContain('Lengkapi profil mahasiswa Anda dulu');
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('surat pengantar dan jenis magang wajib; isian terkirim bersama kuota', async () => {
    getStudentProfile.mockResolvedValue(profile());
    const wrapper = await open();
    expect(wrapper.text()).toContain('Rina, NIM 2201001');
    await wrapper.find('form').trigger('submit');
    expect(applyAsStudent).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Unggah surat pengantar dari kampus.');
    expect(wrapper.text()).toContain('Pilih jenis magang.');

    wrapper.vm.$.setupState.form.suratPengantarFileId = 33;
    await wrapper.find('input[value="mbkm"]').setValue(true);
    applyAsStudent.mockResolvedValue({ noRegistrasi: 'REG-2026-0009' });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(applyAsStudent).toHaveBeenCalledWith({
      requestId: 7, suratPengantarFileId: 33, jenisMagang: 'mbkm', periodeMulai: '2026-12-01', periodeSelesai: '2027-05-31', motivasi: '',
    });
    expect(wrapper.emitted('saved')).toHaveLength(1);
  });

  it('galat kuota dari server tampil di atas formulir', async () => {
    getStudentProfile.mockResolvedValue(profile());
    const wrapper = await open();
    wrapper.vm.$.setupState.form.suratPengantarFileId = 33;
    await wrapper.find('input[value="mandiri"]').setValue(true);
    applyAsStudent.mockRejectedValue(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'majorId', message: 'Jurusan tidak dibuka pada kuota ini.' }] }));
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('Jurusan tidak dibuka pada kuota ini.');
  });
});

describe('lamaran saya', () => {
  const item = (patch = {}) => ({
    id: 3, applicationId: 2, noRegistrasi: 'REG-2026-0009', noRegistrasiPeserta: 'REG-2026-0009-01', submittedAt: '2026-11-11T02:00:00.000Z',
    perusahaan: 'DTECH', kampus: 'Universitas Uji', jurusan: 'Teknik Mesin', penempatan: { division: 'Produksi', workshop: null },
    periodeKuota: { mulai: '2026-12-01', selesai: '2027-05-31' }, periodeDiinginkan: { mulai: '2026-12-01', selesai: '2027-03-31' },
    jenisMagang: 'wajib_kurikulum', status: 'pengajuan_masuk', alasanDitolak: null, interview: null, peserta: null, sertifikatTersedia: false, mouKampusAktif: true, ...patch,
  });
  const render = async (items) => {
    listMyApplications.mockResolvedValue(items);
    const wrapper = mount(StudentApplicationsView, { global: { stubs } });
    await flushPromises();
    return wrapper;
  };

  it('kosong mengajak mencari lowongan', async () => {
    expect((await render([])).text()).toContain('Belum ada lamaran.');
  });

  it('kampus tanpa MOU, jadwal interview, penolakan, dan sertifikat', async () => {
    const wrapper = await render([
      item({ id: 1, mouKampusAktif: false }),
      item({ id: 2, status: 'interview', interview: { scheduledAt: '2026-11-20T02:00:00.000Z', zoomUrl: 'https://zoom.us/j/1' } }),
      item({ id: 3, status: 'ditolak', alasanDitolak: 'Kuota sudah penuh.' }),
      item({ id: 4, status: 'diterima', peserta: { kodePeserta: 'PKL-2026-0200', status: 'selesai', tanggalMasuk: '2026-12-01', tanggalSelesai: '2027-03-31' }, sertifikatTersedia: true }),
    ]);
    const cards = wrapper.findAll('li');
    expect(cards[0].text()).toContain('Universitas Uji belum punya MOU aktif dengan DTECH');
    expect(cards[1].text()).toContain('Jadwal interview');
    expect(cards[1].find('a[href="https://zoom.us/j/1"]').exists()).toBe(true);
    expect(cards[2].text()).toContain('Kuota sudah penuh.');
    expect(cards[3].text()).toContain('PKL-2026-0200');
    expect(cards[3].text()).toContain('Unduh sertifikat');
  });
});

// Profil pertama tidak memakai nama akun Google (sering nama panggilan, 2026-11-11).
describe('profil mahasiswa', () => {
  it('nama lengkap kosong di profil pertama dan terisi dari profil yang sudah ada', async () => {
    const { listMajors } = await import('../../api/references');
    listMajors.mockResolvedValue({ items: [] });
    const { default: StudentProfileView } = await import('./StudentProfileView.vue');
    useAuthStore().user = { id: 5, name: 'Siagian DoAu', email: 'siagian@gmail.com', role: 'mahasiswa' };
    getStudentProfile.mockResolvedValue(null);
    const baru = mount(StudentProfileView, { global: { stubs } });
    await flushPromises();
    expect(baru.find('#m-nama').element.value).toBe('');
    expect(baru.text()).toContain('bukan nama akun Google');

    getStudentProfile.mockResolvedValue({
      ...profile({ nama: 'Siagian Ferry Bastian' }), phone: '081234567890', majorId: 1, cvFileId: null, ktmFileId: null, transkripFileId: null,
      school: { name: 'Institut Teknologi Del', type: 'institut', address: 'Jl. Del', city: 'Toba', province: 'Sumatera Utara' },
    });
    const lama = mount(StudentProfileView, { global: { stubs } });
    await flushPromises();
    expect(lama.find('#m-nama').element.value).toBe('Siagian Ferry Bastian');
  });
});
