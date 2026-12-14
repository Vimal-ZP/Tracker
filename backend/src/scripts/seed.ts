import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { WorkType } from '../models/WorkType.js';
import { WorkStatus } from '../models/WorkStatus.js';
import { getSettings } from '../services/settingsService.js';
import { User } from '../models/User.js';
import { ensureCategories } from '../services/performance/performanceService.js';
import { PointCategory } from '../models/PointCategory.js';

const WORK_TYPES = [
  'Task',
  'Bug',
  'Meeting',
  'Discussion',
  'UI Review',
  'User Story',
  'Epic',
  'API Integration',
  'Unit Testing',
  'Data Setup',
];

const WORK_STATUSES = [
  'Not Started',
  'In Progress',
  'Blocked',
  'PR Raised',
  'Ready for Testing',
  'Completed',
  'Closed',
  'Pending',
  'Reassigned',
  'Fixed',
];

async function seed() {
  await connectDatabase();
  await getSettings();

  for (let i = 0; i < WORK_TYPES.length; i++) {
    await WorkType.updateOne(
      { name: WORK_TYPES[i] },
      { $setOnInsert: { name: WORK_TYPES[i], isActive: true, displayOrder: i + 1 } },
      { upsert: true },
    );
  }

  for (let i = 0; i < WORK_STATUSES.length; i++) {
    await WorkStatus.updateOne(
      { name: WORK_STATUSES[i] },
      { $setOnInsert: { name: WORK_STATUSES[i], isActive: true, displayOrder: i + 1 } },
      { upsert: true },
    );
  }

  await ensureCategories();

  const typeCount = await WorkType.countDocuments();
  const statusCount = await WorkStatus.countDocuments();
  const userCount = await User.countDocuments();
  const categoryCount = await PointCategory.countDocuments();
  console.log(
    `Seeded work types: ${typeCount}, statuses: ${statusCount}, users: ${userCount}, point categories: ${categoryCount}`,
  );
  await disconnectDatabase();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDatabase();
  process.exit(1);
});
