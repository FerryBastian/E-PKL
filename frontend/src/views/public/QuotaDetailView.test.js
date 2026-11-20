import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { getQuota, listPublicCompanies, listPublicDivisions } from '../../api/public';
import { useAuthStore } from '../../stores/auth';
import QuotaDetailView from './QuotaDetailView.vue';

// Detail lowongan publik (desain ulang 2026-11-11): hero, panel fakta, dan Cara mendaftar per jalur.
const route = reactive({ name: 'lowongan-detail', params: { id: '19' }, query: {}, meta: { layout: 'public-home' } });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn(), resolve: () => ({ href: '/lowongan/19' }) }) }));
vi.mock('../../api/public');

const quota = (patch = {}) => ({
  id: 19, company: { kode: 'bmi', namaSingkat: 'BMI' }, division: { name: 'CDI' }, workshop: { name: 'WORKSHOP PELITA' },
  majors: [{ id: 1, name: 'Teknik Elektro' }], jumlah: 2, sisa: 2, periodeMulai: '2026-12-04', periodeSelesai: '2027-06-02',
  batasPendaftaran: '2026-11-19', persyaratan: 'Sehat jasmani.', sasaran: 'semua', ...patch,
});
const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, SchoolApplicationDialog: true, StudentApplicationDialog: true };
async function open(patch, role = null, user = {}) {
  setActivePinia(createPinia());
  if (role) useAuthStore().user = { id: 1, name: 'Akun', role, ...user };
  getQuota.mockResolvedValue(quota(patch));
  const wrapper = mount(QuotaDetailView, { global: { stubs } });
  await flushPromises();
  return wrapper;
}
const card = (wrapper) => wrapper.find('#cara-daftar');
const pathButtons = (wrapper) => wrapper.findAll('[aria-label="Pilih jalur pendaftaran"] button');

beforeEach(() => {
  vi.clearAllMocks();
  listPublicDivisions.mockResolvedValue([]);
  listPublicCompanies.mockResolvedValue([{ kode: 'bmi', nama: 'PT Bakti Maju Inovasi', alamat: 'Jl. Hasanudin, Salatiga', mapsUrl: 'https://maps.example' }]);
});

describe('isi lowongan', () => {
  it('kegiatan workshop, pembimbing, persyaratan, fasilitas, profil perusahaan, dan kontak HRD', async () => {
    listPublicDivisions.mockResolvedValue([{ name: 'CDI', deskripsi: null, workshops: [{ name: 'WORKSHOP PELITA', kegiatan: ['Merakit modul CDI', 'Menguji modul'] }] }]);
    listPublicCompanies.mockResolvedValue([{ kode: 'bmi', nama: 'PT Bakti Maju Inovasi', namaSingkat: 'BMI', alamat: 'Jl. Hasanudin', tentang: 'Produsen komponen sepeda motor.', fasilitasPkl: 'Makan siang\nBPJS Ketenagakerjaan' }]);
    const wrapper = await open({
      kompetensiKeahlian: 'Perakitan Elektronika',
      persyaratan: 'Siswa kelas XI\nSehat jasmani',
      kontakHrd: { email: 'hrd@bmi.test', phone: '0298-1' },
    });
    const section = (id) => wrapper.find(`#${id}`).element.closest('section');
    expect([...section('judul-tugas').querySelectorAll('li')].map((li) => li.textContent.trim())).toEqual(['Merakit modul CDI', 'Menguji modul']);
    // Tugas dan yang akan dipelajari tidak lagi diisi di kebutuhan (2026-11-17); bagian ini tinggal bimbingan dan penilaian.
    expect(wrapper.find('#judul-belajar').text()).toBe('Bimbingan dan penilaian');
    expect(section('judul-belajar').querySelectorAll('li')).toHaveLength(0);
    expect(section('judul-belajar').textContent).toContain('dibimbing instruktur dari divisi CDI');
    expect([...section('judul-syarat').querySelectorAll('li')].map((li) => li.textContent.trim())).toEqual(['Siswa kelas XI', 'Sehat jasmani']);
    expect([...section('judul-fasilitas').querySelectorAll('li')].map((li) => li.textContent.trim())).toEqual([
      'Sertifikat PKL kompetensi Perakitan Elektronika setelah dinilai pembimbing', 'Makan siang', 'BPJS Ketenagakerjaan',
    ]);
    expect(wrapper.find('#judul-lokasi').text()).toBe('Tentang PT Bakti Maju Inovasi');
    expect(wrapper.text()).toContain('Produsen komponen sepeda motor.');
    expect(card(wrapper).find('a[href="mailto:hrd@bmi.test"]').exists()).toBe(true);
    expect(card(wrapper).text()).toContain('tidak dipungut biaya');
  });

  it('workshop tanpa kegiatan tidak menampilkan bagian Yang akan dikerjakan, walau kuota lama masih berisi tugas; fasilitas minimal sertifikat', async () => {
    const wrapper = await open({ tugas: 'Tugas lama', kompetensi: 'Kompetensi lama', kompetensiKeahlian: null });
    expect(wrapper.find('#judul-tugas').exists()).toBe(false);
    expect(wrapper.find('#judul-fasilitas').element.closest('section').textContent).toContain('Sertifikat PKL setelah dinilai pembimbing');
  });
});

describe('detail lowongan', () => {
  it('hero memuat judul, jurusan, fakta kursi, batas, periode dan lamanya; lokasi di isi utama', async () => {
    const wrapper = await open();
    expect(wrapper.find('h1').text()).toBe('CDI');
    expect(wrapper.text()).toContain('Untuk siswa SMK/SMA dan mahasiswa');
    expect(wrapper.find('[aria-label="Jurusan utama"]').text()).toContain('Teknik Elektro');
    expect(wrapper.text()).toContain('Jurusan utama program ini. Jurusan lain tetap bisa mendaftar.');
    expect(wrapper.find('dl').text()).toContain('2 dari 2');
    expect(wrapper.find('dl').text()).toContain('sekitar 6 bulan');
    expect(wrapper.find('#judul-lokasi').exists()).toBe(true);
    expect(wrapper.text()).toContain('PT Bakti Maju Inovasi');
  });

  it('tamu memilih jalur: langkah dan tombol masuk mengikuti jalur terpilih', async () => {
    const wrapper = await open();
    expect(pathButtons(wrapper).map((b) => b.text())).toEqual(['Sekolah/kampus', 'Siswa', 'Mahasiswa']);
    expect(card(wrapper).text()).toContain('Daftarkan siswa');
    expect(card(wrapper).text()).toContain('Masuk sebagai sekolah/kampus');
    expect(card(wrapper).text()).not.toContain('Instansi');
    await pathButtons(wrapper)[2].trigger('click');
    expect(pathButtons(wrapper)[2].attributes('aria-pressed')).toBe('true');
    expect(card(wrapper).text()).toContain('Isi profil');
    expect(card(wrapper).text()).toContain('Masuk sebagai mahasiswa');
    await pathButtons(wrapper)[1].trigger('click');
    expect(card(wrapper).text()).toContain('Isi profil singkat');
    expect(card(wrapper).text()).toContain('Masuk sebagai siswa');
  });

  // Sejak 2026-11-17 siswa SMK/SMA juga bisa mendaftar sendiri ke program untuk SMK/SMA.
  it('lowongan khusus SMK/SMA punya jalur sekolah dan siswa', async () => {
    const wrapper = await open({ sasaran: 'sekolah' });
    expect(pathButtons(wrapper).map((b) => b.text())).toEqual(['Sekolah', 'Siswa']);
    expect(card(wrapper).text()).toContain('Masuk sebagai sekolah/kampus');
    expect(wrapper.text()).toContain('Untuk siswa SMK/SMA sederajat');
  });

  it('siswa yang mendaftar sendiri bisa mendaftar ke program SMK/SMA, tidak ke program khusus mahasiswa', async () => {
    const boleh = await open({ sasaran: 'sekolah' }, 'mahasiswa', { kategoriPelamar: 'siswa' });
    expect(card(boleh).findAll('button').map((b) => b.text())).toContain('Daftar PKL ini');
    const ditolak = await open({ sasaran: 'mahasiswa' }, 'mahasiswa', { kategoriPelamar: 'siswa' });
    expect(card(ditolak).text()).toContain('Program PKL ini hanya untuk mahasiswa.');
    expect(card(ditolak).findAll('button').map((b) => b.text())).not.toContain('Daftar PKL ini');
  });

  it('akun yang sudah masuk hanya melihat jalurnya; mahasiswa tidak bisa melamar lowongan khusus SMK/SMA', async () => {
    const instansi = await open({}, 'pemohon');
    expect(pathButtons(instansi)).toHaveLength(0);
    expect(card(instansi).findAll('button').map((b) => b.text())).toContain('Daftar PKL ini');

    const mahasiswa = await open({}, 'mahasiswa');
    expect(card(mahasiswa).text()).toContain('Isi profil');
    expect(card(mahasiswa).findAll('button').map((b) => b.text())).toContain('Lamar magang');

    const ditolak = await open({ sasaran: 'sekolah' }, 'mahasiswa');
    expect(card(ditolak).text()).toContain('Program PKL ini hanya untuk siswa SMK/SMA sederajat.');
    expect(card(ditolak).findAll('button').map((b) => b.text())).not.toContain('Lamar magang');
  });

  // Satu lamaran mahasiswa diproses dalam satu waktu (2026-11-11).
  it('mahasiswa yang lamarannya masih diproses: Lamar magang diganti keterangan dan tautan Lamaran saya', async () => {
    const lamaranAktif = { id: 3, requestId: 8, noRegistrasi: 'REG-2026-0016', perusahaan: 'DTECH', penempatan: 'OP CNC' };
    const lain = await open({}, 'mahasiswa', { lamaranAktif });
    expect(lain.findAll('button').map((b) => b.text())).not.toContain('Lamar magang');
    expect(card(lain).text()).toContain('Anda masih punya lamaran yang sedang diproses: OP CNC, DTECH (REG-2026-0016). Program PKL lain bisa dilamar jika lamaran itu tidak diterima.');
    expect(card(lain).text()).toContain('Lihat lamaran saya');

    const sama = await open({}, 'mahasiswa', { lamaranAktif: { ...lamaranAktif, requestId: 19 } });
    expect(card(sama).text()).toContain('Anda sudah melamar program PKL ini (REG-2026-0016).');

    const instansi = await open({}, 'pemohon', { lamaranAktif });
    expect(card(instansi).findAll('button').map((b) => b.text())).toContain('Daftar PKL ini');
  });
});
