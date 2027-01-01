import { constants } from "node:fs";
import { copyFile, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { stdin as input, stdout as output } from "process";
import readline from "readline/promises";

const IGNORE = new Set(["node_modules", ".git", ".direnv"]);
const PLACEHOLDER = "the_application_name";
const GRAPH_PLACEHOLDER = /\btheApplicationNameGraph\b/g;
const INIT_SCRIPT = fileURLToPath(import.meta.url);

const argProjectName = process.argv[2]?.trim();
const rl = readline.createInterface({ input, output });

const newProjectName = argProjectName || (await rl.question("Enter new project name: ")).trim();

rl.close();

if (!newProjectName) {
  console.error("Project name cannot be empty.");
  process.exit(1);
}

const [first = "app", ...rest] = newProjectName.match(/[a-z0-9]+/gi) ?? [];
const projectIdentifier =
  first[0].toLowerCase() +
  first.slice(1) +
  rest.map((word) => word[0].toUpperCase() + word.slice(1)).join("");
const graphName = `${/^\d/.test(projectIdentifier) ? "_" : ""}${projectIdentifier}Graph`;

const files = await walk(process.cwd());
let changedFiles = 0;

for (const file of files) {
  const changed = await replaceInFile(file, (content) =>
    content.replace(GRAPH_PLACEHOLDER, graphName).split(PLACEHOLDER).join(newProjectName),
  );
  if (changed) changedFiles += 1;
}

try {
  await copyFile(".env.example", ".env", constants.COPYFILE_EXCL);
  console.log("Created .env from .env.example.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}

console.log(
  `Done. Renamed the project to "${newProjectName}" and the graph to "${graphName}" in ${changedFiles} file(s).`,
);

// Utils

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (IGNORE.has(entry.name)) continue;
    if (
      entry.name === ".env" ||
      (entry.name.startsWith(".env.") && entry.name !== ".env.example")
    ) {
      continue;
    }

    const path = `${dir}/${entry.name}`;
    if (path === INIT_SCRIPT) continue;

    if (entry.isDirectory()) {
      files.push(...(await walk(path)));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }

  return files;
}

async function replaceInFile(path, transform) {
  try {
    const content = await readFile(path, "utf8");
    const nextContent = transform(content);
    if (nextContent === content) return false;
    await writeFile(path, nextContent, "utf8");
    return true;
  } catch {
    // Skip non-text files or unreadable files.
    return false;
  }
}