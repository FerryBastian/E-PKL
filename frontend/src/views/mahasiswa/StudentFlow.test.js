import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { me } from '../../api/auth';
import { applyAsStudent, becomeStudent, cancelStudentAccount, getStudentProfile, listMyApplications, saveStudentProfile } from '../../api/students';
import { backOverride } from '../../lib/back-navigation';
import StudentApplicationDialog from '../../components/StudentApplicationDialog.vue';
import { useAuthStore } from '../../stores/auth';
import AccountTypeView from './AccountTypeView.vue';
import StudentApplicationsView from './StudentApplicationsView.vue';

// Jalur mahasiswa melamar sendiri (2026-11-11).
const route = reactive({ name: 'jenis-akun', params: {}, query: { redirect: '/cari-lowongan/7?daftar=1' } });
const replace = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace }) }));
vi.mock('../../api/students');
vi.mock('../../api/auth');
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
    expect(becomeStudent).toHaveBeenCalledWith('mahasiswa');
    expect(auth.refreshSession).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith({ name: 'profil-mahasiswa', query: { redirect: '/cari-lowongan/7?daftar=1', jenis: 'mahasiswa' } });
  });

  // Siswa SMK/SMA boleh mendaftar sendiri sejak 2026-11-17; kategorinya dibawa ke form profil.
  it('memilih siswa SMK/SMA membuka form profil siswa', async () => {
    const auth = useAuthStore();
    auth.user = { id: 1, role: 'pemohon', school: null };
    auth.refreshSession = vi.fn().mockResolvedValue(true);
    becomeStudent.mockResolvedValue({ data: { role: 'mahasiswa', kategori: 'siswa' } });
    const wrapper = mount(AccountTypeView, { global: { stubs } });
    await wrapper.findAll('button').find((b) => b.text() === 'Lanjut sebagai siswa').trigger('click');
    await flushPromises();
    expect(becomeStudent).toHaveBeenCalledWith('siswa');
    expect(replace).toHaveBeenCalledWith({ name: 'profil-mahasiswa', query: { redirect: '/cari-lowongan/7?daftar=1', jenis: 'siswa' } });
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

  it('siswa SMK/SMA cukup mengirim motivasi; tanpa surat pengantar dan jenis magang', async () => {
    getStudentProfile.mockResolvedValue(profile({
      kategori: 'siswa', nim: '0012345678', jenjang: null, semester: null, kelas: 11, guruPembimbing: 'Pak Harto', teleponInstansi: '0298-123456',
      school: { name: 'SMK Uji' },
    }));
    const wrapper = await open();
    expect(wrapper.text()).toContain('Rina, NISN 0012345678');
    expect(wrapper.text()).toContain('kelas XI, SMK Uji');
    expect(wrapper.find('input[value="mbkm"]').exists()).toBe(false);
    applyAsStudent.mockResolvedValue({ noRegistrasi: 'REG-2026-0010' });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(applyAsStudent).toHaveBeenCalledWith({ requestId: 7, motivasi: '' });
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
    const cards = wrapper.findAll('ul[aria-label="Lamaran saya"] > li');
    expect(cards[0].text()).toContain('Universitas Uji belum punya MOU aktif dengan DTECH');
    expect(cards[1].text()).toContain('Jadwal interview');
    expect(cards[1].find('a[href="https://zoom.us/j/1"]').exists()).toBe(true);
    expect(cards[2].text()).toContain('Kuota sudah penuh.');
    expect(cards[3].text()).toContain('PKL-2026-0200');
    expect(cards[3].text()).toContain('Unduh sertifikat');
    expect(wrapper.text()).toContain('Cari program PKL');
  });

  it('jejak tahap menunjukkan posisi lamaran dan langkah berikutnya', async () => {
    const wrapper = await render([
      item({ id: 1 }),
      item({ id: 2, status: 'diterima', peserta: { kodePeserta: 'PKL-2026-0159', status: 'menunggu_data', tanggalMasuk: '2026-11-16', tanggalSelesai: '2027-02-14' } }),
      item({ id: 3, status: 'diterima', peserta: { kodePeserta: 'PKL-2026-0159', status: 'aktif', tanggalMasuk: '2026-11-16', tanggalSelesai: '2027-02-14' } }),
      item({ id: 4, status: 'ditolak', alasanDitolak: 'Kuota sudah penuh.', mouKampusAktif: false }),
    ]);
    const cards = wrapper.findAll('ul[aria-label="Lamaran saya"] > li');
    const current = (card) => card.find('[aria-current="step"]').text();
    expect(current(cards[0])).toContain('Pengajuan Masuk');
    expect(cards[0].text()).toContain('Lamaran Anda sedang diperiksa HRD.');
    expect(current(cards[1])).toContain('Diterima');
    expect(cards[1].text()).toContain('Lengkapi data diri dan dokumen');
    expect(current(cards[2])).toContain('Aktif');
    expect(cards[2].text()).toContain('Magang Anda sedang berjalan sampai 14 Feb 2027.');
    expect(current(cards[3])).toContain('Tidak diterima');
    expect(cards[3].text()).toContain('Kuota sudah penuh.');
    expect(cards[3].text()).not.toContain('belum punya MOU');
  });

  it('lamaran masih diproses: tombol Cari lowongan hilang; lamaran ditolak HRD membuat profil dimuat ulang', async () => {
    const pending = { id: 1, requestId: 7, noRegistrasi: 'REG-2026-0009', perusahaan: 'DTECH', penempatan: 'Produksi' };
    useAuthStore().user = { id: 5, role: 'mahasiswa', studentProfile: true, pklBerjalan: false, lamaranAktif: pending };
    expect((await render([item({ id: 1 })])).text()).not.toContain('Cari lowongan');
    expect(me).not.toHaveBeenCalled();

    me.mockResolvedValue({ id: 5, role: 'mahasiswa', studentProfile: true, pklBerjalan: false, lamaranAktif: null });
    const wrapper = await render([item({ id: 1, status: 'ditolak', alasanDitolak: 'Kuota sudah penuh.' })]);
    await flushPromises();
    expect(me).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain('Cari program PKL');
  });

  it('magang berjalan: tombol Cari lowongan hilang dan catatan MOU menyebut masa magang', async () => {
    useAuthStore().user = { id: 5, role: 'mahasiswa', studentProfile: true, pklBerjalan: true };
    const wrapper = await render([
      item({ status: 'diterima', mouKampusAktif: false, peserta: { kodePeserta: 'PKL-2026-0159', status: 'aktif', tanggalMasuk: '2026-11-11', tanggalSelesai: '2027-02-14' } }),
    ]);
    expect(wrapper.text()).not.toContain('Cari lowongan');
    expect(wrapper.text()).toContain('MOU wajib dilengkapi selama Anda magang.');
    expect(me).not.toHaveBeenCalled();
  });

  it('lamaran baru diterima saat masih masuk: profil dimuat ulang supaya menu ikut berubah', async () => {
    useAuthStore().user = { id: 5, role: 'mahasiswa', studentProfile: true, pklBerjalan: false };
    me.mockResolvedValue({ id: 5, role: 'mahasiswa', studentProfile: true, pklBerjalan: true });
    const wrapper = await render([item({ status: 'diterima', peserta: { kodePeserta: 'PKL-2026-0159', status: 'menunggu_data', tanggalMasuk: '2026-11-11', tanggalSelesai: '2027-02-14' } })]);
    await flushPromises();
    expect(me).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).not.toContain('Cari lowongan');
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
  // Salah pilih jenis akun (2026-11-17): selama profil pertama belum disimpan, tombol Kembali membatalkan pilihannya.
  it('profil pertama: tombol Kembali membatalkan pilihan jenis akun dan membuka lagi halaman pilihan', async () => {
    const { listMajors } = await import('../../api/references');
    listMajors.mockResolvedValue({ items: [] });
    const { default: StudentProfileView } = await import('./StudentProfileView.vue');
    const auth = useAuthStore();
    auth.user = { id: 7, name: 'Ferry', email: 'ferry@gmail.com', role: 'mahasiswa' };
    auth.refreshSession = vi.fn().mockResolvedValue(true);
    getStudentProfile.mockResolvedValue(null);
    cancelStudentAccount.mockResolvedValue({ data: { role: 'pemohon' } });
    const wrapper = mount(StudentProfileView, { global: { stubs } });
    await flushPromises();
    expect(backOverride.value).toBeTypeOf('function');
    await backOverride.value();
    await flushPromises();
    expect(cancelStudentAccount).toHaveBeenCalled();
    expect(auth.refreshSession).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith({ name: 'jenis-akun', query: { redirect: '/cari-lowongan/7?daftar=1' } });
    wrapper.unmount();
    expect(backOverride.value).toBeNull();

    // Profil yang sudah tersimpan: Kembali bekerja seperti biasa.
    getStudentProfile.mockResolvedValue({
      ...profile(), phone: '0812', majorId: 1, cvFileId: 1, ktmFileId: 2, transkripFileId: null, school: { name: 'Univ', type: 'universitas' },
    });
    const lama = mount(StudentProfileView, { global: { stubs } });
    await flushPromises();
    expect(backOverride.value).toBeNull();
    lama.unmount();
  });

  // Siswa SMK/SMA (2026-11-17): isian ringkas tanpa berkas; kategori dari pilihan di halaman jenis akun.
  it('profil siswa: NISN, jurusan, kelas, guru pembimbing, dan telepon sekolah; tanpa CV dan KTM', async () => {
    const { listMajors } = await import('../../api/references');
    listMajors.mockResolvedValue({ items: [{ id: 1, name: 'Teknik Mesin' }] });
    const { default: StudentProfileView } = await import('./StudentProfileView.vue');
    useAuthStore().user = { id: 6, name: 'Budi', email: 'budi@gmail.com', role: 'mahasiswa' };
    useAuthStore().reloadProfile = vi.fn().mockResolvedValue(true);
    route.query = { jenis: 'siswa' };
    getStudentProfile.mockResolvedValue(null);
    const wrapper = mount(StudentProfileView, { global: { stubs: { ...stubs, InstitutionNameInput: true } } });
    await flushPromises();
    const labels = wrapper.findAll('label').map((l) => l.text());
    expect(labels).toEqual(expect.arrayContaining(['NISN', 'Jurusan', 'Kelas', 'Guru pembimbing', 'Telepon sekolah']));
    expect(wrapper.text()).not.toContain('Berkas lamaran');
    expect(wrapper.find('#m-cv').exists()).toBe(false);
    expect(wrapper.text()).toContain('Saya masih terdaftar sebagai siswa aktif di sekolah di atas.');

    Object.assign(wrapper.vm.$.setupState.form, {
      nama: 'Budi Santoso', phone: '081234567891', nim: '0012345678', majorId: 1, kelas: 11, guruPembimbing: 'Pak Harto', teleponInstansi: '0298-123456',
      kampusName: 'SMK Uji', kampusType: 'smk', address: 'Jl. Uji', city: 'Salatiga', province: 'Jawa Tengah', aktif: true,
    });
    saveStudentProfile.mockResolvedValue({ kategori: 'siswa' });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(saveStudentProfile).toHaveBeenCalledWith({
      kategori: 'siswa', nama: 'Budi Santoso', phone: '081234567891', nim: '0012345678', majorId: 1, teleponInstansi: '0298-123456',
      kampus: { name: 'SMK Uji', type: 'smk', address: 'Jl. Uji', city: 'Salatiga', province: 'Jawa Tengah', npsn: '', kampusId: '' },
      kelas: 11, guruPembimbing: 'Pak Harto', siswaAktif: true,
    });
    route.query = { redirect: '/cari-lowongan/7?daftar=1' };
  });
});
