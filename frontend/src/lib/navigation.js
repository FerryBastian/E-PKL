import Activity from '@carbon/icons/es/activity/20';
import ArrowsHorizontal from '@carbon/icons/es/arrows--horizontal/20';
import Settings from '@carbon/icons/es/settings/20';
import UserRole from '@carbon/icons/es/user--role/20';
import Certificate from '@carbon/icons/es/certificate/20';
import CalendarHeatMap from '@carbon/icons/es/calendar--heat-map/20';
import Dashboard from '@carbon/icons/es/dashboard/20';
import RecentlyViewed from '@carbon/icons/es/recently-viewed/20';
import DocumentTasks from '@carbon/icons/es/document--tasks/20';
import Building from '@carbon/icons/es/building/20';
import Education from '@carbon/icons/es/education/20';
import DocumentPdf from '@carbon/icons/es/document--pdf/20';
import Events from '@carbon/icons/es/events/20';
import Calendar from '@carbon/icons/es/calendar/20';
import Home from '@carbon/icons/es/home/20';
import Identification from '@carbon/icons/es/identification/20';
import ListChecked from '@carbon/icons/es/list--checked/20';
import Email from '@carbon/icons/es/email/20';
import Group from '@carbon/icons/es/group/20';
import Partnership from '@carbon/icons/es/partnership/20';
import UserFollow from '@carbon/icons/es/user--follow/20';
import Chat from '@carbon/icons/es/chat/20';
import UserFeedback from '@carbon/icons/es/user--feedback/20';
import UserMultiple from '@carbon/icons/es/user--multiple/20';
import Table from '@carbon/icons/es/table/20';
import DocumentAdd from '@carbon/icons/es/document--add/20';
import Search from '@carbon/icons/es/search/20';
import User from '@carbon/icons/es/user/20';
import UserProfile from '@carbon/icons/es/user--profile/20';

// Menu sidebar per peran. Fitur yang belum dibangun tidak didaftarkan di sini (DESIGN.md bagian 5).
export const menuItems = [
  { to: { name: 'beranda' }, label: 'Beranda', icon: Home, roles: ['admin', 'hrd', 'divisi'] },
  { to: { name: 'monitoring' }, label: 'Monitoring', icon: Dashboard, roles: ['admin', 'hrd'] },
  { to: { name: 'pengajuan-saya' }, label: 'Pengajuan PKL', icon: DocumentAdd, roles: ['pemohon'] },
  // Monitoring dan Chat HRD disembunyikan selama akun menunggu persetujuan bergabung dengan instansinya (2026-11-13).
  { to: { name: 'monitoring-siswa' }, label: 'Monitoring siswa', icon: Activity, roles: ['pemohon'], hidden: (user) => Boolean(user?.institutionPending) },
  { to: { name: 'identitas-instansi' }, label: 'Identitas instansi', icon: Education, roles: ['pemohon'] },
  { to: { name: 'pesan-hrd' }, label: 'Chat HRD', icon: Chat, roles: ['pemohon'], hidden: (user) => Boolean(user?.institutionPending) },
  // Mahasiswa yang melamar sendiri (2026-11-11).
  { to: { name: 'lamaran-saya' }, label: 'Lamaran saya', icon: DocumentAdd, roles: ['mahasiswa'] },
  // Disembunyikan selama magangnya berjalan (pklBerjalan dari profil): mahasiswa itu sudah bekerja di perusahaan.
  // Juga untuk mahasiswa yang pernah dikembalikan dari magangnya (pklDikembalikan, 2026-11-13): ia tidak bisa melamar lagi.
  { to: { name: 'lowongan-siswa' }, label: 'Cari program PKL', icon: Search, roles: ['mahasiswa'], hidden: (user) => Boolean(user?.pklBerjalan || user?.pklDikembalikan) },
  { to: { name: 'profil-mahasiswa' }, label: 'Profil', icon: UserProfile, roles: ['mahasiswa'] },
  { group: 'Rekrutmen', to: { name: 'kebutuhan' }, label: 'Kebutuhan PKL', icon: ListChecked, roles: ['admin', 'hrd', 'divisi'] },
  // Seleksi pelamar dipisah menurut asal pendaftaran (permintaan pengguna 2026-11-17).
  { group: 'Rekrutmen', to: { name: 'seleksi' }, label: 'Pendaftaran instansi', icon: Building, roles: ['admin', 'hrd'] },
  { group: 'Rekrutmen', to: { name: 'seleksi-mandiri' }, label: 'Pendaftaran mandiri', icon: User, roles: ['admin', 'hrd'] },
  // Master Data dibagi dua seperti sheet klien (2026-11-10): PKL Berjalan dan Data Diri PKL.
  { group: 'Peserta', to: { name: 'peserta' }, label: 'PKL Berjalan', icon: Table, roles: ['admin', 'hrd'] },
  { group: 'Peserta', to: { name: 'peserta-data-diri' }, label: 'Data Diri PKL', icon: Identification, roles: ['admin', 'hrd'] },
  { group: 'Peserta', to: { name: 'pembekalan' }, label: 'Pembekalan', icon: Events, roles: ['admin', 'hrd'] },
  { group: 'Peserta', to: { name: 'peserta-divisi' }, label: 'Peserta divisi', icon: Identification, roles: ['divisi'] },
  { group: 'Peserta', to: { name: 'absensi' }, label: 'Rekap absensi', icon: CalendarHeatMap, roles: ['admin', 'hrd', 'divisi'] },
  { group: 'Peserta', to: { name: 'penilaian' }, label: 'Penilaian dan sertifikat', icon: Certificate, roles: ['admin', 'hrd', 'divisi'] },
  { group: 'Peserta', to: { name: 'rolling' }, label: 'Rolling dan perbantuan', icon: ArrowsHorizontal, roles: ['admin', 'hrd', 'divisi'] },
  { group: 'Peserta', to: { name: 'perpanjangan' }, label: 'Perpanjangan', icon: Calendar, roles: ['admin', 'hrd', 'divisi'] },
  { group: 'Peserta', to: { name: 'nurturing' }, label: 'Nurturing', icon: UserFeedback, roles: ['admin', 'hrd', 'divisi'] },
  { group: 'Peserta', to: { name: 'surat' }, label: 'Surat', icon: DocumentPdf, roles: ['admin', 'hrd'] },
  { group: 'Mitra sekolah', to: { name: 'sekolah' }, label: 'Sekolah dan MOU', icon: Education, roles: ['admin', 'hrd'] },
  { group: 'Mitra sekolah', to: { name: 'proposal-mou' }, label: 'Proposal MOU', icon: DocumentTasks, roles: ['admin', 'hrd'] },
  { group: 'Mitra sekolah', to: { name: 'pesan-instansi' }, label: 'Pesan instansi', icon: Chat, roles: ['admin', 'hrd'] },
  { group: 'Pengaturan', to: { name: 'pengaturan' }, label: 'Pengaturan sistem', icon: Settings, roles: ['admin'] },
  { group: 'Pengaturan', to: { name: 'pengguna' }, label: 'Pengguna', icon: UserMultiple, roles: ['admin'] },
  // Jabatan DBIS ke role E-PKL untuk karyawan yang masuk lewat DBIS (2026-11-13).
  { group: 'Pengaturan', to: { name: 'pemetaan-jabatan' }, label: 'Pemetaan jabatan', icon: UserRole, roles: ['admin'] },
  { group: 'Pengaturan', to: { name: 'pesan-keluar' }, label: 'Pesan keluar', icon: Email, roles: ['admin', 'hrd'] },
  { group: 'Pengaturan', to: { name: 'audit-log' }, label: 'Audit log', icon: RecentlyViewed, roles: ['admin', 'hrd'] },
];

// `user` dipakai menu yang bergantung pada keadaan akun (mis. Cari lowongan mahasiswa); tanpa user, semua menu peran itu.
export const menuFor = (role, user) => menuItems.filter((item) => item.roles.includes(role) && !item.hidden?.(user));

// Bilah bawah di HP: paling banyak empat tujuan harian per peran dengan label pendek. Sisanya tetap di laci Menu.
const TABS = {
  admin: [['beranda', 'Beranda'], ['seleksi', 'Pendaftar'], ['peserta', 'Peserta'], ['pesan-instansi', 'Pesan']],
  hrd: [['beranda', 'Beranda'], ['seleksi', 'Pendaftar'], ['peserta', 'Peserta'], ['pesan-instansi', 'Pesan']],
  divisi: [['beranda', 'Beranda'], ['kebutuhan', 'Kebutuhan'], ['peserta-divisi', 'Peserta'], ['penilaian', 'Penilaian']],
  pemohon: [['pengajuan-saya', 'Pengajuan'], ['monitoring-siswa', 'Monitoring'], ['identitas-instansi', 'Instansi'], ['pesan-hrd', 'Chat']],
  mahasiswa: [['lamaran-saya', 'Lamaran'], ['lowongan-siswa', 'Lowongan'], ['profil-mahasiswa', 'Profil']],
};
export function tabsFor(role, user) {
  const items = menuFor(role, user);
  return (TABS[role] ?? []).flatMap(([name, label]) => {
    const item = items.find((i) => i.to.name === name);
    return item ? [{ ...item, label }] : [];
  });
}
export const hasMoreMenu = (role, user) => menuFor(role, user).length > tabsFor(role, user).length;

// Ikon grup di sidebar kecil.
const GROUP_ICONS = { Rekrutmen: UserFollow, Peserta: Group, 'Mitra sekolah': Partnership, Pengaturan: Settings };

// state.fromMenu tersimpan di riwayat browser, jadi tombol Kembali tetap tepat saat pengguna mundur ke halaman ini (lib/back-navigation).
export const menuLink = (item) => ({ ...item.to, state: { fromMenu: true } });
// Halaman detail (mis. /sekolah/12) menandai menu induknya lewat meta.menu.
// Lowongan dipakai bersama akun instansi (menu Pengajuan PKL) dan mahasiswa (menu Cari lowongan sendiri), jadi nama rute
// dan induknya juga dicocokkan.
export const isMenuActive = (item, route) => [route.meta.menu ?? route.name, route.name, route.meta.parent].includes(item.to.name);
export const chatMenus = ['pesan-hrd', 'pesan-instansi'];

// Menu dikelompokkan per alur kerja; judul kelompok hanya dipakai bila menunya cukup banyak (HRD dan admin).
export function menuGroupsFor(role, user) {
  const items = menuFor(role, user);
  if (items.length <= 6) return [{ label: null, items }];
  const groups = [];
  for (const item of items) {
    const label = item.group ?? null;
    if (groups.at(-1)?.label !== label) groups.push({ label, icon: GROUP_ICONS[label], items: [] });
    groups.at(-1).items.push(item);
  }
  return groups;
}
