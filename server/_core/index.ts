import "dotenv/config";
import { createApp, listen } from "./app";
import { serveStatic } from "./static";

async function startServer() {
  const { app, server } = await createApp();
  serveStatic(app);
  await listen(app, server);
}

startServer().catch(console.error);
