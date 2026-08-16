export interface CachedPng {
	png: Buffer;
	widthPx: number;
	heightPx: number;
}

export const ATOMIC_CACHE_TEMP_MAX_AGE_MS: number;
export function readPngFile(path: string): CachedPng | undefined;
export function writePngFileAtomic(path: string, png: Uint8Array): void;
export function isAtomicCacheTemp(path: string): boolean;
export function isAbandonedAtomicCacheTemp(path: string, now?: number, maxAgeMs?: number): boolean;
