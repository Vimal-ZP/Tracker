import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { assertProductionConfig, env, isDevAuthEnabled } from './config/env.js';

async function main() {
  assertProductionConfig();
  await connectDatabase();
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`WorkSphere API listening on :${env.port}`);
    console.log(`Auth mode: ${isDevAuthEnabled() ? 'DEV bypass' : 'Entra JWT'}`);
    console.log(`Business timezone: ${env.businessTimezone}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
