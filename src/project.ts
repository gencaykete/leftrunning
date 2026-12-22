import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";

const MARKERS = [
  "package.json", "deno.json", "pyproject.toml", "requirements.txt", "manage.py", "go.mod",
  "Cargo.toml", "Gemfile", "composer.json", "pom.xml", "build.gradle", "mix.exs", ".git",
];

/** Package managers keep their own git repositories here. */
const SYSTEM = ["/opt/homebrew", "/usr/local", "/home/linuxbrew", "/System", "/Library"];

export interface Project {
  name: string;
  path: string;
  gone: boolean;
}

/** "web" says little in a monorepo, so prefix it with the repository: "shop/web". */
function nameOf(path: string, home: string): string {
  for (let dir = path; dir !== home && dirname(dir) !== dir; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) return dir === path ? basename(path) : `${basename(dir)}/${basename(path)}`;
  }
  return basename(path);
}

/** Finds the project a directory belongs to, or null when it is not somewhere people keep projects. */
export function findProject(cwd: string, home = homedir(), deleted = false): Project | null {
  if (cwd === home || dirname(cwd) === cwd) return null;
  if (SYSTEM.some((dir) => cwd === dir || cwd.startsWith(dir + "/"))) return null;
  if (cwd.startsWith(home + sep)) {
    const top = cwd.slice(home.length + 1).split(sep)[0]!;
    const appData = top.startsWith(".") || top === "Library" || top === "AppData";
    // Coding agents keep their worktrees in hidden folders.
    if (appData && !cwd.split(sep).includes("worktrees")) return null;
  }
  if (deleted || !existsSync(cwd)) return { name: basename(cwd), path: cwd, gone: true };
  for (let dir = cwd; dir !== home && dirname(dir) !== dir; dir = dirname(dir)) {
    if (MARKERS.some((marker) => existsSync(join(dir, marker)))) return { name: nameOf(dir, home), path: dir, gone: false };
  }
  return cwd.startsWith(home + sep) ? { name: basename(cwd), path: cwd, gone: false } : null;
}

/** Windows does not expose working directories, so look for the project in the command line. */
export function pathFromCommand(command: string): string | null {
  const m = /([A-Za-z]:\\[^"<>|?*]*?)\\node_modules\\/.exec(command);
  if (!m || /\\(AppData|Program Files[^\\]*)(\\|$)/i.test(m[1]!)) return null;
  return m[1]!;
}

/** When git last recorded activity here (commit, checkout, staging), or null outside a repository. */
export function lastGitActivity(path: string): number | null {
  for (let dir = path; ; dir = dirname(dir)) {
    const git = join(dir, ".git");
    if (existsSync(git)) {
      let gitDir = git;
      if (statSync(git).isFile()) {
        // Worktrees and submodules point elsewhere.
        const target = /^gitdir: (.+)$/m.exec(readFileSync(git, "utf8"))?.[1];
        if (!target) return null;
        gitDir = resolve(dir, target);
      }
      const times = ["index", "HEAD", "logs/HEAD"].flatMap((file) => {
        const stat = statSync(join(gitDir, file), { throwIfNoEntry: false });
        return stat ? [stat.mtimeMs] : [];
      });
      return times.length ? Math.max(...times) : null;
    }
    if (dirname(dir) === dir) return null;
  }
}
