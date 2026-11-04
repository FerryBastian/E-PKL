import { beforeEach, describe, expect, it } from 'vitest';
import { arrivedFromPage, recordArrival, showsBack } from './back-navigation';

const page = (name, meta = {}, parent = null) => ({ name, meta: { layout: 'app', ...meta }, matched: [parent ?? { name }] });
const start = { meta: {}, matched: [] };
const seleksi = page('seleksi');
const beranda = page('beranda');
// `matched[0]` harus objek yang sama, seperti catatan rute asli di vue-router.
const parent = { name: 'peserta' };
const list = { name: 'peserta', meta: { layout: 'app' }, matched: [parent] };
const filtered = { ...list };
const modal = page('peserta-detail', { modalTitle: 'Detail', menu: 'peserta' }, parent);

const history = (state = {}) => ({ state, replaceState(next) { this.state = next; } });

describe('recordArrival', () => {
  beforeEach(() => { arrivedFromPage.value = false; });

  it('dari tautan di halaman lain terhitung tiba dari halaman', () => {
    recordArrival(seleksi, beranda, history());
    expect(arrivedFromPage.value).toBe(true);
  });

  it('dari sidebar tidak terhitung', () => {
    arrivedFromPage.value = true;
    recordArrival(seleksi, beranda, history({ fromMenu: true }));
    expect(arrivedFromPage.value).toBe(false);
  });

  it('buka langsung atau muat ulang tidak terhitung', () => {
    recordArrival(seleksi, start, history());
    expect(arrivedFromPage.value).toBe(false);
  });

  it('dari halaman publik tidak terhitung', () => {
    recordArrival(seleksi, page('masuk', { layout: 'auth' }), history());
    expect(arrivedFromPage.value).toBe(false);
  });

  it('filter dan modal di halaman yang sama tidak mengubah keadaan', () => {
    recordArrival(filtered, list, history());
    expect(arrivedFromPage.value).toBe(false);
    arrivedFromPage.value = true;
    recordArrival(modal, list, history());
    recordArrival(list, modal, history());
    expect(arrivedFromPage.value).toBe(true);
  });

  it('riwayat filter mewarisi tanda sidebar, supaya mundur ke sana dari halaman lain tetap tanpa tombol', () => {
    const entry = history({ position: 4 });
    recordArrival(filtered, list, entry);
    expect(entry.state).toEqual({ position: 4, fromMenu: true });
    recordArrival(seleksi, beranda, entry);
    expect(arrivedFromPage.value).toBe(false);
  });

  it('halaman yang dibuka lewat tautan tidak mendapat tanda sidebar saat difilter', () => {
    arrivedFromPage.value = true;
    const entry = history({ position: 4 });
    recordArrival(filtered, list, entry);
    expect(entry.state.fromMenu).toBeUndefined();
  });
});

describe('showsBack', () => {
  it('halaman menu dari sidebar tidak punya tombol, dari tautan punya', () => {
    expect(showsBack(page('seleksi'), 'hrd', false)).toBe(false);
    expect(showsBack(page('seleksi'), 'hrd', true)).toBe(true);
  });

  it('beranda peran dan tab Pengajuan tidak pernah punya tombol', () => {
    expect(showsBack(page('beranda'), 'hrd', true)).toBe(false);
    expect(showsBack(page('pengajuan-saya'), 'pemohon', true)).toBe(false);
    expect(showsBack(page('lowongan-siswa'), 'pemohon', true)).toBe(false);
  });

  it('halaman detail yang bukan menu selalu punya tombol', () => {
    expect(showsBack(page('lowongan-siswa-detail', { menu: 'pengajuan-saya' }), 'pemohon', false)).toBe(true);
    expect(showsBack(page('pesan-instansi-detail', { menu: 'pesan-instansi' }), 'hrd', false)).toBe(true);
  });

  it('modal mengikuti halaman di belakangnya', () => {
    expect(showsBack(modal, 'hrd', false)).toBe(false);
    expect(showsBack(modal, 'hrd', true)).toBe(true);
  });

  it('menu dinilai per peran: halaman yang bukan menu peran ini tetap punya tombol', () => {
    expect(showsBack(page('seleksi'), 'divisi', false)).toBe(true);
  });
});
