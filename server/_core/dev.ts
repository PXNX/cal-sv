import "dotenv/config";
import { createApp, listen } from "./app";
import { setupVite } from "./vite";

async function startServer() {
  const { app, server } = await createApp();
  await setupVite(app, server);
  await listen(app, server);
}

startServer().catch(console.error);
