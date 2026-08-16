import { randomBytes } from "node:crypto";
import {
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const ATOMIC_CACHE_TEMP_MAX_AGE_MS = 10 * 60 * 1000;

export function readPngFile(path) {
	try {
		const png = readFileSync(path);
		if (png.length < 24 || !png.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return undefined;
		const widthPx = png.readUInt32BE(16);
		const heightPx = png.readUInt32BE(20);
		if (widthPx < 1 || heightPx < 1) return undefined;
		return { png, widthPx, heightPx };
	} catch {
		return undefined;
	}
}

export function writePngFileAtomic(path, png) {
	mkdirSync(dirname(path), { recursive: true });
	const tempPath = `${path}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`;
	try {
		writeFileSync(tempPath, png, { flag: "wx" });
		renameSync(tempPath, path);
	} finally {
		try {
			rmSync(tempPath, { force: true });
		} catch {
			// Best effort after a failed write or rename.
		}
	}
}

export function isAtomicCacheTemp(path) {
	return path.endsWith(".tmp");
}

export function isAbandonedAtomicCacheTemp(
	path,
	now = Date.now(),
	maxAgeMs = ATOMIC_CACHE_TEMP_MAX_AGE_MS,
) {
	if (!isAtomicCacheTemp(path)) return false;
	try {
		return now - statSync(path).mtimeMs >= maxAgeMs;
	} catch {
		return false;
	}
}
