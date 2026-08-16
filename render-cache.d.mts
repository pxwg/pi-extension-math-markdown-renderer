export interface StableRenderCacheEntry {
	originalText: string;
	transformedText: string;
	width: number;
	environmentKey: string;
	markdownLines: string[];
	lines: string[];
}

export interface MarkdownCacheCarrier {
	cachedText?: string;
	cachedWidth?: number;
	cachedLines?: string[];
}

export class StableRenderCache {
	get(
		instance: MarkdownCacheCarrier,
		originalText: string,
		width: number,
		environmentKey: string,
	): string[] | undefined;
	set(instance: MarkdownCacheCarrier, entry: StableRenderCacheEntry): void;
	clear(): void;
}
