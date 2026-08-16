import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

function expandHome(path, home) {
	if (path === "~") return home;
	if (path.startsWith("~/") || path.startsWith("~\\")) return join(home, path.slice(2));
	return path;
}

export function resolveKittyCacheDirectory({
	env = process.env,
	platform = process.platform,
	home = homedir(),
	cwd = process.cwd(),
} = {}) {
	if (Object.hasOwn(env, "KITTY_CACHE_DIRECTORY")) {
		const configured = String(env.KITTY_CACHE_DIRECTORY ?? "");
		return isAbsolute(configured) ? configured : resolve(cwd, configured);
	}
	if (platform === "darwin") return join(home, "Library", "Caches", "kitty");
	const cacheHome = expandHome(String(env.XDG_CACHE_HOME || "~/.cache"), home);
	return join(cacheHome, "kitty");
}

export function ensureKittyCacheDirectory(options) {
	const path = resolveKittyCacheDirectory(options);
	try {
		// Kitty resolves this directory once per long-lived process. macOS may
		// purge it while Kitty is still running, so recreate it before uploads.
		mkdirSync(path, { recursive: true, mode: 0o700 });
		return { path };
	} catch (error) {
		return {
			path,
			error: error instanceof Error ? error.message : String(error),
		};
	}
}
