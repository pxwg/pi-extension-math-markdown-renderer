export class StableRenderCache {
	#entries = new WeakMap();

	get(instance, originalText, width, environmentKey) {
		const entry = this.#entries.get(instance);
		if (!entry) return undefined;
		if (
			entry.originalText !== originalText
			|| entry.width !== width
			|| entry.environmentKey !== environmentKey
			|| instance.cachedText !== entry.transformedText
			|| instance.cachedWidth !== width
			|| instance.cachedLines !== entry.markdownLines
		) {
			return undefined;
		}
		return entry.lines;
	}

	set(instance, entry) {
		this.#entries.set(instance, entry);
	}

	clear() {
		this.#entries = new WeakMap();
	}
}
