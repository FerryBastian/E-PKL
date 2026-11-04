// Foto kamera dikecilkan sebelum dikirim: foto HP sering melebihi batas unggahan, sedangkan 2.000px sudah cukup untuk membaca
// dokumen. Yang disimpan selalu JPEG, jadi hasilnya lolos aturan file chat.
const MAX_EDGE = 2000;
const QUALITY = 0.85;

export function fitWithin(width, height, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

const pad = (value) => String(value).padStart(2, '0');
export function photoFileName(now = new Date()) {
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return `foto-${date}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.jpg`;
}

// `source` boleh berupa video kamera atau gambar yang sudah dibaca browser.
export async function photoFromSource(source, sourceWidth, sourceHeight) {
  const { width, height } = fitWithin(sourceWidth, sourceHeight, MAX_EDGE);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(source, 0, 0, width, height);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', QUALITY); });
  return blob ? new File([blob], photoFileName(), { type: 'image/jpeg' }) : null;
}

// Foto yang tidak bisa dibaca browser dikembalikan apa adanya, supaya aturan file biasa yang menilainya.
export async function compressPhoto(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const photo = await photoFromSource(bitmap, bitmap.width, bitmap.height);
    bitmap.close();
    return photo ?? file;
  } catch {
    return file;
  }
}
