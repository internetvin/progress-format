![The map](map/progress.png)

<details>
<summary>The facts the map is drawn from</summary>

<!-- facts -->

## Outcome a: Launch Progress and learn if people pay for craft
> one plain-text file every agent shares, drawn as a map you get in one look

- [x] a1 Design a plain-text file format | after start | done 2026-12-22 | proof https://github.com/internetvin/progress-format
- [-] a2 Build a complex web dashboard | after a1 | dropped 2026-12-23 | proof Vin said "A file, not an app"
- [x] a3 Render the map natively in Metal | after a1 | done 2026-12-24 | proof https://github.com/internetvin/progress-format
- [x] a4 Support local files and GitHub | after a3 | done 2026-12-30 | proof Vin said "Anyone should be able to connect a file in one click"
- [>] a5 Connect your own progress file | after a4
- [ ] a6 Get an agent to update it | after a5
- [ ] a7 Reach your first real outcome | after a6

## Outcome b: Make the studio easy to work in every day
> walk in, sit down, and start making things without friction

- [x] b1 Measure studio air and light | after start | done 2026-12-25 | proof Sam said "CO2 stayed under 750 ppm for the whole hour"
- [x] b2 Clear the workbench and floor | after b1 | done 2026-12-27 | proof Sam said "Everything not used weekly is out of the room"
- [>] b3 Wire audio and camera once | after b2
- [ ] b4 Record a full session smoothly | after b3

## Parked
- Public shareable map links
- Automatic iPhone companion sync

<!-- end of facts -->

<!-- conversations -->
- a4 a5 | 2026-12-30 | Antigravity | Package Progress for launch | Added local file watching, any GitHub repo, and 1-click agent setup
- a3 | 2026-12-24 | Claude | Build the native Metal map | Built the dark left-to-right map and Done feed for Mac and iPhone
- b2 b3 | 2026-12-27 | Cursor | Studio setup | Mapped the workbench layout and cable routing
<!-- end of conversations -->

</details>

<details>
<summary>For agents: how to write here</summary>

The person using this file looks at the picture, not at the words. A stop can be clicked on the map for its date, its proof, and the conversations about it. The picture is redrawn from the facts above each time this file changes on `main`. Write facts, and never edit the pictures.

The format itself is written down in [FORMAT.md](FORMAT.md).

Each outcome is where a path ends. Its stops are what we need to get there. One stop is one line:

```
- [ ] a7 Do the thing we need (suggested) | after a4 a5
- [>] a8 The stop we're on now (suggested) | after a3
- [x] a9 Another stop (suggested) | after a2 | done 2026-12-30 | proof https://example.com/what-shows-it
- [-] a10 A try we dropped (suggested) | after a2 | dropped 2026-12-30 | proof Sam said "not that"
```

1. **Do the work you were given.** This file records progress and doesn't hand out tasks. Put your stops under the outcome your work serves. If none fits, suggest a new one (rule 8). All outcomes are equal.
2. **Tick a stop with `[x]` only when it's true and you can prove it.** Add `done` with the date, and `proof` with a link or `Name said "..."` in the person's exact words. The proof has to show the stop itself, not a step toward it: an order shows something was bought, not that it works. Their words count when they say it's done, not when they ask for it. When the proof only shows a step, make that step its own stop, tick it, and keep the bigger one open after it. If it happened off the computer and nothing shows it, ask and leave the stop open until they answer. When something we tried is dropped, mark it `[-]` with `dropped` and the proof, and leave it in: it shows how we got here. If a stop stops being true, untick it and remove its date and proof. Then move `[>]` to the stop we're on now.
3. **Names belong to the person.** End every name you write with `(suggested)`. Take that off only when they accept the name or say it another way, and then use their words exactly. Never rename something they have named.
4. **A stop's name starts with what's still to do**, so nobody takes it for finished: `Clear out the garage`, not `Cleared-out garage`, `Garage is cleared out`, or `Garage clear-out`. A name for the result, such as `Working CO alarm`, reads as if we already have it, so write `Get a working CO alarm`. Keep in what good looks like: `Make garage air easy to breathe`, not `Fix garage air`. The mark in front, like `[x]`, is the only thing that says how far it is, so a name stays the same when the stop is reached. Add or change open stops as the work teaches us more. Split big ones.
5. **`after` says which stops come right before it**, by id. Several ids mean it needs them all. Two stops after the same one run side by side. Use `after start` when nothing comes before it. A stop can come after a stop in another outcome, when one piece of work helps both.
6. **Ids never change and are never reused.** Give a new stop the outcome's letter and the next free number, like `a7`. Renaming a stop doesn't change its id.
7. **A tangent or a side idea goes under Parked**, whichever outcome it came from. Don't start on it unless asked. It becomes an outcome of its own only when the person decides that.
8. **The line starting with `>` is a short piece of what the person said about why it matters**, word for word. It's optional: an outcome is fine without one, so never ask for it. A new outcome gets the next letter that isn't on the map, in the archive, or under `Deleted:`, and at least one stop: `## Outcome b: Name (suggested)`. It goes above `## Parked`. An outcome is one simple thing they can picture done, such as `Complete a live build stream about making a game`. It isn't something broad or ongoing, such as `Be a trusted voice` or `Stream every week`. Before you add one, ask what they see when it's finished, and build the name from the answer. The name covers the whole path, from its first stop to its last, and not only the next step. If nothing comes to mind, there's no project there yet: put the idea under Parked.
9. **If nothing on the map changed, leave the facts alone** and only keep your conversation line (rule 11). That line isn't progress by itself: if it says something was made, decided, or set aside, the stops have to show it too. No status notes, percentages, deadlines, or time estimates.
10. **Before you save, run `node map/check.mjs`** if you can. It also catches names that sound finished. A change that breaks the format doesn't reach the map. If the map says the last change didn't fit, fix the file.
11. **Say which conversation this is, so the person can find it again.** When you work on a stop, add one line at the top of the list between `<!-- conversations -->` and `<!-- end of conversations -->`:

    `- b5 | 2026-12-30 | Grok | Studio setup | Worked out how to run the test | https://example.com/chat`

    That is the stop ids, today's date, the app, the conversation's name, what it did, and its link. Leave the link out if you don't have a real one, and write `unnamed` if you can't see the name. Never guess either. Keep one line for each conversation, not one for each message: when you come back to it another day, update your own line, keep the stop ids it already has, and move it to the top. Use a second line only if you did something different for other stops. Leave other conversations' lines alone.
12. **Only the person archives, brings back, or deletes an outcome.** Never do it or suggest it on your own. When asked, run `node map/edit.mjs archive b`, `restore b`, or `delete b`, or follow the steps in FORMAT.md. An archived outcome sits at the end of this file, off the map. Leave it as it is, and don't add to it. If the work belongs to an archived outcome, ask whether to bring it back. If an outcome was archived or deleted while you worked, don't put it back when you merge: say what you would have added.

Write names like these, in at most 32 characters (80 for an outcome):

| Yes | No |
| --- | --- |
| Clear out the garage | Cleared-out garage |
| Get a working CO alarm | Working CO alarm |
| Make an app anyone can install | Publish package v0.2.0 |
| Take one project start to finish | Successfully validate the end-to-end workflow |

</details>
