// Stops `pnpm install` on a Node older than the project's (root `preinstall` script).
// Node 24 LTS was chosen by Adel on 5 Dec 2026 (research R1).

export const MIN_NODE_MAJOR = 24;

/**
 * @param {string} version A Node version such as "24.23.0" or "v24.23.0".
 * @returns {{ ok: boolean, message: string }}
 */
export function checkNodeVersion(version) {
  const major = Number(/^v?(\d+)\.\d+\.\d+/.exec(version)?.[1]);
  if (major >= MIN_NODE_MAJOR) return { ok: true, message: "" };
  return {
    ok: false,
    message:
      `Casamia needs Node ${String(MIN_NODE_MAJOR)} or newer; this is Node ${version || "(unknown)"}. ` +
      "Install the version in .node-version (for example with `fnm use` or `nvm use`) and run " +
      "`pnpm install` again.",
  };
}

/**
 * Print the message and exit with 1 when the version is too old.
 * @param {string} version
 * @param {{ error: (message: string) => void }} log
 * @param {{ exit: (code: number) => void }} proc
 */
export function run(version, log, proc) {
  const result = checkNodeVersion(version);
  if (!result.ok) {
    log.error(result.message);
    proc.exit(1);
  }
}

run(process.versions.node, console, process);
