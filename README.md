# Progress Format

![A sample progress map](map/progress.png)

**Outcomes, not hours. A file, not an app. One plain-text file every AI agent shares.**

`PROGRESS.md` is an open, plain-text file format for tracking real work toward concrete outcomes. Humans and AI agents (Claude Code, Cursor, Antigravity, Codex, Grok, etc.) read and update the same file with proof-verified stops, dropped paths, and conversation links.

## Quick start (free)

1. Click **Use this template** to create your own private `progress` repo (or copy `PROGRESS.md` and `FOR-AGENTS.md` into any local or iCloud Drive folder).
2. Give your AI agents this instruction:

   > While you work, keep my progress map up to date. Read `FOR-AGENTS.md` in my repo `<owner>/<repo>` and follow it to update `PROGRESS.md` on `main`.

3. Validate anytime:

   ```bash
   node map/check.mjs PROGRESS.md
   ```

4. Archive, restore, or delete outcomes safely:

   ```bash
   node map/edit.mjs archive b
   node map/edit.mjs restore b
   node map/edit.mjs delete b
   ```

5. Every commit to `main` automatically redraws `map/progress.png` via GitHub Actions (`.github/workflows/map.yml`), or you can draw it locally:

   ```bash
   node map/draw.mjs PROGRESS.md map/progress
   ```

## Files

- [`FORMAT.md`](FORMAT.md) — The complete v1 specification.
- [`FOR-AGENTS.md`](FOR-AGENTS.md) — Copy-paste instructions for AI agents.
- [`PROGRESS.md`](PROGRESS.md) — A working example map you can replace with your own outcomes.
- `map/` — Reference parser (`facts.mjs`), validator (`check.mjs`), safe editor (`edit.mjs`), layout engine (`layout.mjs`), and headless PNG renderer (`draw.mjs`).

## Native Mac & iPhone app

Want a native Metal-rendered Mac and iPhone app that watches your `PROGRESS.md` live (local, iCloud Drive, or GitHub) with a Done feed and one-tap proof/conversation links? Stay tuned at the launch page (link coming at launch).

## License

MIT — see [`LICENSE`](LICENSE).
