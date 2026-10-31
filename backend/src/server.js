import app from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { prisma } from './config/prisma.js';
import { startJobs } from './jobs/index.js';

const server = app.listen(env.port, () => logger.info(`E-PKL API listening on port ${env.port}`));
const jobs = startJobs();
const shutdown = async () => {
  jobs.forEach((job) => job.stop());
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
