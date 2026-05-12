# RepoReady

RepoReady is a local web app that scans a project before you publish it on GitHub.
It gives you a release score, failed checks, and the next actions that matter most.

## Why This Exists

AI can create a project quickly, but publishing still fails when a repo lacks clear
scripts, documentation, safety checks, or repeatable tests. RepoReady turns those
professional habits into a simple checklist.

## Features

- Scans a local project path from a browser UI
- Checks README, scripts, `.gitignore`, license, lockfile, CI, and secret-risk files
- Generates a score from 0 to 100
- Prioritizes the top follow-up actions
- Keeps the scanner logic separate from the web UI for easier maintenance

## Installation

```bash
npm install
```

## Usage

```bash
npm start
```

Then open:

```text
http://127.0.0.1:3000
```

Leave the path field blank to scan RepoReady itself, or enter an absolute project
path such as:

```text
/Users/apple/Documents/Codex/产品部/repo-ready
```

## Development

```bash
npm run dev
```

## Testing

```bash
npm test
```

## Project Structure

```text
server.js          Express server and API routes
src/scanner.js     Core readiness scanner
public/            Browser UI
test/              Node test runner tests
```

## Publishing Checklist

- Run `npm test`
- Run RepoReady against this repository
- Commit small, reviewable changes
- Push to GitHub
- Watch the GitHub Actions CI result

## License

MIT
