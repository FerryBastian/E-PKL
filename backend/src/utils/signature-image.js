import { crc32, deflateSync, inflateSync } from 'node:zlib';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
const MAX_SIDE = 4096;
const MAX_PIXELS = 4_000_000;
// Jumlah kanal per jenis warna PNG: abu-abu, RGB, abu-abu + alfa, RGBA. Kotak tanda tangan selalu menghasilkan RGBA.
const CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 };

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

// PDFKit membuka isi PNG di callback zlib, di luar jangkauan try/catch pemanggil: satu PNG rusak menghentikan seluruh
// proses Node. Karena itu isinya dibuka penuh di sini, lalu PNG disusun ulang hanya dari piksel yang sudah diperiksa.
// Mengembalikan null bila gambar rusak, terlalu besar, atau bukan PNG 8 bit tanpa interlace.
export function cleanSignaturePng(buffer) {
  if (!buffer || !buffer.subarray(0, 8).equals(PNG)) return null;
  let header = null;
  const idat = [];
  let ended = false;
  for (let pos = 8; !ended; ) {
    if (pos + 12 > buffer.length) return null;
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString('latin1', pos + 4, pos + 8);
    if (pos + 12 + length > buffer.length) return null;
    const data = buffer.subarray(pos + 8, pos + 8 + length);
    if (type === 'IHDR') {
      if (header || length !== 13) return null;
      header = data;
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') ended = true;
    pos += 12 + length;
  }
  if (!header || !idat.length) return null;

  const [width, height] = [header.readUInt32BE(0), header.readUInt32BE(4)];
  const channels = CHANNELS[header[9]];
  if (!width || !height || width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) return null;
  if (header[8] !== 8 || !channels || header[10] || header[11] || header[12]) return null;

  const row = width * channels + 1;
  const size = row * height;
  let pixels;
  try {
    pixels = inflateSync(Buffer.concat(idat), { maxOutputLength: size + 1024 });
  } catch {
    return null;
  }
  if (pixels.length < size) return null;
  for (let at = 0; at < size; at += row) if (pixels[at] > 4) return null;
  return Buffer.concat([PNG, chunk('IHDR', header), chunk('IDAT', deflateSync(pixels.subarray(0, size))), chunk('IEND', Buffer.alloc(0))]);
}
