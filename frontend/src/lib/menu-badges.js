import { chatMenus } from './navigation';
import { useChatInboxStore } from '../stores/chat-inbox';
import { useTaskCountsStore } from '../stores/task-counts';

// Penanda angka di menu: chat belum dibaca untuk menu chat, tugas tertunda untuk menu lain. Dipakai sidebar lebar, sidebar
// kecil, laci, dan bilah bawah, supaya angkanya sama di semua tempat.
export function useMenuBadges() {
  const inbox = useChatInboxStore();
  const tasks = useTaskCountsStore();
  const badgeOf = (item) => (chatMenus.includes(item.to.name)
    ? { count: inbox.count, label: 'chat belum dibaca' }
    : { count: tasks.counts[item.to.name] ?? 0, label: 'tugas menunggu' });
  // Gabungan beberapa menu (grup di sidebar kecil, tombol Menu): angka total dan keterangan per jenis untuk pembaca layar.
  function sumOf(items) {
    let chat = 0;
    let task = 0;
    for (const item of items) {
      const { count } = badgeOf(item);
      if (chatMenus.includes(item.to.name)) chat += count;
      else task += count;
    }
    const parts = [chat && `${chat} chat belum dibaca`, task && `${task} tugas menunggu`].filter(Boolean);
    return { count: chat + task, label: parts.join(', ') };
  }
  return { badgeOf, sumOf };
}

export const badgeText = (count) => (count > 99 ? '99+' : String(count));
