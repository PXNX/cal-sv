import express from "express";
import { createApp } from "./app";
import { serveStatic } from "./static";

const { app: apiApp } = await createApp();
const app = express();
app.use(apiApp);
serveStatic(app);

export default app;
