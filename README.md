# pi-extension-math-markdown-renderer

Beautiful Markdown math rendering for Pi Agent: write ordinary `$...$` and `$$...$$`, and see crisp MathJax formulas directly inside Pi's terminal UI.

![Pi Agent rendering mathematical formulas with pi-extension-math-markdown-renderer](./assets/pi-extension-math-markdown-renderer-demo.png)

## Why you might want it

Pi is already great for technical work. This extension makes math-heavy conversations feel native instead of noisy:

- **Readable math in the chat flow** — no more scanning raw LaTeX through long derivations.
- **TeX-native glyphs** — MathJax typesets the LaTeX-compatible source directly, resvg rasterizes it, and Kitty or Ghostty displays the transparent PNG.
- **Good TUI manners** — a persistent worker thread keeps MathJax and rasterization off Pi's main TUI thread.
- **Stable multi-line display** — block formulas, matrices, cases, limits, and fractions are placed with Kitty unicode placeholders and cursor-safe placement.
- **Markdown-aware shielding** — code blocks, inline code, links, autolinks, HTML, and comments are left untouched.

## Name and Pi package convention

Pi does not require a special directory name for auto-discovered extensions: any `~/.pi/agent/extensions/*/index.ts` works. For shareable packages, Pi's examples use package names like `pi-extension-gondolin` and `pi-extension-sandbox`, so this extension identifies itself as:

```text
pi-extension-math-markdown-renderer
```

The `package.json` includes a `pi` manifest and the `pi-package` keyword for future packaging/gallery use.

## Features

Supported delimiters:

- Inline: `$...$`, `\(...\)`
- Block: `$$...$$`, `\[...\]`

Rendering pipeline:

1. Detect math spans in Markdown.
2. Typeset TeX to a self-contained SVG with MathJax 4.
3. Rasterize the SVG to a transparent PNG with resvg.
4. Cache results in memory and on disk.
5. Upload PNG data directly and place it using Kitty graphics unicode placeholders (supported by Kitty and Ghostty).
6. Trigger a Pi TUI redraw when background rendering completes.

Current implementation details:

- lazy, persistent MathJax + resvg worker with timeout recovery
- AMS, MathJax autoload extensions, and `mhchem` chemistry notation
- formula-local macro isolation and raw-source fallback for invalid TeX
- transparent, terminal-cell-aligned canvases keep inline glyphs at their requested font size instead of stretching them to fill rounded-up image cells
- independently scaled display math for a more readable block size
- transparent edge padding to avoid clipped antialiasing
- all-or-source rendering by default, so one cached formula does not render alone while siblings are still rendering
- optional partial rendering with `PI_MATH_PARTIAL=1`
- in-memory LRU cache retains upload bytes, so disk pruning cannot invalidate an active render
- completed Markdown render results are reused until text, width, theme, or terminal metrics change
- atomic disk-cache writes and cross-process-safe temporary-file cleanup
- automatic recreation of Kitty's cache directory if the OS purges it while Kitty remains open
- message-end and `/math-render warmup` prewarming
- centered block formulas after Markdown layout
- guarded `Markdown.prototype.render` adapter because Pi currently exposes `registerMessageRenderer()` only for custom messages, not a public assistant/user Markdown renderer hook

## Requirements

- Pi Agent running in the TUI (not inside tmux unless graphics forwarding is configured).
- Kitty or Ghostty. Other Kitty-graphics-compatible terminals such as WezTerm may also work.
- Ghostty support uses direct, chunked graphics transmission rather than temporary-file transfer, so it works with Ghostty's safer file-loading policy.
- A platform supported by the prebuilt `@resvg/resvg-js` native package (macOS, Linux, Windows, and Android on common architectures).
- Avoid tmux unless your terminal/tmux setup forwards image graphics; Pi's TUI is conservative under tmux.

## Install

Install from GitHub as a Pi package:

```bash
pi install git:github.com/pxwg/pi-extension-math-markdown-renderer
```

Or try it for one run without adding it to settings:

```bash
pi -e git:github.com/pxwg/pi-extension-math-markdown-renderer
```

For local development, place the checkout in a global auto-discovered extension directory:

```bash
mkdir -p ~/.pi/agent/extensions
cp -R ./math-markdown-renderer ~/.pi/agent/extensions/
```

Then in Pi:

```text
/reload
/math-render warmup
```

For this local checkout, the extension already lives at:

```text
~/.pi/agent/extensions/math-markdown-renderer
```

## Commands

```text
/math-render          show status
/math-render on       enable rendering for this runtime
/math-render off      disable rendering for this runtime
/math-render warmup   render a sample and prewarm recent session formulas
/math-render clear    clear the in-memory render cache
/math-render cleanup  prune old disk cache entries
```

## Environment knobs

```text
PI_MATH_RENDER=0                 disable by default
PI_MATH_TEXT_COLOR=#e5e5e7
PI_MATH_RENDER_TIMEOUT_MS=5000
PI_MATH_EM_SCALE=0.8             inline formula em relative to terminal cell height
PI_MATH_EM_PX=16                 optional fixed inline em; overrides EM_SCALE
PI_MATH_BLOCK_SCALE=1.25         display-math em relative to the inline em
PI_MATH_PADDING_PX=1             transparent edge padding
PI_MATH_MAX_FORMULA_LENGTH=65536
PI_MATH_PARTIAL=1                allow partial replacement while siblings render
PI_MATH_WARMUP_TIMEOUT_MS=20000
PI_MATH_WARMUP_ENTRIES=30
PI_MATH_WARMUP_FORMULAS=120
PI_MATH_MEMORY_ENTRIES=256
PI_MATH_DISK_ENTRIES=512
PI_MATH_MAX_WIDTH_CELLS=120
PI_MATH_MAX_INLINE_ROWS=3
PI_MATH_MAX_BLOCK_ROWS=24
PI_MATH_FONT_FILES=/path/a:/path/b  Unicode fallback fonts (`;` on Windows)
PI_MATH_FONT_FAMILY=Font Name       optional resvg default family
PI_MATH_STATUS=0                 hide visible footer status; hidden redraw pokes remain
KITTY_CACHE_DIRECTORY=/path         optional Kitty cache override; recreated before image uploads
```

## Known trade-offs

- Very tall inline formulas can still be constrained by terminal cell height.
- MathJax supports TeX math, not arbitrary full-LaTeX documents or packages; unsupported input remains visible as source.
- Standard math glyphs are SVG paths. Unicode text uses a configured or platform-known fallback font; set `PI_MATH_FONT_FILES` when automatic discovery is insufficient.
- The renderer uses a guarded monkey patch until Pi exposes a first-class Markdown render hook for assistant/user messages.

## License

MIT © pxwg
