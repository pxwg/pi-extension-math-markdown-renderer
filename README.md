# Math Markdown Renderer

Pi extension that renders Markdown-embedded math formulas with Typst + MiTeX and Kitty graphics placeholders.

Supported delimiters:

- Inline: `$...$`, `\(...\)`
- Block: `$$...$$`, `\[...\]`

Current implementation:

- async background compile queue: first render keeps source text; when PNGs are ready the extension pokes the TUI so the next render swaps in images
- default all-or-source rendering: if a message has several formulas, the extension waits until pending formulas are ready instead of showing only the first cached image; set `PI_MATH_PARTIAL=1` to allow partial replacement
- message-end and `/math-render warmup` prewarming: formulas in the current message/session branch are queued even if the Markdown renderer did not get a chance to enqueue them
- in-memory LRU cache plus disk cache cleanup
- shields fenced code blocks, indented code blocks, inline code spans, link destinations, angle autolinks/HTML, and HTML comments
- block formulas are centered after Markdown layout, so centering does not get parsed as an indented code block
- uses a guarded `Markdown.prototype.render` adapter because Pi currently exposes `registerMessageRenderer()` only for custom messages, not a public Markdown-render hook for assistant/user messages

Commands:

- `/math-render` — show status
- `/math-render on` / `/math-render off` — toggle rendering
- `/math-render warmup` — compile a sample formula, prewarm formulas from recent current-branch messages, and wait briefly for the queue
- `/math-render clear` — clear the in-memory render cache
- `/math-render cleanup` — prune old disk cache entries

Environment knobs:

- `PI_MATH_RENDER=0` disables by default
- `PI_MATH_TYPST=/path/to/typst`
- `PI_MATH_MITEX_PACKAGE=@preview/mitex:0.2.7`
- `PI_MATH_TEXT_COLOR=#e5e5e7`
- `PI_MATH_COMPILE_TIMEOUT_MS=5000`
- `PI_MATH_CONCURRENCY=2`
- `PI_MATH_PARTIAL=1` allows partial formula replacement while other formulas in the same message are still compiling
- `PI_MATH_WARMUP_TIMEOUT_MS=20000`
- `PI_MATH_WARMUP_ENTRIES=30`
- `PI_MATH_WARMUP_FORMULAS=120`
- `PI_MATH_MEMORY_ENTRIES=256`
- `PI_MATH_DISK_ENTRIES=512`
- `PI_MATH_MAX_WIDTH_CELLS=120`
- `PI_MATH_STATUS=0` hides the visible footer status; hidden redraw pokes are still sent
