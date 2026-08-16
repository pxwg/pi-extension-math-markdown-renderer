import type { ExtensionAPI, ExtensionContext, Theme } from "@earendil-works/pi-coding-agent";
import { getCapabilities, getCellDimensions, Markdown } from "@earendil-works/pi-tui";
import { createHash } from "node:crypto";
import {
	readdirSync,
	rmSync,
	statSync,
	utimesSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import {
	isAbandonedAtomicCacheTemp,
	isAtomicCacheTemp,
	readPngFile,
	writePngFileAtomic,
} from "./cache-io.mjs";
import { ensureKittyCacheDirectory } from "./kitty-cache.mjs";
import { StableRenderCache } from "./render-cache.mjs";

const PATCH_KEY = Symbol.for("pi-extension:math-markdown-renderer");
const CACHE_FORMAT_VERSION = "mathjax-4-resvg-2-v2-cell-grid";
const PLACEHOLDER = "\u{10EEEE}";
const DIACRITICS = [
	"\u{305}",
	"\u{30D}",
	"\u{30E}",
	"\u{310}",
	"\u{312}",
	"\u{33D}",
	"\u{33E}",
	"\u{33F}",
	"\u{346}",
	"\u{34A}",
	"\u{34B}",
	"\u{34C}",
	"\u{350}",
	"\u{351}",
	"\u{352}",
	"\u{357}",
	"\u{35B}",
	"\u{363}",
	"\u{364}",
	"\u{365}",
	"\u{366}",
	"\u{367}",
	"\u{368}",
	"\u{369}",
	"\u{36A}",
	"\u{36B}",
	"\u{36C}",
	"\u{36D}",
	"\u{36E}",
	"\u{36F}",
	"\u{483}",
	"\u{484}",
	"\u{485}",
	"\u{486}",
	"\u{487}",
	"\u{592}",
	"\u{593}",
	"\u{594}",
	"\u{595}",
	"\u{597}",
	"\u{598}",
	"\u{599}",
	"\u{59C}",
	"\u{59D}",
	"\u{59E}",
	"\u{59F}",
	"\u{5A0}",
	"\u{5A1}",
	"\u{5A8}",
	"\u{5A9}",
	"\u{5AB}",
	"\u{5AC}",
	"\u{5AF}",
	"\u{5C4}",
	"\u{610}",
	"\u{611}",
	"\u{612}",
	"\u{613}",
	"\u{614}",
	"\u{615}",
	"\u{616}",
	"\u{617}",
	"\u{657}",
	"\u{658}",
	"\u{659}",
	"\u{65A}",
	"\u{65B}",
	"\u{65D}",
	"\u{65E}",
	"\u{6D6}",
	"\u{6D7}",
	"\u{6D8}",
	"\u{6D9}",
	"\u{6DA}",
	"\u{6DB}",
	"\u{6DC}",
	"\u{6DF}",
	"\u{6E0}",
	"\u{6E1}",
	"\u{6E2}",
	"\u{6E4}",
	"\u{6E7}",
	"\u{6E8}",
	"\u{6EB}",
	"\u{6EC}",
	"\u{730}",
	"\u{732}",
	"\u{733}",
	"\u{735}",
	"\u{736}",
	"\u{73A}",
	"\u{73D}",
	"\u{73F}",
	"\u{740}",
	"\u{741}",
	"\u{743}",
	"\u{745}",
	"\u{747}",
	"\u{749}",
	"\u{74A}",
	"\u{7EB}",
	"\u{7EC}",
	"\u{7ED}",
	"\u{7EE}",
	"\u{7EF}",
	"\u{7F0}",
	"\u{7F1}",
	"\u{7F3}",
	"\u{816}",
	"\u{817}",
	"\u{818}",
	"\u{819}",
	"\u{81B}",
	"\u{81C}",
	"\u{81D}",
	"\u{81E}",
	"\u{81F}",
	"\u{820}",
	"\u{821}",
	"\u{822}",
	"\u{823}",
	"\u{825}",
	"\u{826}",
	"\u{827}",
	"\u{829}",
	"\u{82A}",
	"\u{82B}",
	"\u{82C}",
	"\u{82D}",
	"\u{951}",
	"\u{953}",
	"\u{954}",
	"\u{F82}",
	"\u{F83}",
	"\u{F86}",
	"\u{F87}",
	"\u{135D}",
	"\u{135E}",
	"\u{135F}",
	"\u{17DD}",
	"\u{193A}",
	"\u{1A17}",
	"\u{1A75}",
	"\u{1A76}",
	"\u{1A77}",
	"\u{1A78}",
	"\u{1A79}",
	"\u{1A7A}",
	"\u{1A7B}",
	"\u{1A7C}",
	"\u{1B6B}",
	"\u{1B6D}",
	"\u{1B6E}",
	"\u{1B6F}",
	"\u{1B70}",
	"\u{1B71}",
	"\u{1B72}",
	"\u{1B73}",
	"\u{1CD0}",
	"\u{1CD1}",
	"\u{1CD2}",
	"\u{1CDA}",
	"\u{1CDB}",
	"\u{1CE0}",
	"\u{1DC0}",
	"\u{1DC1}",
	"\u{1DC3}",
	"\u{1DC4}",
	"\u{1DC5}",
	"\u{1DC6}",
	"\u{1DC7}",
	"\u{1DC8}",
	"\u{1DC9}",
	"\u{1DCB}",
	"\u{1DCC}",
	"\u{1DD1}",
	"\u{1DD2}",
	"\u{1DD3}",
	"\u{1DD4}",
	"\u{1DD5}",
	"\u{1DD6}",
	"\u{1DD7}",
	"\u{1DD8}",
	"\u{1DD9}",
	"\u{1DDA}",
	"\u{1DDB}",
	"\u{1DDC}",
	"\u{1DDD}",
	"\u{1DDE}",
	"\u{1DDF}",
	"\u{1DE0}",
	"\u{1DE1}",
	"\u{1DE2}",
	"\u{1DE3}",
	"\u{1DE4}",
	"\u{1DE5}",
	"\u{1DE6}",
	"\u{1DFE}",
	"\u{20D0}",
	"\u{20D1}",
	"\u{20D4}",
	"\u{20D5}",
	"\u{20D6}",
	"\u{20D7}",
	"\u{20DB}",
	"\u{20DC}",
	"\u{20E1}",
	"\u{20E7}",
	"\u{20E9}",
	"\u{20F0}",
	"\u{2CEF}",
	"\u{2CF0}",
	"\u{2CF1}",
	"\u{2DE0}",
	"\u{2DE1}",
	"\u{2DE2}",
	"\u{2DE3}",
	"\u{2DE4}",
	"\u{2DE5}",
];

type MathKind = "inline" | "block";

type RendererMode = "markdown-prototype-patch" | "disabled";

interface MathSpan {
	start: number;
	end: number;
	raw: string;
	content: string;
	kind: MathKind;
	delimiter: string;
}

interface ShieldRange {
	start: number;
	end: number;
}

interface FormulaArtifact {
	key: string;
	id: number;
	png: Buffer;
	widthPx: number;
	heightPx: number;
	renderMs?: number;
}

interface UploadSpec {
	id: number;
	png: Buffer;
	cols: number;
	rows: number;
	leftPad?: number;
}

interface TransformResult {
	changed: boolean;
	complete: boolean;
	text: string;
	uploads: Map<number, UploadSpec>;
}

interface RenderMetrics {
	emPx: number;
	paddingPx: number;
	cellWidthPx: number;
	cellHeightPx: number;
	containerWidthPx: number;
	maxWidthPx: number;
	maxHeightPx: number;
}

interface RenderJob {
	key: string;
	span: Pick<MathSpan, "raw" | "content" | "kind" | "delimiter">;
	color: string;
	metrics: RenderMetrics;
}

interface MathJaxRenderRequest extends RenderMetrics {
	content: string;
	kind: MathKind;
	color: string;
}

interface MathJaxRenderResult {
	png: Buffer;
	widthPx: number;
	heightPx: number;
	renderMs: number;
}

interface PrewarmResult {
	spans: number;
	ready: number;
	pending: number;
	enqueued: number;
	errors: number;
}

interface SpanRenderPlan {
	span: MathSpan;
	artifact?: FormulaArtifact;
	failed?: boolean;
}

interface RendererConfig {
	cacheDir: string;
	renderTimeoutMs: number;
	fixedEmPx: number;
	emScale: number;
	blockScale: number;
	paddingPx: number;
	maxFormulaLength: number;
	concurrency: number;
	maxMemoryEntries: number;
	maxDiskEntries: number;
	maxWidthCells: number;
	maxInlineRows: number;
	maxBlockRows: number;
	fallbackColor: string;
	showStatus: boolean;
	partialRender: boolean;
	warmupTimeoutMs: number;
	warmupEntries: number;
	warmupFormulas: number;
}

class MathJaxWorkerClient {
	private worker?: Worker;
	private nextId = 1;
	private pending = new Map<number, {
		resolve: (result: MathJaxRenderResult) => void;
		reject: (error: Error) => void;
		timer: NodeJS.Timeout;
	}>();

	status(): "running" | "stopped" {
		return this.worker ? "running" : "stopped";
	}

	async render(request: MathJaxRenderRequest, timeoutMs: number): Promise<MathJaxRenderResult> {
		const worker = this.ensureWorker();
		const id = this.nextId++;
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => {
				this.stop(new Error(`MathJax worker timed out after ${timeoutMs}ms`));
			}, timeoutMs);
			this.pending.set(id, { resolve, reject, timer });
			try {
				worker.postMessage({ type: "render", id, ...request });
			} catch (error) {
				clearTimeout(timer);
				this.pending.delete(id);
				reject(error instanceof Error ? error : new Error(String(error)));
			}
		});
	}

	shutdown(): void {
		this.stop(new Error("MathJax worker shut down"));
	}

	private ensureWorker(): Worker {
		if (this.worker) return this.worker;
		const worker = new Worker(new URL("./mathjax-worker.mjs", import.meta.url), { execArgv: [] });
		this.worker = worker;
		worker.on("message", (message: any) => {
			if (message?.type !== "result" && message?.type !== "error") return;
			const pending = this.pending.get(message.id);
			if (!pending) return;
			clearTimeout(pending.timer);
			this.pending.delete(message.id);
			if (message.type === "error") {
				pending.reject(new Error(message.error || "MathJax worker failed"));
				return;
			}
			pending.resolve({
				png: Buffer.from(message.png),
				widthPx: Number(message.widthPx),
				heightPx: Number(message.heightPx),
				renderMs: Number(message.renderMs),
			});
		});
		worker.on("error", (error) => this.failWorker(worker, error));
		worker.on("exit", (code) => {
			if (this.worker === worker) {
				this.failWorker(worker, new Error(`MathJax worker exited with code ${code}`));
			}
		});
		return worker;
	}

	private failWorker(worker: Worker, error: Error): void {
		if (this.worker !== worker) return;
		this.worker = undefined;
		this.rejectAll(error);
	}

	private stop(error: Error): void {
		const worker = this.worker;
		this.worker = undefined;
		this.rejectAll(error);
		if (worker) void worker.terminate();
	}

	private rejectAll(error: Error): void {
		for (const pending of this.pending.values()) {
			clearTimeout(pending.timer);
			pending.reject(error);
		}
		this.pending.clear();
	}
}

interface SharedState {
	enabled: boolean;
	rendererMode: RendererMode;
	theme?: Theme;
	ctx?: ExtensionContext;
	worker?: MathJaxWorkerClient;
	cache: Map<string, FormulaArtifact>;
	renderCache: StableRenderCache;
	errors: Map<string, { error: string; time: number }>;
	idByKey: Map<string, number>;
	keyById: Map<number, string>;
	queue: RenderJob[];
	pendingKeys: Set<string>;
	running: number;
	pokeTimer?: NodeJS.Timeout;
	clearStatusTimer?: NodeJS.Timeout;
	lastCleanupAt: number;
	lastError?: string;
	lastPrewarm?: PrewarmResult & { time: number; source: string };
	lastKittyCacheCheckAt: number;
	kittyCacheDir?: string;
	kittyCacheError?: string;
	markdownInstances: Set<any>;
	config: RendererConfig;
}

const DEFAULT_CONFIG: RendererConfig = {
	cacheDir: process.env.PI_MATH_CACHE_DIR || join(homedir(), ".pi", "agent", "cache", "math-markdown-renderer"),
	renderTimeoutMs: numberFromEnv("PI_MATH_RENDER_TIMEOUT_MS", 5000),
	fixedEmPx: numberFromEnv("PI_MATH_EM_PX", 0),
	emScale: numberFromEnv("PI_MATH_EM_SCALE", 0.8),
	blockScale: numberFromEnv("PI_MATH_BLOCK_SCALE", 1.25),
	paddingPx: numberFromEnv("PI_MATH_PADDING_PX", 1),
	maxFormulaLength: Math.min(numberFromEnv("PI_MATH_MAX_FORMULA_LENGTH", 64 * 1024), 64 * 1024),
	// One persistent MathJax document is intentionally serialized in its worker.
	concurrency: 1,
	maxMemoryEntries: numberFromEnv("PI_MATH_MEMORY_ENTRIES", 256),
	maxDiskEntries: numberFromEnv("PI_MATH_DISK_ENTRIES", 512),
	maxWidthCells: numberFromEnv("PI_MATH_MAX_WIDTH_CELLS", 120),
	maxInlineRows: numberFromEnv("PI_MATH_MAX_INLINE_ROWS", 3),
	maxBlockRows: numberFromEnv("PI_MATH_MAX_BLOCK_ROWS", 24),
	fallbackColor: process.env.PI_MATH_TEXT_COLOR || "#e5e5e7",
	showStatus: process.env.PI_MATH_STATUS !== "0",
	partialRender: process.env.PI_MATH_PARTIAL === "1",
	warmupTimeoutMs: numberFromEnv("PI_MATH_WARMUP_TIMEOUT_MS", 20_000),
	warmupEntries: numberFromEnv("PI_MATH_WARMUP_ENTRIES", 30),
	warmupFormulas: numberFromEnv("PI_MATH_WARMUP_FORMULAS", 120),
};

const state: SharedState = {
	enabled: process.env.PI_MATH_RENDER !== "0",
	rendererMode: "disabled",
	cache: new Map(),
	renderCache: new StableRenderCache(),
	errors: new Map(),
	idByKey: new Map(),
	keyById: new Map(),
	queue: [],
	pendingKeys: new Set(),
	running: 0,
	lastCleanupAt: 0,
	lastKittyCacheCheckAt: 0,
	markdownInstances: new Set(),
	config: DEFAULT_CONFIG,
};

function numberFromEnv(name: string, fallback: number): number {
	const raw = process.env[name];
	if (!raw) return fallback;
	const n = Number(raw);
	return Number.isFinite(n) && n > 0 ? n : fallback;
}

function isKittyGraphicsCapable(): boolean {
	// pi-tui reports Kitty, Ghostty, WezTerm, and Warp as `images: "kitty"`
	// because they all implement the Kitty graphics protocol.
	return getCapabilities().images === "kitty";
}

function terminalName(): string {
	const termProgram = process.env.TERM_PROGRAM?.toLowerCase() ?? "";
	const term = process.env.TERM?.toLowerCase() ?? "";
	if (termProgram === "ghostty" || term.includes("ghostty") || process.env.GHOSTTY_RESOURCES_DIR) return "ghostty";
	if (process.env.KITTY_WINDOW_ID || termProgram === "kitty") return "kitty";
	if (process.env.WEZTERM_PANE || termProgram === "wezterm") return "wezterm";
	if (termProgram === "warpterminal" || process.env.WARP_SESSION_ID) return "warp";
	return "kitty-compatible";
}

function ensureKittyGraphicsCache(s: SharedState, force = false): void {
	if (terminalName() !== "kitty") return;
	const now = Date.now();
	if (!force && now - s.lastKittyCacheCheckAt < 1000) return;
	s.lastKittyCacheCheckAt = now;
	const result = ensureKittyCacheDirectory();
	s.kittyCacheDir = result.path;
	s.kittyCacheError = result.error;
}

function looksLikeMathMarkdown(text: string): boolean {
	return /(^|[^\\])(\$\$|\$|\\\(|\\\[)/.test(text);
}

function hashText(text: string): string {
	return createHash("sha256").update(text).digest("hex");
}

function normalizeHexColor(hex: string): string {
	const trimmed = hex.trim();
	if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
	return DEFAULT_CONFIG.fallbackColor;
}

function ansi256ToRgb(index: number): [number, number, number] {
	const basic: Array<[number, number, number]> = [
		[0, 0, 0],
		[128, 0, 0],
		[0, 128, 0],
		[128, 128, 0],
		[0, 0, 128],
		[128, 0, 128],
		[0, 128, 128],
		[192, 192, 192],
		[128, 128, 128],
		[255, 0, 0],
		[0, 255, 0],
		[255, 255, 0],
		[0, 0, 255],
		[255, 0, 255],
		[0, 255, 255],
		[255, 255, 255],
	];
	if (index >= 0 && index < 16) return basic[index]!;
	if (index >= 16 && index <= 231) {
		const n = index - 16;
		const r = Math.floor(n / 36);
		const g = Math.floor((n % 36) / 6);
		const b = n % 6;
		const channel = (v: number) => (v === 0 ? 0 : 55 + v * 40);
		return [channel(r), channel(g), channel(b)];
	}
	if (index >= 232 && index <= 255) {
		const gray = 8 + (index - 232) * 10;
		return [gray, gray, gray];
	}
	return [229, 229, 231];
}

function rgbToHex(rgb: [number, number, number]): string {
	return `#${rgb.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

function currentTextColor(s: SharedState): string {
	const activeTheme = s.ctx?.mode === "tui" ? s.ctx.ui.theme : s.theme;
	const theme = activeTheme as (Theme & { getFgAnsi?: (color: string) => string }) | undefined;
	try {
		const ansi = theme?.getFgAnsi?.("text");
		if (ansi) {
			const trueColor = ansi.match(/\x1b\[38;2;(\d+);(\d+);(\d+)m/);
			if (trueColor) {
				return rgbToHex([Number(trueColor[1]), Number(trueColor[2]), Number(trueColor[3])]);
			}
			const indexed = ansi.match(/\x1b\[38;5;(\d+)m/);
			if (indexed) return rgbToHex(ansi256ToRgb(Number(indexed[1])));
		}
	} catch {
		// Fall through to configured color.
	}
	return normalizeHexColor(s.config.fallbackColor);
}

function renderMetrics(s: SharedState, kind: MathKind): RenderMetrics {
	const cell = getCellDimensions();
	const inlineEmPx = s.config.fixedEmPx > 0
		? s.config.fixedEmPx
		: Math.max(8, cell.heightPx * s.config.emScale);
	const emPx = inlineEmPx * (kind === "block" ? s.config.blockScale : 1);
	const maxRows = kind === "inline" ? s.config.maxInlineRows : s.config.maxBlockRows;
	return {
		emPx: Math.round(emPx * 1000) / 1000,
		paddingPx: s.config.paddingPx,
		cellWidthPx: cell.widthPx,
		cellHeightPx: cell.heightPx,
		containerWidthPx: Math.max(1, Math.ceil(s.config.maxWidthCells * cell.widthPx)),
		maxWidthPx: Math.max(1, Math.ceil(s.config.maxWidthCells * cell.widthPx)),
		maxHeightPx: Math.max(1, Math.ceil(maxRows * cell.heightPx)),
	};
}

function renderEnvironmentKey(s: SharedState, paddingX: number): string {
	const inline = renderMetrics(s, "inline");
	const block = renderMetrics(s, "block");
	return [
		currentTextColor(s),
		paddingX,
		inline.emPx,
		block.emPx,
		inline.paddingPx,
		inline.cellWidthPx,
		inline.cellHeightPx,
		inline.containerWidthPx,
		inline.maxWidthPx,
		inline.maxHeightPx,
		block.maxHeightPx,
	].join("\0");
}

function formulaKey(
	span: Pick<MathSpan, "content" | "kind">,
	color: string,
	metrics: RenderMetrics,
): string {
	return hashText([
		CACHE_FORMAT_VERSION,
		span.kind,
		span.content,
		color,
		metrics.emPx,
		metrics.paddingPx,
		metrics.cellWidthPx,
		metrics.cellHeightPx,
		metrics.containerWidthPx,
		metrics.maxWidthPx,
		metrics.maxHeightPx,
	].join("\0"));
}

function cachePaths(key: string, s: SharedState): { dir: string; pngPath: string } {
	const dir = join(s.config.cacheDir, key.slice(0, 2));
	return { dir, pngPath: join(dir, `${key}.png`) };
}

function touchPath(path: string): void {
	try {
		const now = new Date();
		utimesSync(path, now, now);
	} catch {
		// Best effort only.
	}
}

function allocateStableImageId(key: string, s: SharedState): number {
	const cached = s.idByKey.get(key);
	if (cached) return cached;
	let id = parseInt(key.slice(0, 6), 16) || 1;
	for (let i = 0; i < 0xfffffe; i++) {
		const existing = s.keyById.get(id);
		if (!existing || existing === key) {
			s.idByKey.set(key, id);
			s.keyById.set(id, key);
			return id;
		}
		id = (id % 0xfffffe) + 1;
	}
	throw new Error("could not allocate kitty image id");
}

function rememberArtifact(s: SharedState, artifact: FormulaArtifact): FormulaArtifact {
	if (s.cache.has(artifact.key)) s.cache.delete(artifact.key);
	s.cache.set(artifact.key, artifact);
	while (s.cache.size > s.config.maxMemoryEntries) {
		const oldest = s.cache.keys().next().value as string | undefined;
		if (!oldest) break;
		s.cache.delete(oldest);
	}
	return artifact;
}

function getMemoryArtifact(key: string, s: SharedState): FormulaArtifact | undefined {
	const artifact = s.cache.get(key);
	if (!artifact) return undefined;
	s.cache.delete(key);
	s.cache.set(key, artifact);
	return artifact;
}

function getDiskArtifact(key: string, s: SharedState): FormulaArtifact | undefined {
	const { pngPath } = cachePaths(key, s);
	const cached = readPngFile(pngPath);
	if (!cached) return undefined;
	touchPath(pngPath);
	const artifact = { key, id: allocateStableImageId(key, s), ...cached };
	return rememberArtifact(s, artifact);
}

async function renderFormulaAsync(job: RenderJob, s: SharedState): Promise<FormulaArtifact | undefined> {
	const { pngPath } = cachePaths(job.key, s);
	try {
		if (job.span.content.length > s.config.maxFormulaLength) {
			throw new Error(`formula exceeds PI_MATH_MAX_FORMULA_LENGTH (${s.config.maxFormulaLength})`);
		}
		const worker = s.worker ??= new MathJaxWorkerClient();
		const rendered = await worker.render({
			content: job.span.content,
			kind: job.span.kind,
			color: job.color,
			...job.metrics,
		}, s.config.renderTimeoutMs);
		writePngFileAtomic(pngPath, rendered.png);
		const artifact = {
			key: job.key,
			id: allocateStableImageId(job.key, s),
			png: rendered.png,
			widthPx: rendered.widthPx,
			heightPx: rendered.heightPx,
			renderMs: rendered.renderMs,
		};
		s.errors.delete(job.key);
		s.lastError = undefined;
		touchPath(pngPath);
		return rememberArtifact(s, artifact);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		if (!(message === "MathJax worker shut down" && !s.ctx)) {
			s.lastError = message;
			s.errors.set(job.key, { error: message, time: Date.now() });
		}
		try {
			rmSync(pngPath, { force: true });
		} catch {
			// Best effort only.
		}
		return undefined;
	}
}

function walkFiles(dir: string, out: string[]): void {
	let entries;
	try {
		entries = readdirSync(dir, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entry of entries) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) walkFiles(path, out);
		else out.push(path);
	}
}

function cleanupDiskCache(s: SharedState, force = false): void {
	const now = Date.now();
	if (!force && now - s.lastCleanupAt < 30_000) return;
	s.lastCleanupAt = now;
	const files: string[] = [];
	walkFiles(s.config.cacheDir, files);
	for (const file of files) {
		if (file.endsWith(".png")) continue;
		// Another Pi process may be between the write and rename steps of an
		// atomic cache update. Only remove our temporary files after they have
		// been abandoned; unrelated cache debris can still be pruned at once.
		if (isAtomicCacheTemp(file) && !isAbandonedAtomicCacheTemp(file, now)) continue;
		try {
			rmSync(file, { force: true });
		} catch {
			// Best effort.
		}
	}
	const pngs = files
		.filter((path) => path.endsWith(".png"))
		.map((path) => {
			try {
				return { path, mtimeMs: statSync(path).mtimeMs };
			} catch {
				return undefined;
			}
		})
		.filter((entry): entry is { path: string; mtimeMs: number } => Boolean(entry))
		.sort((a, b) => b.mtimeMs - a.mtimeMs);
	for (const stale of pngs.slice(s.config.maxDiskEntries)) {
		try {
			rmSync(stale.path, { force: true });
		} catch {
			// Best effort.
		}
	}
}

function scheduleUiPoke(s: SharedState): void {
	if (s.pokeTimer) return;
	s.pokeTimer = setTimeout(() => {
		s.pokeTimer = undefined;
		pokeUi(s);
	}, 0);
}

function invalidateMathMarkdownInstances(s: SharedState): void {
	for (const instance of s.markdownInstances) {
		try {
			instance?.invalidate?.();
		} catch {
			// Ignore stale/disposed Markdown instances.
		}
	}
}

function pokeUi(s: SharedState): void {
	const ctx = s.ctx;
	if (!ctx?.hasUI) return;
	const pending = s.queue.length + s.running;
	try {
		if (!s.config.showStatus) {
			// Hidden redraw poke: setStatus always requests a TUI render in interactive mode.
			ctx.ui.setStatus("math-render-redraw", undefined);
			return;
		}
		if (s.clearStatusTimer) {
			clearTimeout(s.clearStatusTimer);
			s.clearStatusTimer = undefined;
		}
		if (pending > 0) {
			ctx.ui.setStatus("math-render", ctx.ui.theme.fg("dim", `∑ ${pending}`));
		} else {
			ctx.ui.setStatus("math-render", ctx.ui.theme.fg("dim", "∑ ✓"));
			s.clearStatusTimer = setTimeout(() => {
				if (s.queue.length + s.running === 0) ctx.ui.setStatus("math-render", undefined);
			}, 700);
		}
	} catch {
		// UI may be gone during shutdown/reload.
	}
}

function enqueueRender(
	span: MathSpan,
	key: string,
	color: string,
	metrics: RenderMetrics,
	s: SharedState,
): boolean {
	const recentError = s.errors.get(key);
	if (recentError && Date.now() - recentError.time < 10_000) return false;
	if (s.pendingKeys.has(key) || getMemoryArtifact(key, s) || getDiskArtifact(key, s)) return false;
	s.pendingKeys.add(key);
	s.queue.push({
		key,
		span: { raw: span.raw, content: span.content, kind: span.kind, delimiter: span.delimiter },
		color,
		metrics,
	});
	scheduleUiPoke(s);
	void pumpQueue(s);
	return true;
}

async function pumpQueue(s: SharedState): Promise<void> {
	while (s.running < s.config.concurrency && s.queue.length > 0) {
		const job = s.queue.shift()!;
		s.running++;
		scheduleUiPoke(s);
		void renderFormulaAsync(job, s)
			.finally(() => {
				s.running--;
				s.pendingKeys.delete(job.key);
				invalidateMathMarkdownInstances(s);
				cleanupDiskCache(s);
				scheduleUiPoke(s);
				void pumpQueue(s);
			});
	}
}

function resolveFormulaArtifact(span: MathSpan, s: SharedState): FormulaArtifact | undefined {
	const color = currentTextColor(s);
	const metrics = renderMetrics(s, span.kind);
	const key = formulaKey(span, color, metrics);
	return getMemoryArtifact(key, s) || getDiskArtifact(key, s) || (enqueueRender(span, key, color, metrics, s), undefined);
}

function isEscaped(line: string, idx: number): boolean {
	let slashCount = 0;
	let pos = idx - 1;
	while (pos >= 0 && line[pos] === "\\") {
		slashCount++;
		pos--;
	}
	return slashCount % 2 === 1;
}

function lineOffsets(lines: string[]): number[] {
	const offsets: number[] = [];
	let offset = 0;
	for (const line of lines) {
		offsets.push(offset);
		offset += line.length + 1;
	}
	return offsets;
}

function pushRange(ranges: ShieldRange[], start: number, end: number): void {
	if (end > start) ranges.push({ start, end });
}

function collectInlineShields(line: string, rowOffset: number, shields: ShieldRange[]): void {
	let col = 0;
	while (col < line.length) {
		if (line[col] !== "`") {
			col++;
			continue;
		}
		let tickCount = 1;
		while (line[col + tickCount] === "`") tickCount++;
		const needle = "`".repeat(tickCount);
		const close = line.indexOf(needle, col + tickCount);
		if (close === -1) {
			col += tickCount;
			continue;
		}
		pushRange(shields, rowOffset + col, rowOffset + close + tickCount);
		col = close + tickCount;
	}

	// Shield inline link/image destinations: [text](dest), ![alt](dest).
	col = 0;
	while (col < line.length) {
		const start = line.indexOf("](", col);
		if (start === -1) break;
		let depth = 1;
		let pos = start + 2;
		while (pos < line.length) {
			const ch = line[pos];
			if (ch === "\\") {
				pos += 2;
				continue;
			}
			if (ch === "(") depth++;
			else if (ch === ")") {
				depth--;
				if (depth === 0) break;
			}
			pos++;
		}
		if (depth === 0) {
			pushRange(shields, rowOffset + start + 1, rowOffset + pos + 1);
			col = pos + 1;
		} else {
			col = start + 2;
		}
	}

	// Shield autolinks and inline HTML tags.
	const angleRe = /<[^>\n]*>/g;
	let match: RegExpExecArray | null;
	while ((match = angleRe.exec(line))) {
		pushRange(shields, rowOffset + match.index, rowOffset + match.index + match[0].length);
	}
}

function collectShields(lines: string[], offsets: number[]): ShieldRange[] {
	const shields: ShieldRange[] = [];
	let row = 0;
	while (row < lines.length) {
		const line = lines[row] ?? "";

		if (/^( {4}|\t)/.test(line)) {
			const startRow = row;
			while (row + 1 < lines.length && /^( {4}|\t)/.test(lines[row + 1] ?? "")) row++;
			pushRange(shields, offsets[startRow]!, offsets[row]! + (lines[row] ?? "").length);
			row++;
			continue;
		}

		if (line.includes("<!--")) {
			const startCol = line.indexOf("<!--");
			let endRow = row;
			let endCol = line.indexOf("-->", startCol + 4);
			while (endCol === -1 && endRow + 1 < lines.length) {
				endRow++;
				endCol = (lines[endRow] ?? "").indexOf("-->");
			}
			if (endCol !== -1) {
				pushRange(shields, offsets[row]! + startCol, offsets[endRow]! + endCol + 3);
			}
		}

		const fence = line.match(/^ {0,3}(```+|~~~+)/);
		if (fence) {
			const marker = fence[1]!;
			const char = marker[0]!;
			const len = marker.length;
			const start = offsets[row]!;
			let endRow = row;
			for (let r = row + 1; r < lines.length; r++) {
				const close = (lines[r] ?? "").match(/^ {0,3}(```+|~~~+)/);
				if (close && close[1]![0] === char && close[1]!.length >= len) {
					endRow = r;
					break;
				}
				endRow = r;
			}
			pushRange(shields, start, offsets[endRow]! + (lines[endRow] ?? "").length);
			row = endRow + 1;
			continue;
		}

		collectInlineShields(line, offsets[row]!, shields);
		row++;
	}
	return shields.sort((a, b) => a.start - b.start || a.end - b.end);
}

function isShielded(abs: number, shields: ShieldRange[]): boolean {
	for (const range of shields) {
		if (abs < range.start) return false;
		if (abs >= range.start && abs < range.end) return true;
	}
	return false;
}

function validDollarOpen(line: string, pos: number): boolean {
	const prev = line[pos - 1];
	const next = line[pos + 1];
	if (!next || /\s/.test(next)) return false;
	if (prev === "$" || next === "$") return false;
	if (/\d/.test(next) && (!prev || /\s/.test(prev))) return false;
	return true;
}

function validDollarClose(line: string, pos: number): boolean {
	const prev = line[pos - 1];
	const next = line[pos + 1];
	if (!prev || /\s/.test(prev)) return false;
	if (prev === "$" || next === "$") return false;
	if (next && /[\w]/.test(next)) return false;
	return true;
}

const DELIMS: Array<{ delimiter: string; open: string; close: string; kind: MathKind; multiline: boolean }> = [
	{ delimiter: "dollar_block", open: "$$", close: "$$", kind: "block", multiline: true },
	{ delimiter: "bracket_block", open: "\\[", close: "\\]", kind: "block", multiline: true },
	{ delimiter: "paren_inline", open: "\\(", close: "\\)", kind: "inline", multiline: false },
	{ delimiter: "dollar_inline", open: "$", close: "$", kind: "inline", multiline: false },
];

function findOpen(line: string, rowOffset: number, from: number, shields: ShieldRange[]) {
	let best: { spec: (typeof DELIMS)[number]; pos: number } | undefined;
	for (const spec of DELIMS) {
		let pos = from;
		while (pos < line.length) {
			const found = line.indexOf(spec.open, pos);
			if (found === -1) break;
			const abs = rowOffset + found;
			const valid = !isEscaped(line, found)
				&& !isShielded(abs, shields)
				&& (spec.delimiter !== "dollar_inline" || validDollarOpen(line, found));
			if (valid) {
				if (!best || found < best.pos || (found === best.pos && spec.open.length > best.spec.open.length)) {
					best = { spec, pos: found };
				}
				break;
			}
			pos = found + 1;
		}
	}
	return best;
}

function findClose(
	lines: string[],
	offsets: number[],
	shields: ShieldRange[],
	startRow: number,
	startCol: number,
	spec: (typeof DELIMS)[number],
): { row: number; endCol: number; closeStartCol: number } | undefined {
	let row = startRow;
	let from = startCol + spec.open.length;
	while (row < lines.length) {
		const line = lines[row] ?? "";
		let pos = from;
		while (pos < line.length) {
			const found = line.indexOf(spec.close, pos);
			if (found === -1) break;
			const abs = offsets[row]! + found;
			const valid = !isEscaped(line, found)
				&& !isShielded(abs, shields)
				&& (spec.delimiter !== "dollar_inline" || validDollarClose(line, found));
			if (valid && (spec.kind === "block" || found > from)) {
				return { row, closeStartCol: found, endCol: found + spec.close.length };
			}
			pos = found + 1;
		}
		if (!spec.multiline) return undefined;
		row++;
		from = 0;
	}
	return undefined;
}

function collectMathSpans(text: string): MathSpan[] {
	const lines = text.split("\n");
	const offsets = lineOffsets(lines);
	const shields = collectShields(lines, offsets);
	const spans: MathSpan[] = [];
	let row = 0;
	while (row < lines.length) {
		const line = lines[row] ?? "";
		let col = 0;
		let advancedRows = false;
		while (col < line.length) {
			const open = findOpen(line, offsets[row]!, col, shields);
			if (!open) break;
			const close = findClose(lines, offsets, shields, row, open.pos, open.spec);
			if (!close) {
				col = open.pos + open.spec.open.length;
				continue;
			}
			const start = offsets[row]! + open.pos;
			const end = offsets[close.row]! + close.endCol;
			const raw = text.slice(start, end);
			let content: string;
			if (row === close.row) {
				content = (lines[row] ?? "").slice(open.pos + open.spec.open.length, close.closeStartCol);
			} else {
				const parts: string[] = [];
				parts.push((lines[row] ?? "").slice(open.pos + open.spec.open.length));
				for (let r = row + 1; r < close.row; r++) parts.push(lines[r] ?? "");
				parts.push((lines[close.row] ?? "").slice(0, close.closeStartCol));
				content = parts.join("\n");
			}
			if (open.spec.kind === "block") content = content.replace(/^\n/, "").replace(/\n$/, "");
			if (content.trim().length === 0) {
				col = open.pos + open.spec.open.length;
				continue;
			}
			spans.push({ start, end, raw, content, kind: open.spec.kind, delimiter: open.spec.delimiter });
			if (close.row > row) {
				row = close.row + 1;
				advancedRows = true;
				break;
			}
			col = close.endCol;
		}
		if (!advancedRows) row++;
	}
	return spans.sort((a, b) => a.start - b.start || a.end - b.end);
}

function emptyPrewarmResult(): PrewarmResult {
	return { spans: 0, ready: 0, pending: 0, enqueued: 0, errors: 0 };
}

function addPrewarmResult(target: PrewarmResult, source: PrewarmResult): PrewarmResult {
	target.spans += source.spans;
	target.ready += source.ready;
	target.pending += source.pending;
	target.enqueued += source.enqueued;
	target.errors += source.errors;
	return target;
}

function prewarmMarkdownText(text: string, s: SharedState, maxSpans = Number.POSITIVE_INFINITY): PrewarmResult {
	const result = emptyPrewarmResult();
	if (!s.enabled || typeof text !== "string" || !looksLikeMathMarkdown(text)) return result;
	let spans: MathSpan[];
	try {
		spans = collectMathSpans(text);
	} catch (error) {
		s.lastError = error instanceof Error ? error.message : String(error);
		return result;
	}
	if (spans.length === 0) return result;
	const color = currentTextColor(s);
	for (const span of spans) {
		if (result.spans >= maxSpans) break;
		result.spans++;
		const metrics = renderMetrics(s, span.kind);
		const key = formulaKey(span, color, metrics);
		if (getMemoryArtifact(key, s) || getDiskArtifact(key, s)) {
			result.ready++;
			continue;
		}
		const recentError = s.errors.get(key);
		if (enqueueRender(span, key, color, metrics, s)) {
			result.enqueued++;
			result.pending++;
		} else if (s.pendingKeys.has(key)) {
			result.pending++;
		} else if (recentError && Date.now() - recentError.time < 10_000) {
			result.errors++;
		} else {
			result.pending++;
		}
	}
	return result;
}

function messageTextBlocks(message: any): string[] {
	const content = message?.content;
	if (typeof content === "string") return [content];
	if (!Array.isArray(content)) return [];
	const blocks: string[] = [];
	for (const block of content) {
		if (block?.type === "text" && typeof block.text === "string") blocks.push(block.text);
	}
	return blocks;
}

function entryTextBlocks(entry: any): string[] {
	if (entry?.type === "message") return messageTextBlocks(entry.message);
	if (entry?.type === "custom_message") {
		const content = entry.content;
		if (typeof content === "string") return [content];
		if (Array.isArray(content)) return messageTextBlocks({ content });
	}
	return [];
}

function prewarmMessage(message: any, s: SharedState): PrewarmResult {
	const result = emptyPrewarmResult();
	const role = message?.role;
	if (role && role !== "assistant" && role !== "user") return result;
	for (const text of messageTextBlocks(message)) addPrewarmResult(result, prewarmMarkdownText(text, s));
	return result;
}

function prewarmCurrentBranch(ctx: ExtensionContext, s: SharedState): PrewarmResult {
	const result = emptyPrewarmResult();
	let entries: any[] = [];
	try {
		entries = ctx.sessionManager.getBranch().slice(-s.config.warmupEntries);
	} catch {
		return result;
	}
	for (const entry of entries) {
		const remaining = s.config.warmupFormulas - result.spans;
		if (remaining <= 0) break;
		for (const text of entryTextBlocks(entry)) {
			const innerRemaining = s.config.warmupFormulas - result.spans;
			if (innerRemaining <= 0) break;
			addPrewarmResult(result, prewarmMarkdownText(text, s, innerRemaining));
		}
	}
	return result;
}

async function waitForQueueIdle(s: SharedState, timeoutMs: number): Promise<boolean> {
	const deadline = Date.now() + timeoutMs;
	while (s.queue.length + s.running > 0) {
		if (Date.now() >= deadline) return false;
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	return true;
}

function cellSize(artifact: FormulaArtifact, kind: MathKind, contentWidth: number, s: SharedState) {
	const cell = getCellDimensions();
	const maxCols = Math.max(1, Math.min(contentWidth, s.config.maxWidthCells, DIACRITICS.length - 1));
	const maxRows = Math.max(1, Math.min(kind === "inline" ? s.config.maxInlineRows : s.config.maxBlockRows, DIACRITICS.length - 1));
	const widthScale = (maxCols * cell.widthPx) / Math.max(1, artifact.widthPx);
	const heightScale = (maxRows * cell.heightPx) / Math.max(1, artifact.heightPx);
	const scale = Math.min(widthScale, heightScale, 1);
	const cols = Math.max(1, Math.min(maxCols, Math.ceil((artifact.widthPx * scale) / cell.widthPx)));
	const rows = Math.max(1, Math.min(maxRows, Math.ceil((artifact.heightPx * scale) / cell.heightPx)));
	return { cols, rows };
}

function kittyFg(id: number): string {
	const r = (id >> 16) & 0xff;
	const g = (id >> 8) & 0xff;
	const b = id & 0xff;
	return `\x1b[38;2;${r};${g};${b}m`;
}

function placeholderLine(id: number, cols: number, row: number): string {
	const rowMark = DIACRITICS[row - 1] ?? DIACRITICS[0]!;
	let line = "";
	for (let col = 0; col < cols; col++) {
		line += PLACEHOLDER + rowMark + (DIACRITICS[col] ?? DIACRITICS[0]!);
	}
	return `${kittyFg(id)}${line}\x1b[39m`;
}

function kittyEscape(payload: string): string {
	return `\x1b_G${payload}\x1b\\`;
}

function kittyPlacement(spec: UploadSpec): string {
	// C=1 prevents Kitty's placement command from moving the cursor. Without it,
	// Pi's TUI row accounting drifts while our unicode-placeholder rows are being
	// printed, which can visually tear tall formulas apart.
	return kittyEscape(`q=2,a=p,U=1,C=1,i=${spec.id},c=${spec.cols},r=${spec.rows}`);
}

function kittyUpload(spec: UploadSpec): string {
	// Use direct, chunked transmission instead of t=t (temporary-file transfer).
	// Ghostty deliberately restricts file transfer for security and may reject
	// arbitrary cache paths, while direct transmission is supported by both
	// Kitty and Ghostty. a=t uploads without creating an unwanted placement;
	// kittyPlacement() below creates the unicode-placeholder placement.
	const encoded = spec.png.toString("base64");
	const chunkSize = 4096;
	let output = "";
	for (let offset = 0; offset < encoded.length; offset += chunkSize) {
		const chunk = encoded.slice(offset, offset + chunkSize);
		const more = offset + chunkSize < encoded.length ? 1 : 0;
		const params = offset === 0
			? `q=2,a=t,f=100,t=d,i=${spec.id},m=${more}`
			: `q=2,m=${more}`;
		output += kittyEscape(`${params};${chunk}`);
	}
	return output + kittyPlacement(spec);
}

function mathReplacementFromArtifact(
	span: MathSpan,
	artifact: FormulaArtifact,
	contentWidth: number,
	s: SharedState,
): { text: string; upload?: UploadSpec } {
	const size = cellSize(artifact, span.kind, contentWidth, s);
	const lines: string[] = [];
	const leftPad = span.kind === "block" ? Math.max(0, Math.floor((contentWidth - size.cols) / 2)) : 0;
	const upload = { id: artifact.id, png: artifact.png, cols: size.cols, rows: size.rows, leftPad };
	const marker = span.kind === "block" || size.rows > 1 ? kittyPlacement(upload) : "";
	for (let row = 1; row <= size.rows; row++) lines.push(marker + placeholderLine(artifact.id, size.cols, row));
	if (span.kind === "block" || size.rows > 1) {
		return { text: `\n\n${lines.join("\n")}\n\n`, upload };
	}
	return { text: lines[0]!, upload };
}

function mathReplacement(span: MathSpan, contentWidth: number, s: SharedState): { text: string; upload?: UploadSpec } | undefined {
	const artifact = resolveFormulaArtifact(span, s);
	return artifact ? mathReplacementFromArtifact(span, artifact, contentWidth, s) : undefined;
}

function planSpanRendering(spans: MathSpan[], s: SharedState): { plans: SpanRenderPlan[]; pending: number } {
	const color = currentTextColor(s);
	const plans: SpanRenderPlan[] = [];
	let pending = 0;
	for (const span of spans) {
		const metrics = renderMetrics(s, span.kind);
		const key = formulaKey(span, color, metrics);
		const artifact = getMemoryArtifact(key, s) || getDiskArtifact(key, s);
		if (artifact) {
			plans.push({ span, artifact });
			continue;
		}
		const recentError = s.errors.get(key);
		const enqueued = enqueueRender(span, key, color, metrics, s);
		if (enqueued || s.pendingKeys.has(key)) {
			pending++;
			plans.push({ span });
		} else if (recentError && Date.now() - recentError.time < 10_000) {
			plans.push({ span, failed: true });
		} else {
			pending++;
			plans.push({ span });
		}
	}
	return { plans, pending };
}

function transformMarkdown(text: string, contentWidth: number, s: SharedState): TransformResult {
	const spans = collectMathSpans(text);
	if (spans.length === 0) return { changed: false, complete: true, text, uploads: new Map() };
	const { plans, pending } = planSpanRendering(spans, s);
	const complete = plans.every((plan) => Boolean(plan.artifact));
	if (pending > 0 && !s.config.partialRender) {
		return { changed: false, complete: false, text, uploads: new Map() };
	}
	const uploads = new Map<number, UploadSpec>();
	let out = "";
	let last = 0;
	let changed = false;
	for (const plan of plans) {
		const { span, artifact } = plan;
		out += text.slice(last, span.start);
		if (artifact) {
			const replacement = mathReplacementFromArtifact(span, artifact, contentWidth, s);
			out += replacement.text;
			if (replacement.upload) uploads.set(replacement.upload.id, replacement.upload);
			changed = true;
		} else {
			out += span.raw;
		}
		last = span.end;
	}
	out += text.slice(last);
	return { changed, complete, text: out, uploads };
}

function applyUploads(lines: string[], uploads: Map<number, UploadSpec>): string[] {
	if (uploads.size === 0) return lines;
	const output = lines.slice();
	for (const [id, upload] of uploads) {
		const fg = kittyFg(id);
		const firstSeq = kittyUpload(upload);
		const pad = upload.leftPad && upload.leftPad > 0 ? " ".repeat(upload.leftPad) : "";
		let applied = false;
		for (let i = 0; i < output.length; i++) {
			if (output[i]!.includes(PLACEHOLDER) && output[i]!.includes(fg)) {
				output[i] = (applied ? "" : firstSeq) + pad + output[i];
				applied = true;
			}
		}
		if (!applied && output.length > 0) output[0] = firstSeq + output[0];
	}
	return output;
}

function splitEmbeddedNewlines(lines: string[]): string[] {
	const out: string[] = [];
	for (const line of lines) {
		if (line.includes("\n")) out.push(...line.split("\n"));
		else out.push(line);
	}
	return out;
}

function renderWithMath(instance: any, width: number, originalRender: (this: any, width: number) => string[], s: SharedState): string[] {
	if (!s.enabled || !isKittyGraphicsCapable()) return originalRender.call(instance, width);
	const originalText = instance.text;
	if (typeof originalText !== "string" || !looksLikeMathMarkdown(originalText)) return originalRender.call(instance, width);
	ensureKittyGraphicsCache(s);
	if (s.markdownInstances.size > 512) s.markdownInstances.clear();
	s.markdownInstances.add(instance);
	const paddingX = typeof instance.paddingX === "number" ? instance.paddingX : 0;
	const environmentKey = renderEnvironmentKey(s, paddingX);
	const cached = s.renderCache.get(instance, originalText, width, environmentKey);
	if (cached) return cached;
	const contentWidth = Math.max(1, width - paddingX * 2);
	let transformed: TransformResult;
	try {
		transformed = transformMarkdown(originalText, contentWidth, s);
	} catch (error) {
		s.lastError = error instanceof Error ? error.message : String(error);
		return originalRender.call(instance, width);
	}
	if (!transformed.changed) return originalRender.call(instance, width);

	instance.text = transformed.text;
	let rendered: string[];
	try {
		rendered = splitEmbeddedNewlines(originalRender.call(instance, width).slice());
	} finally {
		instance.text = originalText;
	}
	try {
		const output = applyUploads(rendered, transformed.uploads);
		if (transformed.complete && Array.isArray(instance.cachedLines)) {
			s.renderCache.set(instance, {
				originalText,
				transformedText: transformed.text,
				width,
				environmentKey,
				markdownLines: instance.cachedLines,
				lines: output,
			});
		}
		return output;
	} catch (error) {
		// This adapter patches a core TUI render method, so no extension-side
		// upload failure should be allowed to terminate Pi. Fall back to the raw
		// Markdown source if a future graphics encoder ever throws here.
		s.lastError = error instanceof Error ? error.message : String(error);
		return originalRender.call(instance, width);
	}
}

function installMarkdownPatch(s: SharedState): void {
	const globalObject = globalThis as any;
	const current = globalObject[PATCH_KEY];
	if (current?.installed && current.dynamicAdapter) {
		current.state = s;
		current.renderWithMath = renderWithMath;
		s.rendererMode = "markdown-prototype-patch";
		return;
	}

	// Upgrade the original static adapter in place on the first reload after
	// this version. The dynamic indirection lets future /reload calls replace
	// extension logic instead of leaving the first-loaded closure active.
	const originalRender = current?.originalRender ?? Markdown.prototype.render;
	const record = {
		installed: true,
		dynamicAdapter: true,
		originalRender,
		renderWithMath,
		state: s,
	};
	Markdown.prototype.render = function patchedMarkdownRender(this: any, width: number): string[] {
		const active = (globalThis as any)[PATCH_KEY] ?? record;
		return active.renderWithMath(this, width, active.originalRender, active.state);
	};
	globalObject[PATCH_KEY] = record;
	s.rendererMode = "markdown-prototype-patch";
}

function statusText(s: SharedState): string {
	const caps = getCapabilities();
	if (terminalName() === "kitty") ensureKittyGraphicsCache(s, true);
	const color = currentTextColor(s);
	const inlineMetrics = renderMetrics(s, "inline");
	const blockMetrics = renderMetrics(s, "block");
	return [
		`math-render: ${s.enabled ? "on" : "off"}`,
		`renderer: ${s.rendererMode}`,
		`backend: MathJax 4 + resvg 2 (${s.worker?.status() ?? "stopped"})`,
		`terminal images: ${caps.images ?? "none"}${caps.images === "kitty" ? ` (${terminalName()})` : ""}`,
		terminalName() === "kitty"
			? `kitty cache dir: ${s.kittyCacheDir ?? "unknown"}${s.kittyCacheError ? ` (error: ${s.kittyCacheError})` : " (ready)"}`
			: undefined,
		`formula em (inline/block): ${inlineMetrics.emPx}px/${blockMetrics.emPx}px`,
		`cell/padding: ${inlineMetrics.cellWidthPx}x${inlineMetrics.cellHeightPx}px/${inlineMetrics.paddingPx}px`,
		`render timeout: ${s.config.renderTimeoutMs}ms`,
		`queue/running: ${s.queue.length}/${s.running}`,
		`memory cache: ${s.cache.size}/${s.config.maxMemoryEntries}`,
		`disk cache max: ${s.config.maxDiskEntries}`,
		`partial render: ${s.config.partialRender ? "on" : "off"}`,
		`cache dir: ${s.config.cacheDir}`,
		`text color: ${color}`,
		s.lastPrewarm
			? `last prewarm: ${s.lastPrewarm.spans} spans, ${s.lastPrewarm.ready} ready, ${s.lastPrewarm.enqueued} enqueued, ${s.lastPrewarm.errors} errors (${s.lastPrewarm.source})`
			: undefined,
		s.lastError ? `last error: ${s.lastError}` : undefined,
	].filter(Boolean).join("\n");
}

async function warmup(s: SharedState, ctx?: ExtensionContext): Promise<PrewarmResult & { sampleReady: boolean; queueIdle: boolean }> {
	const result = emptyPrewarmResult() as PrewarmResult & { sampleReady: boolean; queueIdle: boolean };
	result.sampleReady = false;
	result.queueIdle = false;
	const sample: MathSpan = {
		start: 0,
		end: 0,
		raw: "$x^2+y^2$",
		content: "x^2 + y^2 = z^2",
		kind: "inline",
		delimiter: "warmup",
	};
	const color = currentTextColor(s);
	const metrics = renderMetrics(s, sample.kind);
	const key = formulaKey(sample, color, metrics);
	const existing = getMemoryArtifact(key, s) || getDiskArtifact(key, s);
	const artifact = existing || (await renderFormulaAsync({ key, span: sample, color, metrics }, s));
	result.sampleReady = Boolean(artifact);
	if (ctx) addPrewarmResult(result, prewarmCurrentBranch(ctx, s));
	result.queueIdle = await waitForQueueIdle(s, s.config.warmupTimeoutMs);
	s.lastPrewarm = { ...result, time: Date.now(), source: ctx ? "current branch" : "sample" };
	invalidateMathMarkdownInstances(s);
	scheduleUiPoke(s);
	return result;
}

export default function (pi: ExtensionAPI) {
	installMarkdownPatch(state);

	pi.on("session_start", (_event, ctx) => {
		state.enabled = process.env.PI_MATH_RENDER !== "0";
		state.ctx = ctx;
		if (ctx.mode === "tui") state.theme = ctx.ui.theme;
		ensureKittyGraphicsCache(state, true);
	});

	pi.on("session_shutdown", () => {
		state.ctx = undefined;
		for (const job of state.queue) state.pendingKeys.delete(job.key);
		state.queue.length = 0;
		state.worker?.shutdown();
		state.worker = undefined;
		if (state.pokeTimer) clearTimeout(state.pokeTimer);
		if (state.clearStatusTimer) clearTimeout(state.clearStatusTimer);
		state.pokeTimer = undefined;
		state.clearStatusTimer = undefined;
	});

	pi.on("message_end", (event, ctx) => {
		state.ctx = ctx;
		if (ctx.mode === "tui") state.theme = ctx.ui.theme;
		if (!state.enabled || !isKittyGraphicsCapable()) return;
		const result = prewarmMessage((event as any).message, state);
		if (result.spans > 0) state.lastPrewarm = { ...result, time: Date.now(), source: "message_end" };
		if (result.enqueued > 0 || result.pending > 0) scheduleUiPoke(state);
	});

	pi.registerCommand("math-render", {
		description: "Toggle/status for async MathJax+resvg markdown math image rendering",
		handler: async (args, ctx) => {
			state.ctx = ctx;
			if (ctx.mode === "tui") state.theme = ctx.ui.theme;
			const arg = args.trim().toLowerCase();
			if (arg === "on") {
				state.enabled = true;
				ctx.ui.notify("Markdown math rendering enabled", "info");
				return;
			}
			if (arg === "off") {
				state.enabled = false;
				ctx.ui.setStatus("math-render", undefined);
				ctx.ui.notify("Markdown math rendering disabled", "info");
				return;
			}
			if (arg === "clear") {
				state.cache.clear();
				state.renderCache.clear();
				state.errors.clear();
				state.lastError = undefined;
				ctx.ui.notify("Cleared in-memory math render cache", "info");
				return;
			}
			if (arg === "cleanup") {
				cleanupDiskCache(state, true);
				ctx.ui.notify("Cleaned old disk cache entries", "info");
				return;
			}
			if (arg === "warmup") {
				const result = await warmup(state, ctx);
				const pending = state.queue.length + state.running;
				const message = [
					`Warmup sample: ${result.sampleReady ? "ok" : "failed"}`,
					`current branch formulas: ${result.spans} found, ${result.ready} ready, ${result.enqueued} enqueued, ${result.errors} errors`,
					`queue: ${result.queueIdle ? "idle" : `still running (${pending})`}`,
				].join("\n");
				ctx.ui.notify(message, result.sampleReady && result.errors === 0 ? "info" : "warning");
				return;
			}
			ctx.ui.notify(statusText(state), state.lastError ? "warning" : "info");
		},
	});
}
