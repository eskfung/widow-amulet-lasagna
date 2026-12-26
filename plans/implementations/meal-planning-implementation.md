# Meal planning: implementation plan

**Status:** for review. No code until this and the [product decisions](../meal-planning.md) are agreed.

## Approach

- Build on `feat/recipe-sync`: it has sign-in, Supabase, the synced recipes and the test setup.
- Keep the existing `cooks` table for the planned-then-cooked record, and add `meals` for each time it's eaten. No screen uses `cooks` yet, so changing it is cheap.
- This replaces milestone 2 ("cook tracking") of `plans/recipe-tracker.md`.
- `servings_made` and `reheats` stay in the database, unused for now.

**Alternatives set aside**
- *Separate plan and cook records:* duplicates titles and links, and needs two sets of forms.
- *Copying a batch onto each day:* copies drift apart, and one batch counts several times in the history.

## Steps

### 0. Branch

`feat/recipe-plan` already includes `feat/recipe-sync`. Run `npm install` to pick up its dependencies.

### 1. Database

New file `supabase/migrations/<timestamp>_plan_cooks_and_meals.sql`. Do not edit the existing migration; it may already be applied.

**`cooks` (altered)**
- `recipe_id` and `cooked_on` become nullable.
- Add:
  - `title text not null`, non-blank, backfilled from the recipe
  - `planned_for date`
  - `source_url text`, http(s) only
  - `ingredients text[] not null default '{}'`
  - `photo_path text`
  - `day date generated always as (coalesce(cooked_on, planned_for)) stored not null`
- `day` puts something planned Tuesday but cooked Wednesday on Wednesday, keeps both dates, and rejects rows with neither.
- Index `(user_id, day)`. Add `unique (id, user_id)` for the link from `meals`.

**`meals` (new)**
- `id`, `user_id`, `cook_id`, `eat_on date`, `slot` (`lunch` or `dinner`), unique on `(cook_id, eat_on, slot)`.
- Foreign key `(cook_id, user_id)` to `cooks`, deleted with its cook. Index `(user_id, eat_on)`.
- Same grants and owner-only row-level security as `cooks`.
- Existing cooks each get one dinner on their cooked day.
- `eat_on` before the cook's day is allowed, since the app flags it rather than blocking a move.

**`save_cook` function**
- Saves a cook and replaces its meals in one transaction, so a dropped connection can't leave half a batch. It runs with the caller's permissions, so row-level security still applies.

**Photos**
- Private `meal-photos` storage bucket. Select, insert and delete policies limited to the user's own `<user_id>/` folder.

### 2. Pure logic, test first (`src/utils/`)

- `week.ts`: `toLocalDateString`, `addDays`, `getWeekDays`, `formatWeekRange`. Use local calendar dates, never `toISOString()`, which gives the wrong day in the evening.
- `agenda.ts`: `buildAgenda(days, cooks, meals)` returns each day's lunch, dinner and cook-only rows, marking leftovers. This is the core of the feature.
- `cooks.ts`:
  - `getCookSubtitle`: cooked state, recipe, site name, or "Idea"
  - `getCookedOn`: planned day, or today if that day is in the future
  - `getUndoCookedChanges`: an unplanned cook gets its cooked day as `planned_for`, so `day` is never empty
  - `moveMeals(meals, fromDay, toDay)`: moves same-day meals, keeps the rest, removes duplicates. Used for edits, late cooks and undo.
  - `getMealsBeforeCook`: the meals to flag
- `ingredients.ts`: `normalizeIngredient` (trim, lowercase), duplicate removal, and suggestions from past tags.
- `suggest-recipes.ts`: runs the existing `searchRecipes` once per tag and ranks by number of tags matched, title matches first.

### 3. Data (`src/types/cook.ts`, `src/hooks/`, `src/lib/`)

- `use-cooks.ts`: `useWeek(weekStart)`, `useCook(id)`, `useIngredientTags()`, and save/delete mutations that invalidate `['cooks']`. Follow `use-recipes.ts`.
- `useWeek` loads cooks by `day` and meals by `eat_on`, each meal with its cook, so Saturday's batch still appears in the following week.
- `src/lib/meal-photos.ts`: upload to `<user_id>/<cook_id>/<random>.jpg`, save the path, then remove the old photo. A new path each time avoids stale cached images and needs no update policy. Show photos through signed URLs.
- A failed photo upload must not lose the cooked state or notes; show the error with a retry.

### 4. Screens

| File | Change |
|---|---|
| `src/app/_layout.tsx` | Register the new routes inside the signed-in guard |
| `src/app/index.tsx` | Becomes the week agenda |
| `src/app/recipes/index.tsx` | Existing recipe list, moved as is |
| `src/app/recipes/[id].tsx` | Add **Plan this** |
| `src/app/cooks/new.tsx`, `cooks/[id]/index.tsx`, `cooks/[id]/edit.tsx` | Add, view/log, edit |
| `src/components/` | `cook-form`, `agenda-day`, `day-picker`, `meal-picker` (the Eat on grid), `ingredient-input` |

- Reuse `Button`, `TextField`, `ThemedText`, `ThemedView`, `Spacing`, `MaxContentWidth`, `getSourceName` and `isWebUrl`.
- `day-picker` is our own row of 7 day buttons with week arrows: Expo's drop-in date picker has no documented web support.
- Add `expo-image-picker` with `npx @expo/agent-cli install`, plus its config plugin with `microphonePermission: false`. Offer camera and library on phones, library only on web.
- Check SDK 58 docs before writing picker or upload code. Still to confirm: the upload body on native (likely `ArrayBuffer`; web can use `asset.file`) and the signed URL call.

### 5. Docs

With the code, update `plans/recipe-tracker.md` (point milestone 2 to the product decisions; data and app structure sections) and the README intro.

## Verification

**Unit tests**
- Week boundaries across month, year and daylight saving; evening dates.
- Agenda: ordinary dinner; batch not eaten on its cook day; batch also eaten that night; leftovers crossing into the next week; two dishes in one slot; cook with no meals.
- Moving a cook: its same-day meal follows, later meals stay, earlier ones are flagged, duplicates collapse.
- Late cooks, undo for planned and unplanned cooks, tag duplicates, suggestion ranking.

**Database tests** (`tests/cooks.test.ts`, using the PGlite setup in `tests/docs-sync.test.ts`; extract the shared setup and stub the `storage` schema)
- An existing cook survives the migration with a title and one dinner.
- A cook without a recipe saves; one without any date is rejected.
- `day` is correct for planned, late and unplanned cooks.
- `save_cook` replaces meals and leaves nothing behind when it fails; deleting a cook deletes its meals.
- Another user and signed-out requests see nothing, photos included, and can't attach meals to someone else's cook.

**Checks:** `npm test`, `npx @expo/agent-cli typecheck`, `lint`, `smoke --ios`.

**By hand:** the acceptance walkthrough in the [product decisions](../meal-planning.md#acceptance-walkthrough).

## Before this can ship

- The migration has to be applied with `npx supabase db push`. Until then, the by-hand checks can't run against the real project.
- `feat/recipe-sync` should merge first, or this PR should target it.
