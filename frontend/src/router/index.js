import { START_LOCATION, createRouter, createWebHistory } from 'vue-router';
import { recordArrival } from '../lib/back-navigation';
import { homeRouteName } from '../lib/home-route';
import { useAuthStore } from '../stores/auth';
import HomeView from '../views/HomeView.vue';
import PublicHomeView from '../views/public/PublicHomeView.vue';
import LoginView from '../views/public/LoginView.vue';
import { companyParam } from '../lib/companies';
import { useCompanyStore } from '../stores/company';

// meta.layout: 'public' (halaman formulir tanpa login; meta.width sm/md menyamakan lebar kepala dan isi), 'public-home' (situs publik: beranda dan detail lowongan), atau 'app' (sidebar).
// meta.roles kosong berarti semua peran yang sudah masuk.
const routes = [
  // Portal publik satu untuk semua perusahaan (docs/multi-perusahaan.md): lowongan DTECH dan BMI tampil bersama, masing-masing
  // dengan penanda perusahaannya. Tema perusahaan hanya berlaku di aplikasi setelah masuk.
  { path: '/', name: 'beranda-publik', component: PublicHomeView, meta: { layout: 'public-home', title: 'Program PKL' } },
  {
    path: '/lowongan/:id(\\d+)',
    name: 'lowongan-detail',
    component: () => import('../views/public/QuotaDetailView.vue'),
    meta: { layout: 'public-home', title: 'Program PKL', noTabBar: true },
  },
  // Alamat portal per perusahaan yang sempat dipakai (/dtech, /bmi) tetap hidup untuk tautan yang sudah tersebar.
  { path: `/${companyParam}`, redirect: { name: 'beranda-publik' } },
  { path: `/${companyParam}/lowongan`, redirect: (to) => ({ name: 'kuota', query: { perusahaan: to.params.perusahaan } }) },
  { path: `/${companyParam}/lowongan/:id(\\d+)`, redirect: (to) => ({ name: 'lowongan-detail', params: { id: to.params.id }, query: to.query, hash: to.hash }) },
  { path: '/masuk', name: 'masuk', component: LoginView, meta: { layout: 'auth', guestOnly: true, title: 'Masuk ke DIIP' } },
  {
    path: '/lupa-kata-sandi',
    name: 'lupa-kata-sandi',
    component: () => import('../views/public/ForgotPasswordView.vue'),
    meta: { layout: 'auth', guestOnly: true, title: 'Lupa kata sandi' },
  },
  {
    path: '/atur-ulang-kata-sandi',
    name: 'atur-ulang-kata-sandi',
    component: () => import('../views/public/ResetPasswordView.vue'),
    meta: { layout: 'auth', title: 'Buat kata sandi baru' },
  },
  {
    path: '/lowongan',
    name: 'kuota',
    component: () => import('../views/public/QuotasView.vue'),
    meta: { layout: 'public-home', title: 'Program PKL' },
  },
  { path: '/kuota', redirect: (to) => ({ name: 'kuota', query: to.query }) },
  {
    path: '/beranda',
    name: 'beranda',
    component: HomeView,
    meta: { layout: 'app', title: 'Beranda', hideTitle: true },
  },
  {
    path: '/pengajuan-saya',
    name: 'pengajuan-saya',
    component: () => import('../views/instansi/InstitutionApplicationsView.vue'),
    meta: { layout: 'app', roles: ['pemohon'], title: 'Pengajuan PKL' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/pendaftaran/:id(\\d+)',
        name: 'pendaftaran-detail',
        component: () => import('../views/pendaftaran/ApplicationDetailView.vue'),
        meta: { roles: ['pemohon'], modalTitle: 'Detail pengajuan PKL', menu: 'pengajuan-saya' },
      },
    ],
  },
  // Setiap akun pemohon menautkan instansinya dulu (instruksi bagian 4); sebelum itu semua halaman aplikasi
  // mengarah ke sini (beforeEach).
  {
    path: '/identitas-instansi',
    name: 'identitas-instansi',
    component: () => import('../views/instansi/InstitutionView.vue'),
    meta: { layout: 'app', roles: ['pemohon'], title: 'Identitas instansi' },
  },
  // Akun Google baru memilih jalurnya dulu (2026-11-11): instansi mengisi identitas instansi, mahasiswa mengisi profil.
  {
    path: '/jenis-akun',
    name: 'jenis-akun',
    component: () => import('../views/mahasiswa/AccountTypeView.vue'),
    meta: { layout: 'app', roles: ['pemohon'], title: 'Pilih jenis akun' },
  },
  // Mahasiswa yang melamar sendiri: profil sekali isi dan daftar lamarannya.
  {
    path: '/profil-mahasiswa',
    name: 'profil-mahasiswa',
    component: () => import('../views/mahasiswa/StudentProfileView.vue'),
    meta: { layout: 'app', roles: ['mahasiswa'], title: 'Profil' },
  },
  {
    path: '/lamaran-saya',
    name: 'lamaran-saya',
    component: () => import('../views/mahasiswa/StudentApplicationsView.vue'),
    meta: { layout: 'app', roles: ['mahasiswa'], title: 'Lamaran saya' },
  },
  // Monitoring siswa instansi: absensi, izin, lost time, dan penilaian dari DBIS (dibaca saat dibuka, tidak disimpan).
  {
    path: '/monitoring-siswa',
    name: 'monitoring-siswa',
    component: () => import('../views/instansi/StudentsMonitoringView.vue'),
    meta: { layout: 'app', roles: ['pemohon'], title: 'Monitoring siswa' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/monitoring-siswa/:id(\\d+)',
        name: 'monitoring-siswa-detail',
        component: () => import('../views/instansi/StudentActivityView.vue'),
        meta: { roles: ['pemohon'], modalTitle: 'Aktivitas siswa', menu: 'monitoring-siswa' },
      },
    ],
  },
  // Lowongan untuk pemohon yang sudah masuk: tampilan yang sama dengan portal publik, tetapi di dalam layout aplikasi
  // sebagai tab kedua Pengajuan PKL. Halaman publik /lowongan dan /lowongan/:id dialihkan ke sini untuk pemohon (beforeEach).
  {
    path: '/cari-lowongan',
    name: 'lowongan-siswa',
    component: () => import('../views/public/QuotasView.vue'),
    meta: { layout: 'app', roles: ['pemohon', 'mahasiswa'], title: 'Pengajuan PKL', titleFor: { mahasiswa: 'Cari program PKL' }, menu: 'pengajuan-saya' },
  },
  {
    path: '/cari-lowongan/:id(\\d+)',
    name: 'lowongan-siswa-detail',
    component: () => import('../views/public/QuotaDetailView.vue'),
    meta: { layout: 'app', roles: ['pemohon', 'mahasiswa'], title: 'Program PKL', menu: 'pengajuan-saya', parent: 'lowongan-siswa', noTabBar: true },
  },
  // Registrasi dan verifikasi akun sekolah sudah tidak ada: semua pemohon masuk dengan Google (instruksi bagian 4).
  // Tautan lama dari email diarahkan ke halaman masuk.
  { path: '/daftar-sekolah', redirect: { name: 'masuk' } },
  { path: '/verifikasi-email', redirect: { name: 'masuk' } },
  // Jalur daftar mandiri siswa sudah tidak ada (hanya instansi yang mendaftar); tautan lama diarahkan ke lowongannya.
  { path: '/daftar/:id(\\d+)', redirect: (to) => ({ name: 'lowongan-detail', params: { id: to.params.id } }) },
  {
    path: '/status/:token',
    name: 'status-pengajuan',
    component: () => import('../views/public/ApplicationStatusView.vue'),
    meta: { layout: 'public', title: 'Status pengajuan PKL', width: 'md' },
  },
  {
    path: '/data-diri/:token',
    name: 'data-diri',
    component: () => import('../views/public/DataFormView.vue'),
    meta: { layout: 'public', title: 'Lengkapi data diri peserta PKL', width: 'md' },
  },
  // Daftar pengajuan instansi kini di Pengajuan PKL (pengajuan-saya); formulirnya dialog di detail lowongan.
  // Alamat lama dialihkan: beranda mengarahkan pemohon ke Pengajuan PKL.
  { path: '/pendaftaran', redirect: { name: 'beranda' } },
  {
    path: '/pendaftaran/baru',
    redirect: (to) => (to.query.kuota ? { name: 'lowongan-detail', params: { id: to.query.kuota }, query: { daftar: '1' } } : { name: 'beranda-publik' }),
  },
  {
    path: '/seleksi',
    name: 'seleksi',
    component: () => import('../views/seleksi/ApplicantsView.vue'),
    // Seleksi pelamar dipisah menurut asal pendaftaran (permintaan pengguna 2026-11-17): rute ini Pendaftaran instansi,
    // mahasiswa yang mendaftar sendiri di /seleksi/mandiri. Nama rute dan alamatnya tetap supaya tautan lama berlaku.
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Pendaftaran instansi' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/seleksi/:id(\\d+)',
        name: 'seleksi-detail',
        component: () => import('../views/seleksi/ApplicantDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail calon peserta PKL', menu: 'seleksi' },
      },
      // Pendaftaran yang dibuka staf (mis. dari Audit log); pemohon membuka /pendaftaran/:id di atas Pengajuan PKL.
      {
        path: '/seleksi/pendaftaran/:id(\\d+)',
        name: 'seleksi-pendaftaran',
        component: () => import('../views/pendaftaran/ApplicationDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail pengajuan PKL', menu: 'seleksi' },
      },
    ],
  },
  {
    path: '/seleksi/mandiri',
    name: 'seleksi-mandiri',
    component: () => import('../views/seleksi/IndividualApplicantsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Pendaftaran mandiri' },
    children: [
      {
        path: '/seleksi/mandiri/:id(\\d+)',
        name: 'seleksi-mandiri-detail',
        component: () => import('../views/seleksi/ApplicantDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail calon peserta PKL', menu: 'seleksi-mandiri' },
      },
    ],
  },
  {
    path: '/peserta',
    name: 'peserta',
    component: () => import('../views/peserta/ParticipantsView.vue'),
    // Master Data dibagi dua menu (permintaan klien 2026-11-10, mengikuti sheet klien): PKL Berjalan (gabungan tab Data PKL
    // dan PKL Berjalan) dan Data Diri PKL (DataDiriView). Keduanya ParticipantsView dengan tabel berbeda (`mode`).
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'PKL Berjalan' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/peserta/:id(\\d+)',
        name: 'peserta-detail',
        component: () => import('../views/peserta/ParticipantDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail peserta', modalSize: 'drawer', menu: 'peserta' },
      },
    ],
  },
  {
    path: '/peserta/data-diri',
    name: 'peserta-data-diri',
    component: () => import('../views/peserta/DataDiriView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Data Diri PKL' },
    children: [
      {
        path: '/peserta/data-diri/:id(\\d+)',
        name: 'peserta-data-diri-detail',
        component: () => import('../views/peserta/ParticipantDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail peserta', modalSize: 'drawer', menu: 'peserta-data-diri' },
      },
    ],
  },
  {
    path: '/monitoring',
    name: 'monitoring',
    component: () => import('../views/monitoring/MonitoringView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Monitoring', hideTitle: true },
  },
  {
    path: '/audit-log',
    name: 'audit-log',
    component: () => import('../views/audit/AuditLogView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Audit log' },
  },
  // Data PKL digabung ke Master Data (2026-11-10). Alamat lama tetap terbuka: jenis dan tahun/periodenya menjadi saringan
  // Periode PKL, filter lain (nama query-nya sama) ikut dibawa.
  {
    path: '/laporan',
    redirect: (to) => {
      const { jenis, tahun, periode, divisi, sekolah, status, cari } = to.query;
      const nilai = jenis === 'kunci' ? periode : tahun || String(new Date().getFullYear());
      const query = Object.fromEntries(Object.entries({ periode: nilai, divisi, sekolah, status, cari }).filter(([, v]) => typeof v === 'string' && v));
      return { name: 'peserta', query };
    },
  },
  {
    path: '/peserta-divisi',
    name: 'peserta-divisi',
    component: () => import('../views/divisi/DivisionParticipantsView.vue'),
    meta: { layout: 'app', roles: ['divisi'], title: 'Peserta divisi' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet).
    children: [
      {
        path: '/peserta-divisi/:id(\\d+)',
        name: 'peserta-divisi-detail',
        component: () => import('../views/divisi/DivisionParticipantDetailView.vue'),
        meta: { roles: ['divisi'], modalTitle: 'Detail peserta', menu: 'peserta-divisi' },
      },
    ],
  },
  {
    path: '/perpanjangan',
    name: 'perpanjangan',
    component: () => import('../views/perpanjangan/ExtensionsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Perpanjangan PKL' },
  },
  {
    path: '/nurturing',
    name: 'nurturing',
    component: () => import('../views/nurturing/NurturingsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Nurturing' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); tautan email HRD membuka alamat ini.
    children: [
      {
        path: '/nurturing/:id(\\d+)',
        name: 'nurturing-detail',
        component: () => import('../views/nurturing/NurturingDetailView.vue'),
        meta: { roles: ['admin', 'hrd', 'divisi'], modalTitle: 'Detail nurturing', menu: 'nurturing' },
      },
    ],
  },
  {
    path: '/pembekalan',
    name: 'pembekalan',
    component: () => import('../views/pembekalan/OrientationsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Pembekalan' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/pembekalan/:id(\\d+)',
        name: 'pembekalan-detail',
        component: () => import('../views/pembekalan/OrientationDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail sesi pembekalan', menu: 'pembekalan' },
      },
    ],
  },
  {
    path: '/absensi',
    name: 'absensi',
    component: () => import('../views/absensi/AttendanceRecapView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Rekap absensi' },
    children: [
      {
        path: '/absensi/:id(\\d+)',
        name: 'absensi-detail',
        component: () => import('../views/instansi/StudentActivityView.vue'),
        meta: { roles: ['admin', 'hrd', 'divisi'], modalTitle: 'Absensi peserta', menu: 'absensi' },
      },
    ],
  },
  // Chat instansi dengan HRD: instansi langsung membuka percakapannya; HRD memilih instansi di daftar, lalu percakapan
  // (rute anak) tampil di panel kanan, bukan modal.
  {
    path: '/pesan-hrd',
    name: 'pesan-hrd',
    component: () => import('../views/pesan/InstitutionChatView.vue'),
    meta: { layout: 'app', roles: ['pemohon'], title: 'Chat HRD' },
  },
  {
    path: '/pesan-instansi',
    name: 'pesan-instansi',
    component: () => import('../views/pesan/MessageThreadsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Pesan instansi' },
    children: [
      {
        path: '/pesan-instansi/:id(\\d+)',
        name: 'pesan-instansi-detail',
        component: () => import('../views/pesan/MessageThreadView.vue'),
        meta: { roles: ['admin', 'hrd'], menu: 'pesan-instansi', noTabBar: true },
      },
    ],
  },
  {
    path: '/rolling',
    name: 'rolling',
    component: () => import('../views/rolling/PlacementChangesView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Rolling dan perbantuan' },
    children: [
      {
        path: '/rolling/:id(\\d+)',
        name: 'rolling-detail',
        component: () => import('../views/rolling/PlacementChangeDetailView.vue'),
        meta: { roles: ['admin', 'hrd', 'divisi'], modalTitle: 'Usulan rolling atau perbantuan', menu: 'rolling' },
      },
    ],
  },
  {
    path: '/penilaian',
    name: 'penilaian',
    component: () => import('../views/penilaian/EvaluationsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Penilaian dan sertifikat' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya dipakai email pengingat.
    children: [
      {
        path: '/penilaian/:participantId(\\d+)',
        name: 'penilaian-detail',
        component: () => import('../views/penilaian/EvaluationDetailView.vue'),
        meta: { roles: ['admin', 'hrd', 'divisi'], modalTitle: 'Penilaian akhir peserta', menu: 'penilaian' },
      },
    ],
  },
  {
    path: '/surat',
    name: 'surat',
    component: () => import('../views/surat/LettersView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Surat' },
  },
  { path: '/akun-sekolah', redirect: { name: 'beranda' } },
  {
    path: '/kebutuhan',
    name: 'kebutuhan',
    component: () => import('../views/kebutuhan/RequestsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Kebutuhan PKL' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/kebutuhan/:id(\\d+)',
        name: 'kebutuhan-detail',
        component: () => import('../views/kebutuhan/RequestDetailView.vue'),
        meta: { roles: ['admin', 'hrd', 'divisi'], modalTitle: 'Detail pengajuan kebutuhan', modalSize: 'drawer-sm', menu: 'kebutuhan' },
      },
    ],
  },
  {
    path: '/kebutuhan/baru',
    redirect: { name: 'kebutuhan', query: { baru: '1' } },
  },
  {
    path: '/kebutuhan/:id(\\d+)/ubah',
    redirect: (to) => ({ name: 'kebutuhan-detail', params: { id: to.params.id }, query: { ubah: '1' } }),
  },
  {
    path: '/sekolah',
    name: 'sekolah',
    component: () => import('../views/admin/SchoolsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Sekolah dan MOU' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/sekolah/:id(\\d+)',
        name: 'sekolah-detail',
        component: () => import('../views/admin/SchoolDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail sekolah dan MOU', menu: 'sekolah' },
      },
    ],
  },
  {
    path: '/sekolah/baru',
    redirect: { name: 'sekolah', query: { baru: '1' } },
  },
  {
    path: '/proposal-mou',
    name: 'proposal-mou',
    component: () => import('../views/admin/ProposalsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Proposal MOU' },
    // Detail dibuka sebagai modal di atas daftar ini (DetailOutlet); alamatnya tetap seperti halaman detail lama.
    children: [
      {
        path: '/proposal-mou/:id(\\d+)',
        name: 'proposal-mou-detail',
        component: () => import('../views/admin/ProposalDetailView.vue'),
        meta: { roles: ['admin', 'hrd'], modalTitle: 'Detail proposal MOU', menu: 'proposal-mou' },
      },
    ],
  },
  {
    path: '/pengaturan',
    name: 'pengaturan',
    component: () => import('../views/admin/SettingsView.vue'),
    meta: { layout: 'app', roles: ['admin'], title: 'Pengaturan sistem' },
  },
  {
    path: '/pengguna',
    name: 'pengguna',
    component: () => import('../views/admin/UsersView.vue'),
    meta: { layout: 'app', roles: ['admin'], title: 'Pengguna' },
  },
  {
    path: '/pemetaan-jabatan',
    name: 'pemetaan-jabatan',
    component: () => import('../views/admin/JobMappingsView.vue'),
    meta: { layout: 'app', roles: ['admin'], title: 'Pemetaan jabatan' },
  },
  {
    path: '/pesan-keluar',
    name: 'pesan-keluar',
    component: () => import('../views/admin/NotificationsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Pesan keluar' },
  },
  // Nama lama halaman Pesan keluar; tautan dan markah yang sudah tersimpan tetap sampai.
  { path: '/notifikasi', redirect: (to) => ({ name: 'pesan-keluar', query: to.query }) },
  { path: '/tanpa-akses', name: 'tanpa-akses', component: () => import('../views/ForbiddenView.vue'), meta: { layout: 'app', title: 'Tanpa akses' } },
  { path: '/:pathMatch(.*)*', name: 'tidak-ditemukan', component: () => import('../views/NotFoundView.vue'), meta: { layout: 'app', title: 'Halaman tidak ditemukan' } },
];

// Tautan bagian (#lowongan) menggulir ke awal section; di halaman yang sama bergulir halus kecuali pengguna
// memilih kurangi gerak. Pindah halaman tetap langsung ke atas.
const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // Beranda publik yang baru dibuka atau dimuat ulang selalu mulai dari paling atas, tanpa memulihkan posisi gulir terakhir
    // (permintaan pengguna 2026-11-15). Pindah bagian dari dalam halaman tetap menggulir ke bagiannya.
    if (from === START_LOCATION && to.name === 'beranda-publik') return { top: 0 };
    if (savedPosition) return savedPosition;
    if (to.hash) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Di HP judul bagian tidak boleh tertutup header yang muncul lagi saat menggulir naik.
      const top = window.matchMedia('(width < 48rem)').matches ? 24 : 0;
      return { el: to.hash, top, behavior: to.path === from.path && !reduce ? 'smooth' : 'auto' };
    }
    // Membuka atau menutup modal detail tidak menggulir daftar di belakangnya.
    if (to.matched[0] && to.matched[0] === from.matched[0]) return false;
    if (to.path !== from.path) return { top: 0 };
    return false;
  },
});

// Halaman yang punya versi khusus instansi; alamat rekap absensi lama tetap sampai ke absensi siswanya di Monitoring siswa.
const siswaRoutes = {
  kuota: 'lowongan-siswa', 'lowongan-detail': 'lowongan-siswa-detail', absensi: 'monitoring-siswa', 'absensi-detail': 'monitoring-siswa-detail',
};

router.beforeEach(async (to, from) => {
  // Alamat seperti /#divisi dari klik menu sebelumnya tidak membuat beranda publik terbuka di tengah saat dimuat ulang.
  if (from === START_LOCATION && to.name === 'beranda-publik' && to.hash) return { ...to, hash: '', replace: true };
  const auth = useAuthStore();
  await auth.init();
  // Pemohon yang sudah masuk melihat lowongan di dalam aplikasi, bukan di halaman publik tanpa sidebar.
  // Pengalihan absensi hanya berlaku saat masih masuk, jadi tamu tetap diarahkan ke halaman masuk lebih dulu.
  if (auth.hasRole('pemohon', 'mahasiswa') && siswaRoutes[to.name]) {
    // Perusahaan dari alamat portal menjadi saringan di tab Lowongan aplikasi.
    const { perusahaan, ...params } = to.params;
    return { name: siswaRoutes[to.name], params, query: perusahaan ? { ...to.query, perusahaan } : to.query, hash: to.hash };
  }
  // Beranda publik untuk pengunjung; pengguna yang sudah masuk langsung ke beranda aplikasi.
  if (to.meta.layout === 'public-home') return to.name === 'beranda-publik' && auth.isAuthenticated ? { name: 'beranda' } : true;
  // Halaman akun (layout auth) diperlakukan sama dengan halaman publik.
  if (to.meta.layout === 'public' || to.meta.layout === 'auth') {
    return to.meta.guestOnly && auth.isAuthenticated ? { name: 'beranda' } : true;
  }
  if (!auth.isAuthenticated) return { name: 'masuk', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } };
  // Pemohon yang belum menautkan instansi memilih jenis akun dulu (instansi atau mahasiswa), lalu mengisi identitas
  // instansi; setelah itu kembali ke tujuan semula.
  if (auth.hasRole('pemohon') && !auth.user.school && !['identitas-instansi', 'jenis-akun'].includes(to.name)) {
    return { name: 'jenis-akun', query: to.name === 'beranda' ? {} : { redirect: to.fullPath } };
  }
  // Mahasiswa mengisi profilnya dulu sebelum memakai halaman lain.
  if (auth.hasRole('mahasiswa') && !auth.user.studentProfile && to.name !== 'profil-mahasiswa') {
    return { name: 'profil-mahasiswa', query: to.name === 'beranda' ? {} : { redirect: to.fullPath } };
  }
  // Akun pemohon dan mahasiswa tidak punya antrean kerja; berandanya adalah daftar pengajuan atau lamarannya.
  if (to.name === 'beranda' && homeRouteName(auth.user.role) !== 'beranda') return { name: homeRouteName(auth.user.role) };
  // Akun instansi yang menunggu persetujuan bergabung belum bisa membuka data bersama instansi (2026-11-13).
  if (auth.hasRole('pemohon') && auth.user.institutionPending && ['monitoring-siswa', 'monitoring-siswa-detail', 'pesan-hrd'].includes(to.name)) {
    return { name: 'identitas-instansi' };
  }
  // Mahasiswa yang magangnya sedang berjalan sudah bekerja di perusahaan, jadi tidak mencari lowongan lagi.
  // Mahasiswa yang pernah dikembalikan dari magangnya juga tidak bisa melamar lagi (2026-11-13).
  if (auth.hasRole('mahasiswa') && (auth.user.pklBerjalan || auth.user.pklDikembalikan) && ['lowongan-siswa', 'lowongan-siswa-detail'].includes(to.name)) return { name: 'lamaran-saya' };
  // Staf membuka pendaftaran di atas Seleksi pelamar; alamat /pendaftaran/:id (tautan email) milik pemohon.
  if (to.name === 'pendaftaran-detail' && auth.hasRole('admin', 'hrd')) return { name: 'seleksi-pendaftaran', params: to.params };
  if (to.meta.roles && !auth.hasRole(...to.meta.roles)) return { name: 'tanpa-akses', query: { peran: to.meta.roles.join(',') } };
  return true;
});

// Perusahaan portal mengikuti alamat, dipasang sebelum halaman memuat datanya. Halaman tautan siswa (status, data diri)
// mengisinya sendiri setelah pengajuannya dimuat.
// Halaman publik tidak terikat satu perusahaan; halaman tautan siswa (status, data diri) memilih perusahaannya sendiri
// setelah pengajuannya dimuat.
router.beforeResolve(() => {
  useCompanyStore().use(null);
});

router.afterEach((to, from, failure) => {
  if (!failure) recordArrival(to, from);
  const title = to.meta.titleFor?.[useAuthStore().user?.role] ?? to.meta.title;
  document.title = title ? `${title} | DIIP` : 'DIIP';
});

export default router;
