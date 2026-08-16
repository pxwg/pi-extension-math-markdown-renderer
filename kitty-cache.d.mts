export interface KittyCacheEnvironment {
	[key: string]: string | undefined;
}

export interface KittyCacheOptions {
	env?: KittyCacheEnvironment;
	platform?: NodeJS.Platform;
	home?: string;
	cwd?: string;
}

export interface KittyCacheResult {
	path: string;
	error?: string;
}

export function resolveKittyCacheDirectory(options?: KittyCacheOptions): string;
export function ensureKittyCacheDirectory(options?: KittyCacheOptions): KittyCacheResult;
