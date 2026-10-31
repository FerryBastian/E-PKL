import Home from '@carbon/icons/es/home/20';
import Notification from '@carbon/icons/es/notification/20';

// Menu sidebar per peran. Fitur yang belum dibangun tidak didaftarkan di sini (DESIGN.md bagian 5).
export const menuItems = [
  { to: { name: 'beranda' }, label: 'Beranda', icon: Home, roles: ['admin', 'hrd', 'divisi', 'sekolah'] },
  { to: { name: 'notifikasi' }, label: 'Notifikasi', icon: Notification, roles: ['admin', 'hrd'] },
];

export const menuFor = (role) => menuItems.filter((item) => item.roles.includes(role));
