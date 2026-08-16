import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
	ensureKittyCacheDirectory,
	resolveKittyCacheDirectory,
} from "../kitty-cache.mjs";

test("Kitty cache paths match platform defaults and explicit configuration", () => {
	assert.equal(
		resolveKittyCacheDirectory({ env: {}, platform: "darwin", home: "/Users/test" }),
		"/Users/test/Library/Caches/kitty",
	);
	assert.equal(
		resolveKittyCacheDirectory({
			env: { XDG_CACHE_HOME: "~/.local/cache" },
			platform: "linux",
			home: "/home/test",
		}),
		"/home/test/.local/cache/kitty",
	);
	assert.equal(
		resolveKittyCacheDirectory({
			env: { KITTY_CACHE_DIRECTORY: "relative-cache" },
			platform: "linux",
			home: "/home/test",
			cwd: "/work",
		}),
		"/work/relative-cache",
	);
});

test("missing Kitty cache directories are recreated", () => {
	const root = mkdtempSync(join(tmpdir(), "kitty-cache-test-"));
	const path = join(root, "purged", "kitty");
	try {
		const result = ensureKittyCacheDirectory({
			env: { KITTY_CACHE_DIRECTORY: path },
			platform: "darwin",
			home: root,
		});
		assert.deepEqual(result, { path });
		assert.equal(statSync(path).isDirectory(), true);
		assert.doesNotThrow(() => ensureKittyCacheDirectory({
			env: { KITTY_CACHE_DIRECTORY: path },
			platform: "darwin",
			home: root,
		}));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
