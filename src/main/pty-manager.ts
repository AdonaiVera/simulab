import { execFileSync } from "child_process";

let cachedShellPath: string | null = null;

export function getLoginShellPath(): string {
  if (cachedShellPath) return cachedShellPath;
  if (process.platform === "win32") return process.env.PATH || "";

  const shell = process.env.SHELL || "/bin/zsh";
  try {
    const result = execFileSync(shell, ["-ilc", "echo __PATH__=$PATH"], {
      encoding: "utf-8",
      timeout: 5000,
      env: { ...process.env },
    });
    const match = result.match(/__PATH__=(.+)/);
    if (match) {
      cachedShellPath = match[1].trim();
      return cachedShellPath;
    }
  } catch {}
  return process.env.PATH || "";
}
