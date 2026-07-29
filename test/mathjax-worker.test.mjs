import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Worker } from "node:worker_threads";

const worker = new Worker(new URL("../mathjax-worker.mjs", import.meta.url), { execArgv: [] });
const pending = new Map();
let nextId = 1;

worker.on("message", (message) => {
	const resolve = pending.get(message.id);
	if (!resolve) return;
	pending.delete(message.id);
	resolve(message);
});

function request(content, kind = "inline", overrides = {}) {
	const id = nextId++;
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			pending.delete(id);
			reject(new Error(`worker test timed out for ${content}`));
		}, 10_000);
		pending.set(id, (message) => {
			clearTimeout(timer);
			resolve(message);
		});
		worker.postMessage({
			type: "render",
			id,
			content,
			kind,
			color: "#e5e5e7",
			emPx: 14.4,
			paddingPx: 1,
			cellWidthPx: 9,
			cellHeightPx: 18,
			containerWidthPx: 1080,
			maxWidthPx: 1080,
			maxHeightPx: kind === "inline" ? 54 : 432,
			...overrides,
		});
	});
}

function assertPng(message) {
	assert.equal(message.type, "result", message.error);
	const png = Buffer.from(message.png);
	assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	assert.ok(message.widthPx > 0);
	assert.ok(message.heightPx > 0);
}

function assertCellAligned(message, cellWidthPx = 9, cellHeightPx = 18) {
	assertPng(message);
	assert.equal(message.widthPx % cellWidthPx, 0, "PNG width should fill whole terminal cells");
	assert.equal(message.heightPx % cellHeightPx, 0, "PNG height should fill whole terminal cells");
}

after(async () => {
	await worker.terminate();
});

test("MathJax and resvg render complete inline, block, and Unicode formulas", async () => {
	const inline = await request(String.raw`x^2+y^2=z^2`);
	assertPng(inline);
	assert.ok(inline.widthPx > 60, "inline output must contain the full expression, not one line-break fragment");

	const matrix = await request(String.raw`\begin{bmatrix}a&b\\c&d\end{bmatrix}`, "block");
	assertPng(matrix);
	assert.ok(matrix.heightPx > 25);

	const unicode = await request(String.raw`\text{速度 }v=\frac{dx}{dt}`);
	assertPng(unicode);

	const chemistry = await request(String.raw`\ce{2H2 + O2 -> 2H2O}`);
	assertPng(chemistry);
});

test("transparent canvases align raster dimensions to terminal cells", async () => {
	for (const content of ["i", String.raw`\pi`, "x+y", String.raw`\frac{a}{b}`]) {
		assertCellAligned(await request(content));
	}

	const normalBlock = await request(String.raw`\sum_{k=1}^{n} k = \frac{n(n+1)}{2}`, "block");
	const enlargedBlock = await request(
		String.raw`\sum_{k=1}^{n} k = \frac{n(n+1)}{2}`,
		"block",
		{ emPx: 18 },
	);
	assertCellAligned(normalBlock);
	assertCellAligned(enlargedBlock);
	assert.ok(enlargedBlock.widthPx >= normalBlock.widthPx);
	assert.ok(enlargedBlock.heightPx >= normalBlock.heightPx);
	assert.ok(
		enlargedBlock.widthPx > normalBlock.widthPx || enlargedBlock.heightPx > normalBlock.heightPx,
		"a larger block em should produce a visibly larger cell canvas",
	);
});

test("invalid TeX reports an error and formula-local macros do not leak", async () => {
	const invalid = await request(String.raw`\notacommand{x}`);
	assert.equal(invalid.type, "error");
	assert.match(invalid.error, /Undefined control sequence/);

	assertPng(await request(String.raw`\newcommand{\foo}{x}\foo`));
	const leaked = await request(String.raw`\foo`);
	assert.equal(leaked.type, "error");
	assert.match(leaked.error, /Undefined control sequence/);
});
