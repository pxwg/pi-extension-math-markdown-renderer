# pi-extension-math-markdown-renderer

Beautiful Markdown math rendering for Pi Agent: write ordinary `$...$` and `$$...$$`, and see crisp Typst + MiTeX formulas directly inside Pi's terminal UI.

![Pi Agent rendering mathematical formulas with pi-extension-math-markdown-renderer](./assets/pi-extension-math-markdown-renderer-demo.png)

## Why you might want it

Pi is already great for technical work. This extension makes math-heavy conversations feel native instead of noisy:

- **Readable math in the chat flow** — no more scanning raw LaTeX through long derivations.
- **Publication-quality glyphs** — formulas are compiled with Typst and MiTeX, then displayed as Kitty graphics.
- **Good TUI manners** — async rendering avoids blocking Pi while formulas compile in the background.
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
2. Compile formulas to PNG with Typst + `@preview/mitex:0.2.7`.
3. Cache results in memory and on disk.
4. Place images using Kitty graphics unicode placeholders.
5. Trigger a Pi TUI redraw when background rendering completes.

Current implementation details:

- async background compile queue
- all-or-source rendering by default, so one cached formula does not render alone while siblings are still compiling
- optional partial rendering with `PI_MATH_PARTIAL=1`
- in-memory LRU cache plus disk cache cleanup
- message-end and `/math-render warmup` prewarming
- centered block formulas after Markdown layout
- guarded `Markdown.prototype.render` adapter because Pi currently exposes `registerMessageRenderer()` only for custom messages, not a public assistant/user Markdown renderer hook

## Requirements

- Pi Agent running in the TUI.
- A Kitty-graphics-capable terminal: Kitty, Ghostty, or WezTerm usually work.
- `typst` available on `PATH`, or set `PI_MATH_TYPST=/path/to/typst`.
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
/math-render warmup   compile a sample and prewarm recent session formulas
/math-render clear    clear the in-memory render cache
/math-render cleanup  prune old disk cache entries
```

## Environment knobs

```text
PI_MATH_RENDER=0                 disable by default
PI_MATH_TYPST=/path/to/typst
PI_MATH_MITEX_PACKAGE=@preview/mitex:0.2.7
PI_MATH_TEXT_COLOR=#e5e5e7
PI_MATH_COMPILE_TIMEOUT_MS=5000
PI_MATH_CONCURRENCY=2
PI_MATH_PARTIAL=1                allow partial replacement while siblings compile
PI_MATH_WARMUP_TIMEOUT_MS=20000
PI_MATH_WARMUP_ENTRIES=30
PI_MATH_WARMUP_FORMULAS=120
PI_MATH_MEMORY_ENTRIES=256
PI_MATH_DISK_ENTRIES=512
PI_MATH_MAX_WIDTH_CELLS=120
PI_MATH_STATUS=0                 hide visible footer status; hidden redraw pokes remain
```

## Known trade-offs

- Very tall inline formulas can still be constrained by terminal cell height.
- Typst's tight auto-sized PNG boxes can clip extreme ascenders/descenders at the edges; transparent padding may be added later if desired.
- The renderer uses a guarded monkey patch until Pi exposes a first-class Markdown render hook for assistant/user messages.

## License

MIT © pxwg
