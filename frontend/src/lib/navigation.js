import Catalog from '@carbon/icons/es/catalog/20';
import Dashboard from '@carbon/icons/es/dashboard/20';
import RecentlyViewed from '@carbon/icons/es/recently-viewed/20';
import DocumentTasks from '@carbon/icons/es/document--tasks/20';
import Education from '@carbon/icons/es/education/20';
import DocumentPdf from '@carbon/icons/es/document--pdf/20';
import Events from '@carbon/icons/es/events/20';
import Calendar from '@carbon/icons/es/calendar/20';
import Home from '@carbon/icons/es/home/20';
import Report from '@carbon/icons/es/report/20';
import Identification from '@carbon/icons/es/identification/20';
import TaskApproved from '@carbon/icons/es/task--approved/20';
import ListChecked from '@carbon/icons/es/list--checked/20';
import Notification from '@carbon/icons/es/notification/20';
import UserMultiple from '@carbon/icons/es/user--multiple/20';
import UserFollow from '@carbon/icons/es/user--follow/20';
import DocumentAdd from '@carbon/icons/es/document--add/20';

// Menu sidebar per peran. Fitur yang belum dibangun tidak didaftarkan di sini (DESIGN.md bagian 5).
export const menuItems = [
  { to: { name: 'beranda' }, label: 'Beranda', icon: Home, roles: ['admin', 'hrd', 'divisi', 'sekolah'] },
  { to: { name: 'monitoring' }, label: 'Monitoring', icon: Dashboard, roles: ['admin', 'hrd'] },
  { to: { name: 'pendaftaran' }, label: 'Pendaftaran PKL', icon: DocumentAdd, roles: ['sekolah'] },
  { to: { name: 'kebutuhan' }, label: 'Kebutuhan PKL', icon: ListChecked, roles: ['admin', 'hrd', 'divisi'] },
  { to: { name: 'seleksi' }, label: 'Seleksi pelamar', icon: TaskApproved, roles: ['admin', 'hrd'] },
  { to: { name: 'peserta' }, label: 'Master Data', icon: Identification, roles: ['admin', 'hrd'] },
  { to: { name: 'laporan' }, label: 'Data PKL', icon: Report, roles: ['admin', 'hrd', 'divisi'] },
  { to: { name: 'perpanjangan' }, label: 'Perpanjangan', icon: Calendar, roles: ['admin', 'hrd', 'divisi'] },
  { to: { name: 'pembekalan' }, label: 'Pembekalan', icon: Events, roles: ['admin', 'hrd'] },
  { to: { name: 'surat' }, label: 'Surat', icon: DocumentPdf, roles: ['admin', 'hrd'] },
  { to: { name: 'sekolah' }, label: 'Sekolah dan MOU', icon: Education, roles: ['admin', 'hrd'] },
  { to: { name: 'proposal-mou' }, label: 'Proposal MOU', icon: DocumentTasks, roles: ['admin', 'hrd'] },
  { to: { name: 'referensi' }, label: 'Referensi', icon: Catalog, roles: ['admin', 'hrd'] },
  { to: { name: 'akun-sekolah' }, label: 'Akun sekolah', icon: UserFollow, roles: ['admin', 'hrd'] },
  { to: { name: 'pengguna' }, label: 'Pengguna', icon: UserMultiple, roles: ['admin'] },
  { to: { name: 'notifikasi' }, label: 'Notifikasi', icon: Notification, roles: ['admin', 'hrd'] },
  { to: { name: 'audit-log' }, label: 'Audit log', icon: RecentlyViewed, roles: ['admin', 'hrd'] },
];

export const menuFor = (role) => menuItems.filter((item) => item.roles.includes(role));
