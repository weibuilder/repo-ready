const fs = require("node:fs/promises");
const path = require("node:path");

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".turbo",
  ".vercel",
]);

const TEXT_EXTENSIONS = new Set([
  ".env",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".jsx",
  ".yml",
  ".yaml",
  ".toml",
  ".txt",
]);

async function fileExists(targetPath) {
  try {
    const stat = await fs.stat(targetPath);
    return stat.isFile() || stat.isDirectory();
  } catch {
    return false;
  }
}

async function readTextIfExists(targetPath) {
  try {
    return await fs.readFile(targetPath, "utf8");
  } catch {
    return "";
  }
}

async function readJsonIfExists(targetPath) {
  try {
    const raw = await fs.readFile(targetPath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function listFiles(rootPath, currentPath = rootPath, files = []) {
  const entries = await fs.readdir(currentPath, { withFileTypes: true });

  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;

    const absolutePath = path.join(currentPath, entry.name);
    const relativePath = path.relative(rootPath, absolutePath);

    if (entry.isDirectory()) {
      await listFiles(rootPath, absolutePath, files);
    } else {
      files.push(relativePath);
    }
  }

  return files;
}

function hasMeaningfulScript(packageJson, scriptName) {
  const script = packageJson?.scripts?.[scriptName];
  return Boolean(script && !script.includes("no test specified"));
}

function readmeHas(readmeText, patterns) {
  return patterns.some((pattern) => pattern.test(readmeText));
}

function makeCheck({ id, title, category, weight, passed, why, fix }) {
  return {
    id,
    title,
    category,
    weight,
    status: passed ? "pass" : "fail",
    why,
    fix: passed ? "" : fix,
  };
}

async function scanProject(inputPath = process.cwd()) {
  const rootPath = path.resolve(inputPath || process.cwd());
  const stat = await fs.stat(rootPath);

  if (!stat.isDirectory()) {
    throw new Error("Scan target must be a directory.");
  }

  const files = await listFiles(rootPath);
  const fileSet = new Set(files.map((file) => file.replaceAll(path.sep, "/")));
  const packageJson = await readJsonIfExists(path.join(rootPath, "package.json"));
  const readmeText = await readTextIfExists(path.join(rootPath, "README.md"));
  const gitignoreText = await readTextIfExists(path.join(rootPath, ".gitignore"));
  const hasWorkflow = files.some((file) => file.replaceAll(path.sep, "/").startsWith(".github/workflows/"));
  const envFiles = files.filter((file) => /^\.env($|\.)/.test(file.replaceAll(path.sep, "/")));
  const likelySecretFiles = files.filter((file) => {
    const normalized = file.toLowerCase().replaceAll(path.sep, "/");
    return normalized.includes("secret") || normalized.includes("token") || normalized.endsWith(".pem");
  });

  const checks = [
    makeCheck({
      id: "git-repo",
      title: "Git repository initialized",
      category: "Versioning",
      weight: 10,
      passed: await fileExists(path.join(rootPath, ".git")),
      why: "A Git repository keeps project history reviewable and reversible.",
      fix: "Run `git init`, then make small commits with clear messages.",
    }),
    makeCheck({
      id: "package-json",
      title: "Project metadata exists",
      category: "Project",
      weight: 8,
      passed: Boolean(packageJson),
      why: "`package.json` documents the app name, scripts, dependencies, and license.",
      fix: "Create `package.json` and keep scripts understandable for future maintainers.",
    }),
    makeCheck({
      id: "start-script",
      title: "Start script is available",
      category: "Project",
      weight: 8,
      passed: hasMeaningfulScript(packageJson, "start"),
      why: "A standard start command lets others run the project without guessing.",
      fix: "Add a working `start` script to `package.json`.",
    }),
    makeCheck({
      id: "test-script",
      title: "Test script is available",
      category: "Quality",
      weight: 10,
      passed: hasMeaningfulScript(packageJson, "test"),
      why: "Tests turn future changes from blind edits into checked edits.",
      fix: "Add a real `test` script and at least one focused test for core behavior.",
    }),
    makeCheck({
      id: "readme",
      title: "README exists",
      category: "Documentation",
      weight: 10,
      passed: Boolean(readmeText.trim()),
      why: "The README is the front door for users, collaborators, and your future self.",
      fix: "Add `README.md` with what the project does, how to run it, and how to contribute.",
    }),
    makeCheck({
      id: "readme-install",
      title: "README explains installation",
      category: "Documentation",
      weight: 6,
      passed: readmeHas(readmeText, [/install/i, /npm install/i, /安装/]),
      why: "A reader should know how to prepare the project in under a minute.",
      fix: "Add an Installation section with exact commands.",
    }),
    makeCheck({
      id: "readme-usage",
      title: "README explains usage",
      category: "Documentation",
      weight: 6,
      passed: readmeHas(readmeText, [/usage/i, /npm start/i, /使用/]),
      why: "Usage docs reduce support questions and make the project feel complete.",
      fix: "Add a Usage section with the common path from start to result.",
    }),
    makeCheck({
      id: "gitignore",
      title: ".gitignore exists",
      category: "Safety",
      weight: 8,
      passed: Boolean(gitignoreText.trim()),
      why: "A good ignore file prevents dependencies, build output, and private files from entering Git.",
      fix: "Add `.gitignore` and include `node_modules`, `.env`, coverage, and build folders.",
    }),
    makeCheck({
      id: "gitignore-env",
      title: ".gitignore protects env files",
      category: "Safety",
      weight: 8,
      passed: gitignoreText.includes(".env"),
      why: "Environment files often contain local secrets or machine-specific settings.",
      fix: "Add `.env` and `.env.*` to `.gitignore`, then keep only safe examples committed.",
    }),
    makeCheck({
      id: "license",
      title: "License exists",
      category: "Publishing",
      weight: 6,
      passed: fileSet.has("LICENSE") || fileSet.has("LICENSE.md"),
      why: "A license tells others what they can legally do with the code.",
      fix: "Add a license file, usually MIT for simple public tools.",
    }),
    makeCheck({
      id: "ci",
      title: "GitHub Actions workflow exists",
      category: "Automation",
      weight: 8,
      passed: hasWorkflow,
      why: "CI catches broken commits before they become broken releases.",
      fix: "Add `.github/workflows/ci.yml` that installs dependencies and runs tests.",
    }),
    makeCheck({
      id: "lockfile",
      title: "Dependency lockfile exists",
      category: "Reproducibility",
      weight: 6,
      passed: fileSet.has("package-lock.json") || fileSet.has("pnpm-lock.yaml") || fileSet.has("yarn.lock"),
      why: "A lockfile makes installs repeatable across machines and CI.",
      fix: "Commit the package manager lockfile generated by your install command.",
    }),
    makeCheck({
      id: "env-files",
      title: "No env files are ready to commit",
      category: "Safety",
      weight: 6,
      passed: envFiles.length === 0,
      why: "Local env files should stay out of public repositories.",
      fix: `Move or ignore these env files: ${envFiles.join(", ")}`,
    }),
    makeCheck({
      id: "secret-names",
      title: "No obvious secret-like files found",
      category: "Safety",
      weight: 6,
      passed: likelySecretFiles.length === 0,
      why: "Files named like secrets or tokens deserve review before publishing.",
      fix: `Review these files before committing: ${likelySecretFiles.join(", ")}`,
    }),
  ];

  const totalWeight = checks.reduce((sum, check) => sum + check.weight, 0);
  const passedWeight = checks
    .filter((check) => check.status === "pass")
    .reduce((sum, check) => sum + check.weight, 0);
  const score = Math.round((passedWeight / totalWeight) * 100);

  return {
    rootPath,
    score,
    status: score >= 85 ? "ready" : score >= 65 ? "needs-work" : "not-ready",
    summary: {
      passed: checks.filter((check) => check.status === "pass").length,
      failed: checks.filter((check) => check.status === "fail").length,
      total: checks.length,
      scannedFiles: files.length,
    },
    checks,
    nextActions: checks
      .filter((check) => check.status === "fail")
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 5)
      .map((check) => check.fix),
  };
}

module.exports = {
  scanProject,
};
