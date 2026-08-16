import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import {
	ATOMIC_CACHE_TEMP_MAX_AGE_MS,
	isAbandonedAtomicCacheTemp,
	isAtomicCacheTemp,
	readPngFile,
	writePngFileAtomic,
} from "../cache-io.mjs";

const roots = [];

function tempRoot() {
	const root = mkdtempSync(join(tmpdir(), "pi-math-cache-"));
	roots.push(root);
	return root;
}

function fakePng(widthPx = 9, heightPx = 18, marker = 0x2a) {
	const png = Buffer.alloc(32, marker);
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
	png.writeUInt32BE(widthPx, 16);
	png.writeUInt32BE(heightPx, 20);
	return png;
}

afterEach(() => {
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

test("PNG cache reads are bounded and missing files are cache misses", () => {
	const root = tempRoot();
	const path = join(root, "aa", "formula.png");
	assert.equal(readPngFile(path), undefined);

	writeFileSync(join(root, "invalid.png"), Buffer.from("not a png"));
	assert.equal(readPngFile(join(root, "invalid.png")), undefined);

	writePngFileAtomic(path, fakePng(27, 36));
	const artifact = readPngFile(path);
	assert.ok(artifact);
	assert.equal(artifact.widthPx, 27);
	assert.equal(artifact.heightPx, 36);

	// Uploads retain the bytes they planned even if another process prunes the
	// shared disk cache before the TUI emits the Kitty graphics sequence.
	rmSync(path);
	assert.deepEqual(artifact.png, fakePng(27, 36));
});

test("atomic PNG writes replace the target without leaving temporary files", () => {
	const root = tempRoot();
	const path = join(root, "bb", "formula.png");
	const first = fakePng(9, 18, 0x11);
	const second = fakePng(45, 54, 0x22);

	writePngFileAtomic(path, first);
	writePngFileAtomic(path, second);

	const artifact = readPngFile(path);
	assert.ok(artifact);
	assert.deepEqual(artifact.png, second);
	assert.deepEqual(readdirSync(join(root, "bb")), ["formula.png"]);
});

test("fresh atomic cache temporaries are not mistaken for abandoned files", () => {
	const root = tempRoot();
	const path = join(root, "formula.png.123.deadbeef.tmp");
	writeFileSync(path, fakePng());

	assert.equal(isAtomicCacheTemp(path), true);
	assert.equal(isAbandonedAtomicCacheTemp(path), false);

	const old = new Date(Date.now() - ATOMIC_CACHE_TEMP_MAX_AGE_MS - 1000);
	utimesSync(path, old, old);
	assert.equal(isAbandonedAtomicCacheTemp(path), true);
	assert.equal(isAtomicCacheTemp(join(root, "formula.png")), false);
});
