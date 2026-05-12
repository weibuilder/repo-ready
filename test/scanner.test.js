const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { scanProject } = require("../src/scanner");

async function makeProject(files) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "repo-ready-"));

  for (const [relativePath, content] of Object.entries(files)) {
    const absolutePath = path.join(root, relativePath);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, content);
  }

  return root;
}

test("scores a publish-ready Node project highly", async () => {
  const root = await makeProject({
    ".git/HEAD": "ref: refs/heads/main\n",
    ".github/workflows/ci.yml": "name: CI\n",
    ".gitignore": "node_modules\n.env\n.env.*\ncoverage\n",
    "LICENSE": "MIT License\n",
    "README.md": "# App\n\n## Installation\nnpm install\n\n## Usage\nnpm start\n",
    "package.json": JSON.stringify({
      scripts: {
        start: "node server.js",
        test: "node --test",
      },
    }),
    "package-lock.json": "{}\n",
  });

  const report = await scanProject(root);

  assert.equal(report.status, "ready");
  assert.ok(report.score >= 85);
  assert.equal(report.summary.failed, 0);
});

test("reports important gaps for an unfinished project", async () => {
  const root = await makeProject({
    "package.json": JSON.stringify({
      scripts: {
        test: "echo \"Error: no test specified\" && exit 1",
      },
    }),
    ".env": "API_KEY=secret\n",
  });

  const report = await scanProject(root);

  assert.equal(report.status, "not-ready");
  assert.ok(report.nextActions.some((action) => action.includes("test")));
  assert.ok(report.checks.some((check) => check.id === "env-files" && check.status === "fail"));
});
