import MathJax from "mathjax";
import { Resvg } from "@resvg/resvg-js";
import { existsSync } from "node:fs";
import { delimiter } from "node:path";
import { parentPort } from "node:worker_threads";

if (!parentPort) throw new Error("mathjax-worker must run inside a worker thread");

const MATHJAX_SVG_CSS = [
	"svg a{fill:blue;stroke:blue}",
	'[data-mml-node="merror"]>g{fill:red;stroke:red}',
	'[data-mml-node="merror"]>rect[data-background]{fill:yellow;stroke:none}',
	"[data-frame],[data-line]{stroke-width:70px;fill:none}",
	".mjx-dashed{stroke-dasharray:140}",
	".mjx-dotted{stroke-linecap:round;stroke-dasharray:0,140}",
	"use[data-c]{stroke-width:3px}",
].join("");

const PLATFORM_FONT_CANDIDATES = {
	darwin: [
		"/System/Library/Fonts/Hiragino Sans GB.ttc",
		"/System/Library/Fonts/STHeiti Light.ttc",
		"/System/Library/Fonts/Supplemental/Songti.ttc",
	],
	linux: [
		"/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
		"/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
		"/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
		"/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
	],
	win32: [
		"C:\\Windows\\Fonts\\msyh.ttc",
		"C:\\Windows\\Fonts\\simhei.ttf",
		"C:\\Windows\\Fonts\\arialuni.ttf",
	],
};

function fallbackFontFiles() {
	const configured = (process.env.PI_MATH_FONT_FILES ?? "")
		.split(delimiter)
		.map((path) => path.trim())
		.filter((path) => path && existsSync(path));
	if (configured.length > 0) return configured;
	const candidates = PLATFORM_FONT_CANDIDATES[process.platform] ?? [];
	const match = candidates.find((path) => existsSync(path));
	return match ? [match] : [];
}

const unicodeFontFiles = fallbackFontFiles();

const mathJaxReady = MathJax.init({
	loader: {
		load: ["input/tex", "output/svg"],
	},
	tex: {
		// Undefined commands should fall back to the source formula instead of
		// silently becoming red text. Explicit \\require is disabled because chat
		// content is untrusted; MathJax's curated autoload map remains available.
		packages: { "[-]": ["noundefined", "require"] },
		maxBuffer: 64 * 1024,
		maxMacros: 1000,
		formatError: (_jax, error) => {
			throw error;
		},
	},
	svg: {
		// Each formula must be a self-contained SVG before it is handed to resvg.
		fontCache: "local",
		// Pi places one raster artifact per math span. MathJax 4 otherwise emits
		// several sibling SVG nodes around inline break opportunities.
		linebreaks: { inline: false },
		displayOverflow: "overflow",
	},
});

function errorMessage(error) {
	if (error instanceof Error) return error.message;
	if (error && typeof error === "object" && typeof error.message === "string") return error.message;
	return String(error);
}

function positiveNumber(value, fallback) {
	const number = Number(value);
	return Number.isFinite(number) && number > 0 ? number : fallback;
}

function standaloneSvg(svg, options) {
	const emPx = positiveNumber(options.emPx, 14);
	const paddingPx = positiveNumber(options.paddingPx, 1);
	const viewBoxMatch = svg.match(/\bviewBox="([^"]+)"/);
	if (!viewBoxMatch) throw new Error("MathJax SVG has no viewBox");

	const viewBox = viewBoxMatch[1].trim().split(/[\s,]+/).map(Number);
	if (viewBox.length !== 4 || viewBox.some((value) => !Number.isFinite(value))) {
		throw new Error(`MathJax SVG has an invalid viewBox: ${viewBoxMatch[1]}`);
	}

	let [x, y, width, height] = viewBox;
	if (width <= 0 || height <= 0) throw new Error("MathJax SVG has empty dimensions");

	// MathJax's SVG coordinate system uses 1000 units per em. Expand the
	// viewBox by a real-pixel margin so antialiasing cannot clip edge glyphs.
	const paddingUnits = (paddingPx * 1000) / emPx;
	x -= paddingUnits;
	y -= paddingUnits;
	width += paddingUnits * 2;
	height += paddingUnits * 2;

	const naturalWidthPx = (width * emPx) / 1000;
	const naturalHeightPx = (height * emPx) / 1000;
	const maxWidthPx = positiveNumber(options.maxWidthPx, naturalWidthPx);
	const maxHeightPx = positiveNumber(options.maxHeightPx, naturalHeightPx);
	const scale = Math.min(1, maxWidthPx / naturalWidthPx, maxHeightPx / naturalHeightPx);
	const scaledWidthPx = naturalWidthPx * scale;
	const scaledHeightPx = naturalHeightPx * scale;

	// Kitty fits every image into an integer-cell placement. A tight raster whose
	// width barely crosses a cell boundary would therefore be enlarged, sometimes
	// dramatically. Render onto a transparent cell-aligned canvas instead: Kitty
	// maps the canvas 1:1 to its placement while the glyphs keep their requested em.
	const cellWidthPx = positiveNumber(options.cellWidthPx, 9);
	const cellHeightPx = positiveNumber(options.cellHeightPx, 18);
	const canvasWidthPx = Math.max(1, Math.ceil(Math.min(
		maxWidthPx,
		Math.ceil(scaledWidthPx / cellWidthPx) * cellWidthPx,
	)));
	const canvasHeightPx = Math.max(1, Math.ceil(Math.min(
		maxHeightPx,
		Math.ceil(scaledHeightPx / cellHeightPx) * cellHeightPx,
	)));

	const unitsPerPixel = 1000 / (emPx * scale);
	const canvasWidthUnits = canvasWidthPx * unitsPerPixel;
	const canvasHeightUnits = canvasHeightPx * unitsPerPixel;
	x -= (canvasWidthUnits - width) / 2;
	y -= (canvasHeightUnits - height) / 2;
	width = canvasWidthUnits;
	height = canvasHeightUnits;

	let output = svg.replace(/currentColor/g, options.color);
	output = output.replace(/\bviewBox="[^"]+"/, `viewBox="${x} ${y} ${width} ${height}"`);
	output = output.replace(/\bwidth="[^"]+"/, `width="${canvasWidthPx}px"`);
	output = output.replace(/\bheight="[^"]+"/, `height="${canvasHeightPx}px"`);
	output = output.replace(/(<svg\b[^>]*>)/, `$1<style>${MATHJAX_SVG_CSS}</style>`);
	return output;
}

function clearUserDefinitions() {
	try {
		MathJax.texReset?.();
		const document = MathJax.startup?.document;
		const tex = document?.inputJax?.find?.((jax) => jax?.name === "TeX") ?? document?.inputJax?.[0];
		const handlers = tex?.parseOptions?.handlers;
		for (const kind of ["macro", "delimiter", "environment"]) {
			const handler = handlers?.get?.(kind);
			for (const entry of handler?._configuration?.items ?? []) {
				const map = entry?.item?.map;
				if (/^new-(?:Command|Delimiter|Environment)$/.test(entry?.item?.name ?? "") && map?.clear) {
					map.clear();
				}
			}
		}
	} catch {
		// Resetting equation numbers and user definitions is best effort; the
		// public rendering path remains usable if MathJax changes these internals.
	}
}

async function renderFormula(request) {
	if (typeof request.content !== "string" || request.content.length === 0) {
		throw new Error("formula content is empty");
	}
	if (request.content.length > 64 * 1024) {
		throw new Error("formula exceeds the 64 KiB MathJax input limit");
	}
	if (!/^#[0-9a-f]{6}$/i.test(request.color ?? "")) {
		throw new Error(`invalid formula color: ${request.color}`);
	}

	const started = performance.now();
	await mathJaxReady;
	clearUserDefinitions();
	try {
		const emPx = positiveNumber(request.emPx, 14);
		const container = await MathJax.tex2svgPromise(request.content, {
			display: request.kind === "block",
			em: emPx,
			ex: emPx / 2,
			containerWidth: positiveNumber(request.containerWidthPx, 1280),
		});
		const adaptor = MathJax.startup.adaptor;
		const svgNodes = adaptor.childNodes(container).filter((node) => adaptor.kind(node) === "svg");
		if (svgNodes.length !== 1) {
			throw new Error(`MathJax produced ${svgNodes.length} SVG fragments for one formula`);
		}

		const svg = standaloneSvg(adaptor.serializeXML(svgNodes[0]), request);
		const needsUnicodeFont = svg.includes("<text");
		const renderer = new Resvg(svg, {
			font: {
				// MathJax outlines its own glyphs. Loading every system font costs
				// seconds on macOS, so only load one known Unicode fallback when an
				// SVG actually contains text nodes such as Chinese in \\text{...}.
				loadSystemFonts: false,
				...(needsUnicodeFont && unicodeFontFiles.length > 0 ? { fontFiles: unicodeFontFiles } : {}),
				...(process.env.PI_MATH_FONT_FAMILY ? { defaultFontFamily: process.env.PI_MATH_FONT_FAMILY } : {}),
			},
		});
		const rendered = renderer.render();
		const encoded = rendered.asPng();
		const png = new Uint8Array(encoded.byteLength);
		png.set(encoded);
		return {
			png,
			widthPx: rendered.width,
			heightPx: rendered.height,
			renderMs: performance.now() - started,
		};
	} finally {
		// A formula-local \\newcommand must not leak into another independently
		// cached formula.
		clearUserDefinitions();
	}
}

let renderChain = Promise.resolve();

parentPort.on("message", (message) => {
	if (!message || message.type !== "render") return;
	renderChain = renderChain.then(async () => {
		try {
			const result = await renderFormula(message);
			parentPort.postMessage(
				{ type: "result", id: message.id, ...result },
				[result.png.buffer],
			);
		} catch (error) {
			parentPort.postMessage({
				type: "error",
				id: message.id,
				error: errorMessage(error),
			});
		}
	});
});
