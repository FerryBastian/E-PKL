import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import HomeView from '../views/HomeView.vue';
import LoginView from '../views/public/LoginView.vue';

// meta.layout: 'public' (tanpa login) atau 'app' (sidebar). meta.roles kosong berarti semua peran yang sudah masuk.
const routes = [
  { path: '/masuk', name: 'masuk', component: LoginView, meta: { layout: 'public', guestOnly: true, title: 'Masuk ke E-PKL' } },
  {
    path: '/lupa-kata-sandi',
    name: 'lupa-kata-sandi',
    component: () => import('../views/public/ForgotPasswordView.vue'),
    meta: { layout: 'public', guestOnly: true, title: 'Lupa kata sandi' },
  },
  {
    path: '/atur-ulang-kata-sandi',
    name: 'atur-ulang-kata-sandi',
    component: () => import('../views/public/ResetPasswordView.vue'),
    meta: { layout: 'public', title: 'Buat kata sandi baru' },
  },
  { path: '/', name: 'beranda', component: HomeView, meta: { layout: 'app', title: 'Beranda' } },
  {
    path: '/sekolah',
    name: 'sekolah',
    component: () => import('../views/admin/SchoolsView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Sekolah dan MOU' },
  },
  {
    path: '/sekolah/baru',
    name: 'sekolah-baru',
    component: () => import('../views/admin/SchoolCreateView.vue'),
    meta: { layout: 'app', roles: ['admin', 'hrd'], title: 'Tambah sekolah', menu: 'sekolah' },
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

const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.init();
  if (to.meta.layout === 'public') {
    return to.meta.guestOnly && auth.isAuthenticated ? { name: 'beranda' } : true;
  }
  if (!auth.isAuthenticated) return { name: 'masuk', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } };
  if (to.meta.roles && !auth.hasRole(...to.meta.roles)) return { name: 'tanpa-akses', query: { peran: to.meta.roles.join(',') } };
  return true;
});

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} | E-PKL` : 'E-PKL';
});

export default router;
