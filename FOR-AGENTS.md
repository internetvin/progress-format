# For any agent working with me

While you work on real projects with me, keep my progress map up to date in `PROGRESS.md`. `FORMAT.md` in this repository explains the full specification.

## Rules

- **Only update the map for real work toward an outcome, or when I ask.** For quick questions, lookups, small fixes, or small talk, leave the map alone.
- **Keep doing the work I gave you.** The map only records how far it got. All outcomes are equal, so don't switch to another one because of the map.
- **An outcome is one simple thing I can picture done**, like "Complete a live build stream about making a game", not something broad or ongoing. Put tangents and side ideas under `## Parked`.
- **Update the facts only when something real happened:** we reached a stop, dropped something we tried, or learned what the next stops are.
- **Tick (`[x]`) or drop (`[-]`) a stop only with proof:** an `https://` link, or my exact words (`Name said "..."`). The proof has to show the stop itself, not a step toward it.
- **Keep stop names short and plain** (at most 32 characters; 80 for an outcome) and start each stop with what's still to do (`Clear out the garage`, not `Cleared-out garage`). End agent-suggested names with `(suggested)`.
- **Ids never change and are never reused.**
- **Only I decide to archive, restore, or delete an outcome.** Never archive or delete one on your own.
- **Leave a trail back to this conversation.** Whenever you work on a stop with me, add one line at the top of `<!-- conversations -->`:
  `- b5 | 2026-12-30 | Cursor | Studio setup | Mapped the workbench layout | https://example.com/chat`
  (Leave out the link and its ` | ` if there is no real link; write `unnamed` if the chat name isn't known.)
- **Validate before saving:** run `node map/check.mjs` if available. Never force push.
- **Never put passwords, API keys, or private details** in `PROGRESS.md`.
