# The progress file format, version 1

A plain text file that says how far some work has come toward one or more end states. People and agents write it. Any program can read it and show it in its own way, so the file holds facts only and says nothing about looks.

## Example

```
<!-- facts -->

## Outcome a: Friends cook from my recipes
> I want them to stop asking me for photos of the page

- [x] a1 Ten written recipes | after start | done 2026-03-02 | proof https://example.com/recipes
- [-] a2 A printed book (suggested) | after a1 | dropped 2026-03-05 | proof Sam said "nobody wants another book"
- [>] a3 Get a friend cooking from it | after a1
- [ ] a4 Get three friends using it (suggested) | after a3 b1

## Outcome b: The garden feeds us

- [x] b1 Planted beds | after start | done 2026-03-04 | proof https://example.com/beds
- [ ] b2 Eat a salad from the garden | after b1

## Parked
- A cooking video (suggested)

<!-- end of facts -->

<!-- conversations -->
- a3 | 2026-03-06 | Grok | Recipe testing | Picked the recipe for the first friend
- a3 b2 | 2026-03-05 | Claude | Cooking from the garden | Matched recipes to what is growing | https://example.com/chat
<!-- end of conversations -->
```

## Where the facts are

- The facts are the lines between `<!-- facts -->` and `<!-- end of facts -->`. Each marker is on its own line and appears once.
- Anything outside these markers, and the conversation and archive markers described below, is not part of the format. Readers skip it, and writers leave it as it is.
- The file is UTF-8. Blank lines between the markers mean nothing.
- Between the markers, only the lines described below are allowed, in this order: the outcomes, then `Parked`.

## Lines

**`## Outcome <outcome id>: <name>`** starts an outcome, which is an end state. Older files say `## Why` and mean the same, so readers accept both. Every heading in a file uses the same word, so a new one follows the others. There is at least one. The id is lowercase letters, such as `a`, and no two outcomes share one. The stops that follow belong to it, and it has at least one that isn't dropped.

**`> <words>`** is optional and comes right after an outcome's line, once per outcome, at most 90 characters. It says why that end state matters, in the exact words of the person whose end state it is.

**A stop** is one line. It names one thing needed on the way to the end state:

`- [<state>] <stop id> <name> | after <ids> | <more fields>`

| State | Meaning | Must have | Can't have |
| --- | --- | --- | --- |
| `[x]` | reached | `done`, `proof` | `dropped` |
| `[>]` | being worked on now | | `done`, `dropped`, `proof` |
| `[ ]` | ahead | | `done`, `dropped`, `proof` |
| `[-]` | tried and dropped | `dropped`, `proof` | `done` |

The stop id is lowercase letters and then digits, such as `a3`: use its outcome's id and the next free number. It is unique in the file, and it never changes and is never used again, even when the stop is renamed.

Fields come after the name, in any order, each at most once. ` | ` with a space on each side separates them, so a name or a field can't contain it.

- **`after <ids>`** is required. It lists the stops that come right before this one, with spaces between the ids. All of them are needed. `after start`, on its own, means nothing comes before it. An id can belong to another outcome, when one piece of work helps both.
- **`done <date>`** or **`dropped <date>`** is the day it happened, as YYYY-MM-DD. If nobody knows the day, use the day it was recorded.
- **`proof <evidence>`** shows that it's true, or why it was dropped. It shows the stop itself, not a step toward it: an order shows something was bought, not that it works. A person's words count when they say it's done, not when they ask for it. A step that has its own proof can be its own stop, before the bigger one. It is either an `https://` link, or a person's exact words, written as their name, `said`, and the words in double quotes: `Sam said "nobody wants another book"`.

**`## Parked`** is optional and comes last. Under it, `- <name>` is a side idea nobody is working on. It has no id or fields.

## Conversations

Optional. The lines between `<!-- conversations -->` and `<!-- end of conversations -->`, outside the facts, say where each stop was talked about, so a person can find the conversation again. It may be with any agent, in any app.

`- <stop ids> | <date> | <app> | <name> | <what it did> | <link>`

- The parts come in this order, with ` | ` between them, so no part can contain it.
- **Stop ids**: one or more, with spaces between them. Each is a stop in the facts or the archive, in any state.
- **Date**: the last day it was worked on there, as YYYY-MM-DD.
- **App**: the app or model, at most 24 characters.
- **Name**: what the conversation is called in that app, at most 60 characters, or `unnamed` if it isn't known.
- **What it did**: at most 100 characters.
- **Link**: an `https://` link, or a supported app deep link (`grokbot://`, `cursor://`, `slack://`, `linear://`, `notion://`, `obsidian://`), that opens it. Leave this part out, with its ` | `, if there is none.

The newest goes at the top. A conversation has one line, and a second only if it did something different for other stops. When a line is updated, it keeps the ids it already had. It isn't progress by itself: what was made, decided or set aside belongs in the stops too. Readers sort by date, newest first, and keep the file's order within a day. A conversation line that breaks a rule is left out, and the rest of the file still counts.

## Archive

Optional. The lines between `<!-- archived -->` and `<!-- end of archived -->`, outside the facts and after the conversations, hold outcomes that were set aside. They aren't on the map, but nothing in them is lost. A reader that doesn't know about the archive skips it and still shows the right map.

```
<!-- archived -->
Deleted: d

## Outcome b: The garden feeds us

- [x] b1 Planted beds | after start | done 2026-03-04 | proof https://example.com/beds
- [ ] b2 Eat a salad from the garden | after b1
- a4 | after b1

<!-- end of archived -->
```

- An archived outcome is written just as it was in the facts. Its stops can come after any stop in the facts or the archive.
- **`- <stop id> | after <ids>`** at the end of an archived outcome is a link that was cut: `a4` came after `b1` until `b` was archived.
- **`Deleted: <outcome ids>`** comes first, if any outcome was ever deleted. Those ids are never used again.
- An outcome is in the facts or in the archive, never in both.
- A mistake in the archive doesn't stop the map from being shown.

Only the person whose file it is decides to archive, bring back or delete an outcome. `node map/edit.mjs archive b`, `restore b` and `delete b` make these edits. Any other program makes them the same way, always as one change to the newest version of the file. If someone else saves first, it starts again from their version. If the result breaks a rule, it saves nothing.

**Archive b.** The last outcome in the facts can't be archived or deleted.

1. Take the outcome out of the facts: its heading, its reason and its stops.
2. In every stop left in the facts, take `b`'s stops out of `after`. If nothing is left there, write `start`.
3. Put the outcome at the end of the archive, followed by one line for each stop changed in step 2, with the ids it lost. If there is no archive yet, add its two markers after the conversations.

Conversation lines stay as they are.

**Bring back b.**

1. Take the outcome out of the archive, and put its heading, reason and stops back in the facts: before the first outcome with a later id, or else before `## Parked`.
2. If one of its stops comes after a stop that is still in the archive, cut that link as in steps 2 and 3 above, and keep it with the archived outcome it leads from.
3. For each link kept with `b`, add the ids back to that stop's `after`, in place of `start`, wherever the stop is now. Skip a link if its stop is gone or if the facts would then break a rule.

**Delete b.** It works from the facts or the archive.

1. Take out the outcome and everything in it, with the links kept with it.
2. Take its stops out of every `after` in the facts and the archive, writing `start` where nothing is left. Take out every kept link that leads to one of its stops.
3. Take its stops out of the conversation lines. Remove a line that has no ids left.
4. Add its id to `Deleted:`.

Older versions of the file still hold a deleted outcome.

## Names

- A stop or a parked idea has a name of at most 32 characters, and an outcome at most 80.
- `(suggested)` at the end means the person hasn't accepted the name yet. It isn't part of the name or its length.
- A stop's name starts with what is to be done, so an open one can't be taken for finished: `Clear out the garage`, not `Cleared-out garage` or `Garage is cleared out`. It keeps in what good looks like: `Make garage air easy to breathe`, not `Fix garage air`. The state alone says whether it's reached, so the name stays the same afterwards. A name that breaks this rule doesn't stop the file from being read. An outcome's name is the end state itself, so it can be a full sentence.
- An outcome is one simple thing its person can picture done, not something broad or ongoing: `Complete a live build stream about making a game`, not `Stream every week`. Before adding one, ask what they see when it's finished. Its name covers the whole path, not only the next step. An outcome that breaks this rule doesn't stop the file from being read.
- Names are plain words: no links, formatting, percentages, or `.`, `!`, `:` or `;` at the end.

## What has to hold together

- Every id after `after` in the facts is another stop in the facts, and following them never goes round in a circle.
- Everything before a `[x]` or `[>]` stop is `[x]`.
- Only a dropped stop can come after a dropped stop.
- An outcome has at most one `[>]`. All outcomes are equal, and their order in the file means nothing.

## Reading it

- When no undropped stop in the same outcome comes after a stop, it leads straight to its outcome's end state.
- An end state is reached when all its stops are `[x]` or `[-]`.
- If the file breaks a rule, don't guess. Keep showing the last version that didn't, and say so.

## Changing it

- Start from the latest version, change only the lines you mean to, and leave every other line as it is.
- Record only what can be proven. If nothing in the facts changed, don't touch them.
- When you tick the `[>]` stop, mark the next one you're on, if there is one.
- To record that a stop is no longer true, set it back to `[ ]` and remove its date and proof.
