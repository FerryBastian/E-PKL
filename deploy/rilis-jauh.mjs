/**
 * Rilis DIIP dari mana saja: memindahkan cabang `produksi` di GitHub ke commit yang dipilih, lalu menunggu server
 * merilisnya sendiri sambil membaca /autorilis.json. Lihat docs/rilis-otomatis.md.
 *   node deploy/rilis-jauh.mjs                    rilis HEAD
 *   node deploy/rilis-jauh.mjs <commit>           rilis commit atau cabang tertentu
 *   node deploy/rilis-jauh.mjs <commit> --paksa   termasuk bila produksi harus mundur
 *   node deploy/rilis-jauh.mjs --status           status rilis terakhir
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.DIIP_URL || 'https://diip.dtech-engineering.com';
const jeda = Number(process.env.DIIP_JEDA_MS) || 15_000;
const batas = Number(process.env.DIIP_BATAS_MS) || 20 * 60_000;
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const coba = (...a) => { try { return git(...a); } catch { return null; } };

async function bacaStatus() {
  const r = await fetch(`${url}/autorilis.json?t=${Date.now()}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`autorilis.json HTTP ${r.status}`);
  return r.json();
}
const cetak = (s) => console.log(`${s.waktu}  ${s.commit}  ${s.keadaan.padEnd(9)} ${s.tahap}`);
const tolak = (pesan) => { console.error(pesan); return 1; };

async function rilis(argumen) {
  const paksa = argumen.includes('--paksa');
  const ref = argumen.find((a) => !a.startsWith('--')) ?? 'HEAD';
  git('fetch', 'origin', '--prune', '--quiet');
  const target = git('rev-parse', `${ref}^{commit}`);
  const pendek = target.slice(0, 7);
  if (!git('branch', '-r', '--contains', target)) return tolak(`${pendek} belum ada di GitHub. Push dulu cabangnya.`);

  const lama = coba('rev-parse', '--verify', '--quiet', 'refs/remotes/origin/produksi');
  if (lama === target) {
    console.log(`produksi sudah di ${pendek}.`);
  } else {
    if (lama) {
      const manual = git('diff', '--name-only', lama, target, '--', 'backend/package.json', 'backend/prisma');
      if (manual) return tolak(`${pendek} perlu rilis manual, karena berkas ini berubah:\n${manual}`);
      if (coba('merge-base', '--is-ancestor', lama, target) === null && !paksa) {
        return tolak(`produksi (${lama.slice(0, 7)}) bukan leluhur ${pendek}, jadi kode produksi akan mundur. Ulangi dengan --paksa bila memang itu maksudnya.`);
      }
      console.log(`produksi: ${lama.slice(0, 7)} -> ${pendek}`);
      const log = git('log', '--oneline', `${lama}..${target}`);
      if (log) console.log(log.split('\n').map((l) => `  + ${l}`).join('\n'));
    }
    const dorong = paksa && lama ? [`--force-with-lease=produksi:${lama}`] : [];
    git('push', '--quiet', ...dorong, 'origin', `${target}:refs/heads/produksi`);
    console.log(`Cabang produksi dipindah ke ${pendek}. Server memeriksa tiap 2 menit.`);
  }

  const akhir = Date.now() + batas;
  let sebelumnya = '';
  while (Date.now() < akhir) {
    let s;
    try { s = await bacaStatus(); } catch (e) { console.log(`  (status belum terbaca: ${e.message})`); }
    if (s?.commit === pendek) {
      const baris = `${s.keadaan}|${s.tahap}`;
      if (baris !== sebelumnya) cetak(s);
      sebelumnya = baris;
      if (s.keadaan === 'BERHASIL') { console.log('RILIS BERHASIL.'); return 0; }
      if (s.keadaan === 'GAGAL') {
        console.log(`RILIS GAGAL di tahap ${s.tahap}. Log di server: /www/diip-autorilis/log/ (hanya root).`);
        return 1;
      }
    }
    await new Promise((r) => setTimeout(r, jeda));
  }
  console.log('Belum selesai sampai batas waktu. Cek lagi: node deploy/rilis-jauh.mjs --status');
  return 2;
}

// process.exitCode, bukan process.exit(): di Windows, exit saat koneksi fetch masih terbuka memicu assertion libuv.
const argumen = process.argv.slice(2);
if (argumen.includes('--status')) cetak(await bacaStatus());
else process.exitCode = await rilis(argumen);
