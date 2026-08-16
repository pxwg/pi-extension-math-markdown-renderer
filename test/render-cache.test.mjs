import assert from "node:assert/strict";
import { test } from "node:test";
import { StableRenderCache } from "../render-cache.mjs";

function fixture() {
	const markdownLines = ["rendered markdown"];
	const instance = {
		cachedText: "transformed",
		cachedWidth: 80,
		cachedLines: markdownLines,
	};
	const lines = ["kitty upload + rendered markdown"];
	return {
		instance,
		entry: {
			originalText: "$x$",
			transformedText: "transformed",
			width: 80,
			environmentKey: "dark:9x18",
			markdownLines,
			lines,
		},
		lines,
	};
}

test("stable render results are reused by identity", () => {
	const cache = new StableRenderCache();
	const { instance, entry, lines } = fixture();
	cache.set(instance, entry);
	assert.equal(cache.get(instance, "$x$", 80, "dark:9x18"), lines);
});

test("text, width, environment, and Markdown invalidation reject stale results", () => {
	for (const invalidate of [
		(instance) => { instance.cachedText = undefined; },
		(instance) => { instance.cachedWidth = undefined; },
		(instance) => { instance.cachedLines = undefined; },
	]) {
		const cache = new StableRenderCache();
		const { instance, entry } = fixture();
		cache.set(instance, entry);
		invalidate(instance);
		assert.equal(cache.get(instance, "$x$", 80, "dark:9x18"), undefined);
	}

	const cache = new StableRenderCache();
	const { instance, entry } = fixture();
	cache.set(instance, entry);
	assert.equal(cache.get(instance, "$y$", 80, "dark:9x18"), undefined);
	assert.equal(cache.get(instance, "$x$", 100, "dark:9x18"), undefined);
	assert.equal(cache.get(instance, "$x$", 80, "light:9x18"), undefined);
});

test("clear drops all cached render results", () => {
	const cache = new StableRenderCache();
	const { instance, entry } = fixture();
	cache.set(instance, entry);
	cache.clear();
	assert.equal(cache.get(instance, "$x$", 80, "dark:9x18"), undefined);
});
