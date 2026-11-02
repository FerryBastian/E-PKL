import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import HomeView from '../views/HomeView.vue';
import PublicHomeView from '../views/public/PublicHomeView.vue';
import LoginView from '../views/public/LoginView.vue';

// meta.layout: 'public' (halaman formulir tanpa login; meta.width sm/md menyamakan lebar kepala dan isi), 'public-home' (situs publik: beranda dan detail lowongan), atau 'app' (sidebar).
// meta.roles kosong berarti semua peran yang sudah masuk.
const routes = [
  { path: '/', name: 'beranda-publik', component: PublicHomeView, meta: { layout: 'public-home', title: 'Lowongan PKL' } },
  {
    path: '/lowongan/:id(\\d+)',
    name: 'lowongan-detail',
    component: () => import('../views/public/QuotaDetailView.vue'),
    meta: { layout: 'public-home', title: 'Lowongan PKL' },
  },
  { path: '/masuk', name: 'masuk', component: LoginView, meta: { layout: 'public', guestOnly: true, title: 'Masuk ke E-PKL', width: 'sm' } },
  {
    path: '/lupa-kata-sandi',
    name: 'lupa-kata-sandi',
    component: () => import('../views/public/ForgotPasswordView.vue'),
    meta: { layout: 'public', guestOnly: true, title: 'Lupa kata sandi', width: 'sm' },
  },
  {
    path: '/atur-ulang-kata-sandi',
    name: 'atur-ulang-kata-sandi',
    component: () => import('../views/public/ResetPasswordView.vue'),
    meta: { layout: 'public', title: 'Buat kata sandi baru', width: 'sm' },
  },
  {
    path: '/kuota',
    name: 'kuota',
    component: () => import('../views/public/QuotasView.vue'),
    meta: { layout: 'public', title: 'Kuota PKL yang dibuka', width: 'lg' },
  },
  {
    path: '/beranda',
    name: 'beranda',
    component: HomeView,
    meta: { layout: 'app', title: 'Beranda' },
  },
  {
    path: '/pengajuan-saya',
    name: 'pengajuan-saya',
    component: () => import('../views/siswa/MyApplicationsView.vue'),
    meta: { layout: 'app', roles: ['siswa'], title: 'Pengajuan saya' },
  },
  {
    path: '/daftar-sekolah',
    name: 'daftar-sekolah',
    component: () => import('../views/public/SchoolRegisterView.vue'),
    meta: { layout: 'public', guestOnly: true, title: 'Daftarkan akun sekolah', width: 'md' },
  },
  {
    path: '/verifikasi-email',
    name: 'verifikasi-email',
    component: () => import('../views/public/VerifyEmailView.vue'),
    meta: { layout: 'public', title: 'Verifikasi email', width: 'md' },
  },
  {
    path: '/daftar/:id(\\d+)',
    name: 'daftar-mandiri',
    component: () => import('../views/public/StudentApplyView.vue'),
    // Siswa yang sudah masuk mendaftar lewat dialog di detail lowongan, bukan halaman formulir.
    beforeEnter: (to) => (useAuthStore().hasRole('siswa') ? { name: 'lowongan-detail', params: { id: to.params.id }, query: { daftar: '1' } } : true),
    meta: { layout: 'public', title: 'Daftar PKL sebagai siswa', width: 'md' },
  },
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
  {
    path: '/pendaftaran',
    name: 'pendaftaran',
    component: () => import('../views/pendaftaran/ApplicationsView.vue'),
    meta: { layout: 'app', roles: ['sekolah'], title: 'Pendaftaran PKL' },
  },
  // Formulir tambah/ubah tampil sebagai dialog di halaman daftar atau detail; alamat lama dialihkan ke sana.
  {
    path: '/pendaftaran/baru',
    redirect: (to) => ({ name: 'pendaftaran', query: { baru: '1', ...(to.query.kuota ? { kuota: to.query.kuota } : {}) } }),
  },
  {
    path: '/pendaftaran/:id(\\d+)',
    name: 'pendaftaran-detail',
    component: () => import('../views/pendaftaran/ApplicationDetailView.vue'),
    meta: { layout: 'app', roles: ['sekolah', 'admin', 'hrd'], title: 'Pendaftaran PKL', menu: 'pendaftaran' },
  },
  {
    path: '/seleksi',
    name: 'seleksi',
    component: () => import('../views/seleksi/ApplicantsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Seleksi pelamar' },
  },
  {
    path: '/seleksi/:id(\\d+)',
    name: 'seleksi-detail',
    component: () => import('../views/seleksi/ApplicantDetailView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Seleksi pelamar', menu: 'seleksi' },
  },
  {
    path: '/peserta',
    name: 'peserta',
    component: () => import('../views/peserta/ParticipantsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Master Data PKL' },
  },
  {
    path: '/peserta/:id(\\d+)',
    name: 'peserta-detail',
    component: () => import('../views/peserta/ParticipantDetailView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Master Data PKL', menu: 'peserta' },
  },
  {
    path: '/monitoring',
    name: 'monitoring',
    component: () => import('../views/monitoring/MonitoringView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Monitoring' },
  },
  {
    path: '/audit-log',
    name: 'audit-log',
    component: () => import('../views/audit/AuditLogView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Audit log' },
  },
  {
    path: '/laporan',
    name: 'laporan',
    component: () => import('../views/laporan/ReportsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Data PKL' },
  },
  {
    path: '/perpanjangan',
    name: 'perpanjangan',
    component: () => import('../views/perpanjangan/ExtensionsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Perpanjangan PKL' },
  },
  {
    path: '/pembekalan',
    name: 'pembekalan',
    component: () => import('../views/pembekalan/OrientationsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Pembekalan' },
  },
  {
    path: '/pembekalan/:id(\\d+)',
    name: 'pembekalan-detail',
    component: () => import('../views/pembekalan/OrientationDetailView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Pembekalan', menu: 'pembekalan' },
  },
  {
    path: '/surat',
    name: 'surat',
    component: () => import('../views/surat/LettersView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Surat' },
  },
  {
    path: '/akun-sekolah',
    name: 'akun-sekolah',
    component: () => import('../views/admin/SchoolAccountsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Akun sekolah' },
  },
  {
    path: '/kebutuhan',
    name: 'kebutuhan',
    component: () => import('../views/kebutuhan/RequestsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Kebutuhan PKL' },
  },
  {
    path: '/kebutuhan/baru',
    redirect: { name: 'kebutuhan', query: { baru: '1' } },
  },
  {
    path: '/kebutuhan/:id(\\d+)',
    name: 'kebutuhan-detail',
    component: () => import('../views/kebutuhan/RequestDetailView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd', 'divisi'], title: 'Kebutuhan PKL', menu: 'kebutuhan' },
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
  },
  {
    path: '/sekolah/baru',
    redirect: { name: 'sekolah', query: { baru: '1' } },
  },
  {
    path: '/sekolah/:id(\\d+)',
    name: 'sekolah-detail',
    component: () => import('../views/admin/SchoolDetailView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Sekolah dan MOU', menu: 'sekolah' },
  },
  {
    path: '/proposal-mou',
    name: 'proposal-mou',
    component: () => import('../views/admin/ProposalsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Proposal MOU' },
  },
  {
    path: '/proposal-mou/:id(\\d+)',
    name: 'proposal-mou-detail',
    component: () => import('../views/admin/ProposalDetailView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Proposal MOU', menu: 'proposal-mou' },
  },
  {
    path: '/referensi',
    name: 'referensi',
    component: () => import('../views/admin/ReferencesView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Referensi' },
  },
  {
    path: '/pengguna',
    name: 'pengguna',
    component: () => import('../views/admin/UsersView.vue'),
    meta: { layout: 'app', roles: ['admin'], title: 'Pengguna' },
  },
  {
    path: '/notifikasi',
    name: 'notifikasi',
    component: () => import('../views/admin/NotificationsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Notifikasi' },
  },
  { path: '/tanpa-akses', name: 'tanpa-akses', component: () => import('../views/ForbiddenView.vue'), meta: { layout: 'app', title: 'Tanpa akses' } },
  { path: '/:pathMatch(.*)*', name: 'tidak-ditemukan', component: () => import('../views/NotFoundView.vue'), meta: { layout: 'app', title: 'Halaman tidak ditemukan' } },
];

// Tautan bagian (#lowongan) menggulir ke awal section; di halaman yang sama bergulir halus kecuali pengguna
// memilih kurangi gerak. Pindah halaman tetap langsung ke atas.
const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return { el: to.hash, top: 0, behavior: to.path === from.path && !reduce ? 'smooth' : 'auto' };
    }
    if (to.path !== from.path) return { top: 0 };
    return false;
  },
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.init();
  // Beranda publik untuk pengunjung; pengguna yang sudah masuk langsung ke beranda aplikasi.
  if (to.meta.layout === 'public-home') return to.name === 'beranda-publik' && auth.isAuthenticated ? { name: 'beranda' } : true;
  if (to.meta.layout === 'public') {
    return to.meta.guestOnly && auth.isAuthenticated ? { name: 'beranda' } : true;
  }
  if (!auth.isAuthenticated) return { name: 'masuk', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } };
  // Akun siswa tidak punya antrean kerja; berandanya adalah daftar pengajuan sendiri.
  if (to.name === 'beranda' && auth.hasRole('siswa')) return { name: 'pengajuan-saya' };
  if (to.meta.roles && !auth.hasRole(...to.meta.roles)) return { name: 'tanpa-akses', query: { peran: to.meta.roles.join(',') } };
  return true;
});

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} | E-PKL` : 'E-PKL';
});

export default router;
