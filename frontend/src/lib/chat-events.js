import { openChatStream } from '../api/messages';

// Stream SSE chat dibaca lewat fetch, bukan EventSource, karena EventSource tidak bisa mengirim header Authorization.
// Satu koneksi dipakai bersama semua panel: browser membatasi jumlah koneksi per situs. Pelanggan dipanggil dengan id
// percakapan yang berubah, atau tanpa id setiap kali tersambung, supaya perubahan yang terlewat saat putus ikut terambil.
// Sinyal mengetik dipisah ke pelanggannya sendiri: datang tiap beberapa detik dan tidak mengubah data, jadi tidak boleh memicu
// muat ulang.
const MIN_RETRY_MS = 1000;
const MAX_RETRY_MS = 30000;
// Server mengirim heartbeat setiap 25 detik. Diam lebih lama dari ini berarti koneksi mati tanpa sempat ditutup, mis. setelah
// laptop tidur.
const SILENCE_MS = 60000;

const listeners = new Set();
const typingListeners = new Set();
let controller = null;
// Memutus stream atau jeda coba ulang yang sedang berjalan, supaya kembali online langsung tersambung lagi.
let interrupt = null;
let backOnline = false;
const onOnline = () => {
  backOnline = true;
  interrupt?.();
};

export function takeEvents(buffer) {
  const blocks = buffer.split('\n\n');
  const rest = blocks.pop();
  const events = blocks.flatMap((block) => block.split('\n').filter((line) => line.startsWith('data: ')).map((line) => JSON.parse(line.slice(6))));
  return { events, rest };
}

const notify = (threadId) => listeners.forEach((listener) => listener(threadId));
const dispatch = (event) => {
  if (event.typing) typingListeners.forEach((listener) => listener(event));
  else notify(event.threadId);
};

function readWithin(reader, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Stream diam terlalu lama.')), ms);
    reader.read().then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function follow(response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  interrupt = () => reader.cancel().catch(() => {});
  try {
    let buffer = '';
    for (;;) {
      const { value, done } = await readWithin(reader, SILENCE_MS);
      if (done) return;
      const { events, rest } = takeEvents(buffer + value);
      buffer = rest;
      events.forEach(dispatch);
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

async function connect(isStaff, signal) {
  let retry = MIN_RETRY_MS;
  while (!signal.aborted) {
    try {
      const response = await openChatStream(isStaff, signal);
      retry = MIN_RETRY_MS;
      notify();
      await follow(response);
    } catch (error) {
      // Ditolak server (mis. akun belum terhubung ke instansi): mencoba lagi tidak akan mengubah jawabannya.
      if (error.status >= 400 && error.status < 500) return;
    }
    if (signal.aborted) return;
    if (!backOnline) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, retry);
        interrupt = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
    backOnline = false;
    retry = Math.min(retry * 2, MAX_RETRY_MS);
  }
}

// Memakai koneksi milik subscribeChat, jadi pemanggil tetap harus berlangganan chat.
export function subscribeTyping(listener) {
  typingListeners.add(listener);
  return () => typingListeners.delete(listener);
}

// `restart` untuk akun yang berganti tanpa muat ulang halaman (Ganti akun): koneksi lama masih berada di kanal akun sebelumnya
// walau ada panel yang masih memakainya.
export function subscribeChat(isStaff, listener, { restart = false } = {}) {
  listeners.add(listener);
  if (restart) controller?.abort();
  if (!controller || restart) {
    controller = new AbortController();
    window.addEventListener('online', onOnline);
    connect(isStaff, controller.signal);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    controller?.abort();
    controller = null;
    interrupt = null;
    window.removeEventListener('online', onOnline);
  };
}
