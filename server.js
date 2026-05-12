const express = require("express");
const path = require("node:path");
const { scanProject } = require("./src/scanner");

function createApp() {
  const app = express();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, "public")));

  app.get("/api/health", (_request, response) => {
    response.json({ ok: true });
  });

  app.post("/api/scan", async (request, response) => {
    try {
      const report = await scanProject(request.body?.path || process.cwd());
      response.json(report);
    } catch (error) {
      response.status(400).json({
        error: error.message || "Unable to scan project.",
      });
    }
  });

  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const app = createApp();

  app.listen(port, "127.0.0.1", () => {
    console.log(`RepoReady is running at http://127.0.0.1:${port}`);
  });
}

module.exports = {
  createApp,
};
