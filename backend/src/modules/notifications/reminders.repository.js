import { prisma } from '../../config/prisma.js';
import { fromDateString } from '../../utils/dates.js';

// Mengklaim satu pengingat. Constraint UNIQUE(type, entity_id, scheduled_for) membuat klaim kedua bernilai 0,
// sehingga job yang berjalan ulang atau berjalan bersamaan tidak mengirim pengingat ganda.
export async function claim(type, entityId, scheduledFor, db = prisma) {
  const { count } = await db.reminderLog.createMany({
    data: [{ type, entityId, scheduledFor: fromDateString(scheduledFor) }],
    skipDuplicates: true,
  });
  return count === 1;
}
