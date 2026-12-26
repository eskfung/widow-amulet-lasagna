# Meal planning: product decisions

**Status:** for review. How it gets built is in [implementations/meal-planning-implementation.md](implementations/meal-planning-implementation.md).

## Context

On a Sunday afternoon, we want to schedule the coming days' cooking. An entry may be a full recipe (a synced Google Doc, a web page or an Instagram video) or an incomplete thought: "I have bok choy that I plan to stir fry".

The inspiration is Mynu: take a photo first, then add tags or notes that link to ingredients or a recipe. Photo-first is awkward for planning, because nothing has been cooked yet.

Cooking and eating also aren't always the same event. A big batch made Sunday night may be Monday's and Tuesday's lunch.

**Outcome:** planning starts from one line of text. The same entry later becomes the log of what was cooked, and that is when a photo is added.

## Terms

- **Cook:** something you make, on one day. It is planned first, then cooked.
- **Meal:** a lunch or dinner where you eat it. One cook can cover several meals.

## Decided

- Every cook has a specific day.
- One cook can span several meals. Each meal is lunch or dinner, dinner by default.
- Leftovers show only where they're planned: no ticking off, no portion counts.
- Marking a cook as cooked turns the same entry into a log entry, with a photo, notes and "would make again".
- Links save the URL and a title you type. Nothing is fetched from the page.
- The main view is a vertical agenda of the week.
- Entries can have ingredient tags, which also suggest synced recipes.

## Proposed, please confirm

- Weeks run Sunday to Saturday.
- Several dishes may share a lunch or dinner.
- A cook may have no meals yet, such as a batch for the freezer.
- When a cook moves, meals on its own day move with it. Later meals stay put, and any now before the cook are flagged for you to fix.
- The week is the home screen. Recipes opens from a header button. No tab bar until there's a third section.
- Past weeks are the history. There is no separate history screen.
- One photo per cook.

## Not in this iteration

- Breakfast
- Recording servings made or how well a dish reheats
- "Cook again" ranking
- Creating a Google Doc from a new entry
- Link previews or recipe import
- Shopping list, reminders, drag and drop, offline use

## What you'll see

```
  <   Dec 27 - Jan 2   >     [Recipes]

SUN 27  Today
  Cook    Turkey chili
          For Mon lunch, Tue lunch
  Lunch   +
  Dinner  +
MON 28
  Lunch   ↳ Turkey chili     from Sun
  Dinner  Stir fry bok choy
          Idea - bok choy
TUE 29
  Lunch   ↳ Turkey chili     from Sun
  Dinner  +
WED 30
  Lunch   +
  Dinner  Crispy gnocchi
          instagram.com
```

**The week**
- **Ordinary dinner:** one row under Dinner. A separate **Cook** row appears only when you don't eat the dish on the day you make it.
- **Leftovers:** `↳` rows open the original cook, so its recipe, photo and rating exist once.
- **Add (+):** opens the form with that day and meal set. Only the title is required.
- **Adding to a past day** logs it as already cooked, so you can backfill.

**The form**
- Title, cook day, **Eat on**, link, ingredient tags, notes.
- **Eat on** is a lunch/dinner grid starting at the cook day. The meal you tapped is preselected, so ordinary dinners need no extra taps. For the chili, clear Sunday dinner and pick Monday and Tuesday lunch.
- As tags are added, up to 5 matching recipes appear. Tapping one links it, and fills the title only if it's blank.

**A cook's own screen**
- Open the link or recipe, see its meals, mark it cooked, edit or delete it.
- **Mark cooked** saves immediately, then offers an optional photo, "would make again" and notes. It can be undone.
- Deleting a cook removes its leftovers too, and the confirmation says so.

**The recipe screen** gains **Plan this**, which opens the form with that recipe linked.

## Acceptance walkthrough

On iOS and web:

1. Plan a bok choy idea for Monday dinner, a synced recipe for Tuesday and an Instagram link for Wednesday.
2. Plan chili for Sunday, eaten Monday and Tuesday lunch. Sunday dinner still looks open.
3. Move the chili to Monday, then to Tuesday. Monday lunch gets flagged.
4. Tag "bok choy" and link a suggested recipe.
5. Mark the chili cooked with a photo, undo it, then mark it again. It is one entry with one photo.
6. Backfill a cook last week. Reload, and everything is still there.
