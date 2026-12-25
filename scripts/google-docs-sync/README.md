# Google Docs sync

`Code.gs` runs in Google Apps Script under your own account. Every 15 minutes it sends new and changed Docs from the recipes folder, including subfolders, to the `docs-sync` Supabase function. It never edits your Docs.

It runs as you because a service account cannot create Docs in a personal Drive, and an unverified OAuth app loses access every 7 days.

## 1. Supabase

1. Create a project. Under **Authentication**, turn off new sign-ups, then add yourself as a user with an email and password. Copy that user's ID.
2. Create a sync secret and keep it handy: `openssl rand -hex 32`
3. From the repo root:

   ```sh
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push --remote
   npx supabase secrets set DOCS_SYNC_SECRET=<sync-secret> DOCS_SYNC_USER_ID=<user-id>
   npx supabase functions deploy docs-sync
   ```

4. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.

## 2. Apps Script

1. Create a project at [script.google.com](https://script.google.com) and paste in `Code.gs`.
2. Next to **Services**, add **Drive API** (v3).
3. Under **Project Settings > Script Properties**, add:

   | Property | Value |
   |---|---|
   | `RECIPES_FOLDER_ID` | The part of the folder's URL after `/folders/` |
   | `SYNC_URL` | `https://<project-ref>.supabase.co/functions/v1/docs-sync` |
   | `SYNC_SECRET` | The sync secret from above |

4. Run `setUp` and approve access. It does a first sync, then schedules the rest. A large folder may take a few runs.

The log names any files it skipped, such as PDFs. To include a .docx, open it in Google Docs and choose **File > Save as Google Docs**.

If you change `Code.gs`, paste it in again: nothing deploys it automatically.
