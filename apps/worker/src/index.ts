import { startWorkers } from './start.js';

const handle = startWorkers();

async function shutdown() {
  await handle.shutdown();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
