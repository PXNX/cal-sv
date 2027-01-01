import express, { type Express } from "express";
import fs from "fs";
import path from "path";

function findStaticDir() {
  const candidates = [
    path.join(path.dirname(process.execPath), "public"),
    path.resolve(process.cwd(), "dist", "public"),
    path.resolve(process.cwd(), "public"),
  ];
  return (
    candidates.find(candidate => fs.existsSync(candidate)) ?? candidates[0]
  );
}

export function serveStatic(app: Express) {
  const distPath = findStaticDir();
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use((_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
