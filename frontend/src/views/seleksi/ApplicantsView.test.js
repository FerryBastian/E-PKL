import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listApplicantGroups, listApplicantSchoolGroups, listApplicants } from '../../api/applicants';
import { listMajors } from '../../api/references';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import ApplicantGroup from './ApplicantGroup.vue';
import ApplicantsView from './ApplicantsView.vue';
import IndividualApplicantsView from './IndividualApplicantsView.vue';

const route = reactive({ name: 'seleksi', query: {}, params: {}, matched: [{ name: 'seleksi' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/applicants');
vi.mock('../../api/references');
vi.mock('../../api/requests');
vi.mock('../../api/schools');

const stubs = { RouterLink: RouterLinkStub, DetailOutlet: true, ListToolbar: true, StatusTabs: true, ListPager: true, ViewToggle: true };

// Daftar dari test sebelumnya ikut memuat ulang saat query rute bersama berubah, jadi dilepas setiap selesai.
enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.resetAllMocks();
  setActivePinia(createPinia());
  route.query = {};
  listApplicantGroups.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listApplicantSchoolGroups.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listApplicants.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listRequests.mockResolvedValue({ items: [] });
  listSchools.mockResolvedValue({ items: [] });
  listMajors.mockResolvedValue({ items: [] });
});

// Urutan Seleksi pelamar yang rapi (2026-11-14): yang masih diproses di atas, yang sudah diputuskan di bawah.
describe('urutan Seleksi pelamar', () => {
  it('daftar semua pelamar meminta urutan prioritas', async () => {
    route.query = { tampilan: 'semua' };
    mount(ApplicantsView, { global: { stubs } });
    await flushPromises();
    expect(listApplicants).toHaveBeenCalledWith(expect.objectContaining({ source: 'sekolah', sort: 'prioritas' }));
    expect(listApplicantGroups).not.toHaveBeenCalled();
  });

  it('daftar per kuota meminta kelompoknya; urutan kelompok ditentukan server', async () => {
    route.query = { tampilan: 'kuota' };
    mount(ApplicantsView, { global: { stubs } });
    await flushPromises();
    expect(listApplicantGroups).toHaveBeenCalledWith(expect.objectContaining({ source: 'sekolah' }));
    expect(listApplicantSchoolGroups).not.toHaveBeenCalled();
  });

  it('pelamar di dalam satu kelompok kuota juga diminta dengan urutan prioritas', async () => {
    const group = { request: { id: 7, nomor: 'REQ-1', jumlah: 4, terisi: 1, division: { name: 'Produksi' }, workshop: null, periodeMulai: '2026-12-01', periodeSelesai: '2027-05-01' }, statusCounts: {}, total: 0 };
    mount(ApplicantGroup, { props: { group, filters: {}, defaultOpen: true }, global: { stubs } });
    await flushPromises();
    expect(listApplicants).toHaveBeenCalledWith(expect.objectContaining({ requestId: 7, source: 'sekolah', sort: 'prioritas' }));
  });
});

// Pendaftaran instansi dan mandiri dipisah (permintaan pengguna 2026-11-17).
describe('Pendaftaran instansi', () => {
  it('bawaan per instansi, hanya pengajuan instansi; kelompok memuat pelamar instansi itu', async () => {
    const group = { school: { id: 4, name: 'SMK Bermou', city: 'Salatiga' }, total: 3, pengajuan: 2, statusCounts: { pengajuan_masuk: 2, diterima: 1 } };
    listApplicantSchoolGroups.mockResolvedValue({ items: [group], meta: { total: 1, statusCounts: {} } });
    const wrapper = mount(ApplicantsView, { global: { stubs } });
    await flushPromises();
    expect(listApplicantSchoolGroups).toHaveBeenCalledWith(expect.objectContaining({ source: 'sekolah' }));
    const header = wrapper.findComponent(ApplicantGroup);
    expect(header.props('kind')).toBe('instansi');
    expect(header.text()).toContain('SMK Bermou');
    expect(header.text()).toContain('Salatiga · 2 pengajuan, 3 siswa');
    expect(header.text()).toContain('2 perlu diputuskan');
    expect(listApplicants).toHaveBeenCalledWith(expect.objectContaining({ schoolId: 4, source: 'sekolah', sort: 'prioritas' }));
  });

  it('pendaftar mandiri yang menunggu keputusan disebut dengan tautan ke Pendaftaran mandiri', async () => {
    listApplicants.mockImplementation(async (params) => (params.source === 'siswa'
      ? { items: [], meta: { total: 3, statusCounts: { pengajuan_masuk: 2, interview: 1, ditolak: 4 } } }
      : { items: [], meta: { total: 0, statusCounts: {} } }));
    const wrapper = mount(ApplicantsView, { global: { stubs } });
    await flushPromises();
    expect(wrapper.text()).toContain('3 mahasiswa yang mendaftar sendiri menunggu keputusan.');
    const link = wrapper.findAllComponents(RouterLinkStub).find((l) => l.text() === 'Buka Pendaftaran mandiri');
    expect(link.props('to')).toEqual({ name: 'seleksi-mandiri', query: { status: 'pengajuan_masuk' } });
  });
});

// Kata "kursi" ditolak klien (2026-11-18): kuota berarti jumlah tempat, kebutuhan yang dibuka disebut program PKL seperti portal publik.
describe('kelompok per kuota', () => {
  const request = (patch) => ({ id: 7, nomor: 'REQ-1', status: 'dibuka', jumlah: 4, terisi: 1, division: { name: 'Produksi' }, workshop: null, periodeMulai: '2026-12-01', periodeSelesai: '2027-05-01', ...patch });
  const ana = { id: 51, nama: 'Ana', noRegistrasiPeserta: 'REG-1-01', status: 'pengajuan_masuk', interviews: [], major: { name: 'Teknik Mesin' }, application: { submittedAt: '2026-11-16T03:00:00Z', school: { name: 'SMK Bermou' }, request: { division: { name: 'Produksi' }, workshop: null } } };

  it('menyebut berapa dari kuotanya yang sudah terisi', async () => {
    const group = { request: request(), statusCounts: {}, total: 0 };
    const wrapper = mount(ApplicantGroup, { props: { group, filters: {} }, global: { stubs } });
    await flushPromises();
    expect(wrapper.text()).toContain('Terisi 1 dari 4 kuota');
    expect(wrapper.text()).not.toMatch(/kursi/i);
  });

  it('kuota penuh dengan calon peserta PKL yang menunggu memberi peringatan tanpa kata kursi', async () => {
    listApplicants.mockResolvedValue({ items: [ana], meta: { total: 1, statusCounts: { pengajuan_masuk: 1 } } });
    const group = { request: request({ jumlah: 2, terisi: 2 }), statusCounts: { pengajuan_masuk: 1 }, total: 1 };
    const wrapper = mount(ApplicantGroup, { props: { group, filters: {}, defaultOpen: true }, global: { stubs } });
    await flushPromises();
    expect(wrapper.text()).toContain('Kuota penuh, 2 dari 2 terisi');
    expect(wrapper.text()).toContain('Kuota program PKL ini sudah penuh. Calon peserta PKL yang belum diputuskan tidak bisa diterima lagi.');
    expect(wrapper.text()).not.toMatch(/kursi/i);
  });
});

describe('Pendaftaran mandiri', () => {
  const rina = {
    id: 31, nama: 'Rina Mandiri', noRegistrasiPeserta: 'REG-2026-0003-01', status: 'pengajuan_masuk', interviews: [],
    major: { name: 'Teknik Mesin' }, studentDetail: { jenjang: 's1', semester: 6, cv: { id: 81, originalName: 'cv.pdf' }, ktm: { id: 82, originalName: 'ktm.png' } },
    application: { source: 'siswa', submittedAt: '2026-11-16T03:00:00Z', school: { name: 'Universitas Uji' }, request: { nomor: 'REQ-2026-0016', division: { name: 'Produksi' }, workshop: { name: 'WS CNC' } } },
  };

  it('satu baris per orang: hanya pendaftar mandiri, kampus, prodi, jenjang, penempatan, dan berkas; detail di menunya sendiri', async () => {
    route.name = 'seleksi-mandiri';
    route.matched = [{ name: 'seleksi-mandiri' }];
    listApplicants.mockResolvedValue({ items: [rina], meta: { total: 1, statusCounts: { pengajuan_masuk: 1 } } });
    const wrapper = mount(IndividualApplicantsView, { global: { stubs: { ...stubs, SelectionBar: true, ApplicantBulkDialog: true } } });
    await flushPromises();
    expect(listApplicants).toHaveBeenCalledWith(expect.objectContaining({ source: 'siswa', sort: 'prioritas' }));
    const row = wrapper.find('tbody tr');
    expect(row.text()).toContain('Universitas Uji');
    expect(row.text()).toContain('Teknik Mesin, S1, semester 6');
    expect(row.text()).toContain('Produksi, WS CNC');
    expect(row.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'seleksi-mandiri-detail', params: { id: 31 } });
    const cv = row.findAll('button').find((b) => b.text() === 'CV');
    await cv.trigger('click');
    const { useFilePreviewStore } = await import('../../stores/file-preview');
    expect(useFilePreviewStore().target).toMatchObject({ key: 81, name: 'cv.pdf' });
    route.name = 'seleksi';
    route.matched = [{ name: 'seleksi' }];
  });
  it('siswa SMK/SMA yang mendaftar sendiri tampil dengan kelas dan telepon sekolah, tanpa tombol berkas', async () => {
    route.name = 'seleksi-mandiri';
    route.matched = [{ name: 'seleksi-mandiri' }];
    const budi = {
      ...rina, id: 32, nama: 'Budi Siswa', major: { name: 'Teknik Mesin' },
      studentDetail: { kategori: 'siswa', kelas: 11, teleponInstansi: '0298-123456', cv: null, ktm: null },
      application: { ...rina.application, school: { name: 'SMK Uji' } },
    };
    listApplicants.mockResolvedValue({ items: [budi], meta: { total: 1, statusCounts: { pengajuan_masuk: 1 } } });
    const wrapper = mount(IndividualApplicantsView, { global: { stubs: { ...stubs, SelectionBar: true, ApplicantBulkDialog: true } } });
    await flushPromises();
    const row = wrapper.find('tbody tr');
    expect(row.text()).toContain('Teknik Mesin, kelas XI');
    expect(row.text()).toContain('Telp. sekolah 0298-123456');
    expect(row.findAll('button').map((b) => b.text())).not.toContain('CV');
    route.name = 'seleksi';
    route.matched = [{ name: 'seleksi' }];
  });
});
