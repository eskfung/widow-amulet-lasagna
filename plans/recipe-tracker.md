# Recipe tracker: initial scope

**Status:** milestone 0 passed. Milestone 1 is built and syncing real recipes. Next is milestone 2, cook tracking. Milestone 3 is not started.

## Context

The repo is the untouched Expo SDK 58 template. The app should track what you cook, then use that history to help pick what to cook next.

**Decision: start with tracking.** Your Google Docs folder already holds the recipes. What's missing is the history: when you made something and whether you'd make it again. Basic recipe search comes along because you need to find a recipe to log it.

**What you decided**
- Single user, synced across phone, tablet and web. Online only. Supabase, within its free tier.
- Google Docs are the source of truth for recipes: one folder, one Doc per recipe. Subfolders group some recipes by where they came from, such as a cooking class. PDFs and .docx files are skipped.
- Sync full text; no ingredient parsing yet.
- New recipes added in the app get a Doc created in the background.
- Each cook records: would make again, notes, reheatability, servings produced.

## First version

1. **Recipes:** list, text search over title and body, and a detail page with recipe text, past cooks and an **Edit in Docs** button that opens that recipe's Doc. Recipe text is read-only in the app. Show when it last synced, since edits take up to about 15 minutes to appear.
2. **Log a cook:** pick a recipe and save. Date defaults to today; everything else is optional.
3. **History:** past cooks, newest first, editable and deletable.
4. **Cook again:** recipes whose latest answer was "would make again", longest-ago first.
5. **Quick-add:** title plus optional link or book/page. Can be logged immediately; the Doc follows.

**Later, in suggested order:** history trends (below); tags (mood/cuisine) and time/effort filters; ingredients on hand; photos; discovering new recipes. **Not planned:** offline use, sharing. **Ruled out:** editing recipe text in the app; that always happens in Docs.

### Later: history trends

A creative look back, once there are a few weeks of logs:
- Most-cooked recipes, average time between repeats, and cooking rhythm by week or month.
- New versus repeat recipes, and favorites you've drifted away from.
- Repeat gaps need at least two cooks of a recipe, so show "not enough yet" rather than a misleading number.
- The visual style gets its own design pass, using your real data.

What the first version does to prepare: every cook is its own dated record, never just a counter or "last cooked" date, and past dates can be entered, so you can backfill cooks you remember. No charts or stats tables yet.

### Later: convert PDFs and .docx files

About 49 recipes in the folder are not Google Docs, so the sync skips them: 38 PDFs (mostly Thai dishes) and 11 .docx files (the Myanmar dishes).
- A one-time script could add a Google Doc copy of each beside the original, leaving originals alone. The next sync would pick up the copies.
- Start with the .docx files and about 3 PDFs. Text extracted from PDFs may need cleanup.
- Until then, these recipes can't be found or logged in the app.

## How it works

```
Google Docs folder <-> Apps Script (runs as you, on a timer) <-> Supabase function <-> database <-> app
```

- **Apps Script for Google access.** Service accounts can't own files, so they can't create Docs in a personal Drive. An unverified app using Google sign-in loses Drive access every 7 days. A script you own avoids both. You'll see an "unverified app" warning once.
- **Each run (about every 15 min):** send the full list of Docs, upload the ones the database asks for, then create Docs for pending quick-adds (milestone 3). The script keeps no state, so an interrupted run resumes on the next one.
- **Ownership:** Docs own title and body, so sync only ever copies them from Docs to the app. The app owns cook history and never edits an existing Doc. Its one write to Docs is creating a new one from a quick-add; until that Doc exists, the button reads "Creating Doc…".

### Data (row-level security: only your user can read or write)

- `recipes`: `title`, `body_markdown`, `google_doc_id` (unique, nullable), `doc_modified_at`, `folder_name`, `source_url`, `source_note`, `synced_at`, `archived_at`
- `cooks`: `recipe_id`, `cooked_on` (date), `would_make_again` (nullable), `servings_made`, `reheats` (well / okay / poorly, nullable), `notes`

A recipe with no `google_doc_id` is waiting for its Doc.

### Cases to handle

- **Doc deleted or moved out:** archive the recipe and keep its cooks. Ignore an empty or failed folder listing so a glitch can't archive everything.
- **Script dies after creating a Doc:** store the recipe ID on the Doc and check for it before creating, so retries don't duplicate.
- **You make a Doc for something you already quick-added:** may duplicate. Accepted for the first version.

## Milestones

**0. Prove the Google link (throwaway).** Script exports 3-5 real Docs as Markdown and creates one Doc in a test folder. Check how your formatting survives. If it fails, revisit the sync design before building further.

**1. Recipes in the app**
- `supabase/migrations/`: the tables and security rules. `supabase/functions/docs-sync/`: endpoint protected by a shared secret.
- `scripts/google-docs-sync/`: the Apps Script source and setup steps. The secret lives in Script Properties, never in git.
- `src/lib/supabase.ts`: client and session. Email/password sign-in, with public sign-ups off.
- Recipe list, search and detail screens.

**2. Cook tracking:** log/edit form, history, Cook again. *Useful daily from here.*

**3. Quick-add and Doc creation:** the add form, pending state, and Doc creation in the script. Also a weekly export of cook history to Drive, since the free tier has no automatic backups.

## App structure

- `src/app/_layout.tsx`: becomes a stack with a sign-in guard. Tabs arrive in milestone 2, once there is more than one screen, in `src/app/(tabs)/`: **Cook again**, **Recipes**, **History**.
- Other routes: `sign-in`, `recipes/[id]`, `recipes/new`, `cooks/new`, `cooks/[id]`.
- Native and web define tabs separately. The template's `app-tabs.tsx` and `app-tabs.web.tsx` were removed in milestone 1 and are in git history as a starting point.
- Reuse `ThemedText`, `ThemedView`, `useTheme`, and `Spacing` / `MaxContentWidth` from `src/constants/theme.ts`. Remove the demo screens and components they leave unused.
- Keep ranking and sync decisions as pure functions, with thin data hooks around them.
- Per `AGENTS.md`: check Expo docs before using its APIs, and add packages with `npx @expo/agent-cli install`.

## Needed from you

- A Supabase project, and the Apps Script pasted in and authorized under your Google account.
- Before milestone 2 is useful away from your computer: choose how to install it on your devices (an iPhone build generally needs a paid Apple developer account) and where to host the web version.

## Risks

- **Supabase pauses free projects after about a week of low activity.** Regular syncs should help, but the threshold isn't documented. Restoring is manual and keeps the data.
- **Markdown quality** from irregular Docs varies: ingredients are bullets in some Docs and small headings in others. Opening the Doc is the fallback.

## Verification

- Log the same recipe on several dates, including past ones, and confirm each is kept separately.
- Unit tests: Cook again ordering (never cooked, repeat cooks, changed answer), archive safety, no duplicate Docs on retry.
- Security: signed-out requests return no rows; the sync endpoint rejects a wrong secret.
- End to end: tap Edit in Docs on phone and web, change the Doc, and see it in the app after a sync; log a cook on the phone and see it on web; quick-add a recipe and find exactly one new Doc; trash a test Doc and confirm its history remains.
- Each milestone: `npx @expo/agent-cli typecheck`, `lint`, and `smoke --ios`; check web and tablet layouts by eye.
