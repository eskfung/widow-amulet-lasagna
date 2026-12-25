import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createHandler, type RecipeRow } from '../supabase/functions/docs-sync/handler.ts';

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const STRANGER_ID = '00000000-0000-4000-8000-000000000002';
const SECRET = 'sync-secret';
const DOC_TYPE = 'application/vnd.google-apps.document';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

interface DriveFile {
  id: string;
  name: string;
  parent: string;
  mimeType: string;
  modifiedTime: string;
  markdown: string;
}

const mockFile = (overrides: Partial<DriveFile> = {}): DriveFile => ({
  id: 'doc-1',
  name: 'Tuna Salad',
  parent: 'root',
  mimeType: DOC_TYPE,
  modifiedTime: '2026-12-01T12:00:00.000Z',
  markdown: '* 2 cans tuna',
  ...overrides,
});

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  // The parts of Supabase the migration relies on.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    insert into auth.users values ('${OWNER_ID}'), ('${STRANGER_ID}');
  `);
  await db.exec(read('../supabase/migrations/20261224000000_create_recipes_and_cooks.sql'));
}, 60_000);

afterAll(() => db.close());

beforeEach(() => db.exec('reset role; truncate public.recipes cascade'));

async function queryAs<T>(role: string, userId: string, sql: string) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}; set local request.jwt.claim.sub = '${userId}'`);
    return (await tx.query<T>(sql)).rows;
  });
}

const handler = createHandler({
  secret: SECRET,
  userId: OWNER_ID,
  syncManifest: async (userId, docs) => {
    const { rows } = await db.query<{ id: string }>(
      'select id from public.sync_doc_manifest($1, $2::jsonb) as id',
      [userId, JSON.stringify(docs)]
    );
    return rows.map(({ id }) => id);
  },
  upsertRecipes: async (rows) => {
    for (const row of rows) await upsert(row);
  },
});

async function upsert(row: RecipeRow) {
  const columns = Object.keys(row);
  await db.query(
    `insert into public.recipes (${columns.join()}) values (${columns.map((_, i) => `$${i + 1}`).join()})
     on conflict (google_doc_id) do update set ${columns.map((c) => `${c} = excluded.${c}`).join()}`,
    Object.values(row)
  );
}

/** Runs the real Apps Script. Its calls are synchronous, so replies are resolved ahead by replaying. */
async function runScript(
  files: DriveFile[],
  { failListing = false, msPerExport = 0 }: { failListing?: boolean; msPerExport?: number } = {}
) {
  const replies: { status: number; text: string }[] = [];

  for (;;) {
    let calls = 0;
    let now = 0;
    let nextPayload: string | undefined;
    const exportedIds: string[] = [];
    const logs: string[] = [];
    const paused = new Error('waiting for a reply');

    const context = {
      Date: { now: () => now },
      console: { log: (line: string) => logs.push(line) },
      LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
      ScriptApp: { getOAuthToken: () => 'token' },
      PropertiesService: {
        getScriptProperties: () => ({
          getProperty: (name: string) =>
            ({ RECIPES_FOLDER_ID: 'root', SYNC_URL: 'https://sync', SYNC_SECRET: SECRET })[name],
        }),
      },
      Drive: {
        Files: {
          list: ({ q, pageToken }: { q: string; pageToken?: string }) => {
            if (failListing) throw new Error('Drive is down');
            const children = files.filter(({ parent }) => q.includes(`'${parent}' in parents`));
            // Two files a page, to exercise paging.
            const start = Number(pageToken ?? 0);
            const nextPageToken = start + 2 < children.length ? String(start + 2) : undefined;
            return { files: children.slice(start, start + 2), nextPageToken };
          },
        },
      },
      UrlFetchApp: {
        fetch: (url: string, options: { payload: string }) => {
          const docId = url.match(/files\/(.+)\/export/)?.[1];
          if (docId) {
            now += msPerExport;
            exportedIds.push(docId);
            const file = files.find(({ id }) => id === docId);
            return { getContentText: () => file?.markdown };
          }
          const reply = replies[calls++];
          if (!reply) {
            nextPayload = options.payload;
            throw paused;
          }
          return { getResponseCode: () => reply.status, getContentText: () => reply.text };
        },
      },
    };

    try {
      runInNewContext(`${read('../scripts/google-docs-sync/Code.gs')}\nsyncRecipes()`, context);
      return { exportedIds, logs };
    } catch (error) {
      if (error !== paused || !nextPayload) throw error;
      const response = await post(nextPayload);
      replies.push({ status: response.status, text: await response.text() });
    }
  }
}

const post = (body: string, secret = SECRET) =>
  handler(
    new Request('https://sync', { method: 'POST', headers: { 'x-sync-secret': secret }, body })
  );

const getRecipes = async () =>
  (
    await db.query<Record<string, unknown>>(
      'select title, body_markdown, folder_name, archived_at is not null as archived from public.recipes order by title'
    )
  ).rows;

describe('Google Docs sync', () => {
  it('syncs Docs from the folder and its subfolders, and names the files it skips', async () => {
    const { logs } = await runScript([
      mockFile(),
      mockFile({ id: 'folder-1', name: 'Pasta Class', mimeType: FOLDER_TYPE }),
      mockFile({ id: 'doc-2', name: 'Gnocchi', parent: 'folder-1' }),
      mockFile({ id: 'pdf-1', name: 'Handout.pdf', mimeType: 'application/pdf' }),
    ]);

    expect(await getRecipes()).toMatchObject([
      { title: 'Gnocchi', folder_name: 'Pasta Class' },
      { title: 'Tuna Salad', folder_name: null, body_markdown: '* 2 cans tuna' },
    ]);
    expect(logs).toContain('Skipped, not Google Docs: Handout.pdf');
  });

  it('only uploads Docs that are new, edited, renamed or moved', async () => {
    await runScript([mockFile()]);
    expect((await runScript([mockFile()])).exportedIds).toEqual([]);

    const edited = mockFile({ modifiedTime: '2026-12-02T12:00:00.000Z', markdown: 'edited' });
    expect((await runScript([edited])).exportedIds).toEqual(['doc-1']);
    expect(await getRecipes()).toMatchObject([{ body_markdown: 'edited' }]);

    const renamed = { ...edited, name: 'Best Tuna Salad' };
    expect((await runScript([renamed])).exportedIds).toEqual(['doc-1']);

    const folder = mockFile({ id: 'folder-1', name: 'Lunch', mimeType: FOLDER_TYPE });
    expect((await runScript([folder, { ...renamed, parent: 'folder-1' }])).exportedIds).toEqual(['doc-1']);
  });

  it('resumes where it stopped when a run is out of time', async () => {
    const files = Array.from({ length: 25 }, (_, i) => mockFile({ id: `doc-${i}`, name: `Doc ${i}` }));

    const first = await runScript(files, { msPerExport: 20_000 });
    expect(first.exportedIds.length).toBeLessThan(25);
    expect(await getRecipes()).toHaveLength(first.exportedIds.length);

    const second = await runScript(files, { msPerExport: 20_000 });
    expect(first.exportedIds.length + second.exportedIds.length).toBe(25);
    expect(await getRecipes()).toHaveLength(25);
  });

  it('archives a removed Doc, keeps its cooks, and restores it if it returns', async () => {
    const other = mockFile({ id: 'doc-2', name: 'Zucchini Bread' });
    await runScript([mockFile(), other]);
    await db.exec(
      `insert into public.cooks (user_id, recipe_id, cooked_on)
       select user_id, id, '2026-12-05' from public.recipes where google_doc_id = 'doc-1'`
    );

    await runScript([other]);
    expect(await getRecipes()).toMatchObject([{ archived: true }, { archived: false }]);
    expect((await db.query('select 1 from public.cooks')).rows).toHaveLength(1);

    await runScript([mockFile(), other]);
    expect(await getRecipes()).toMatchObject([{ archived: false }, { archived: false }]);
  });

  it.each([
    ['is empty', [], {}],
    ['fails to load', [mockFile()], { failListing: true }],
  ])('archives nothing when the folder listing %s', async (_, files, options) => {
    await runScript([mockFile()]);
    await expect(runScript(files, options)).rejects.toThrow();
    expect(await getRecipes()).toMatchObject([{ archived: false }]);
  });
});

describe('access', () => {
  it('rejects a wrong or missing sync secret', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const body = JSON.stringify({ action: 'manifest', docs: [] });
    expect((await post(body, 'wrong')).status).toBe(401);
    expect((await post(body, '')).status).toBe(401);
    expect((await post(body)).status).toBe(400);
    error.mockRestore();
  });

  it('shows recipes only to their owner', async () => {
    await runScript([mockFile()]);
    const sql = 'select title from public.recipes';
    expect(await queryAs('authenticated', OWNER_ID, sql)).toHaveLength(1);
    expect(await queryAs('authenticated', STRANGER_ID, sql)).toHaveLength(0);
    await expect(queryAs('anon', '', sql)).rejects.toThrow('permission denied');
  });

  it('does not let the app change recipe text or run a sync', async () => {
    await runScript([mockFile()]);
    const attempts = [
      `update public.recipes set title = 'x'`,
      `delete from public.recipes`,
      `select public.sync_doc_manifest('${OWNER_ID}', '[{}]')`,
    ];
    for (const sql of attempts) {
      await expect(queryAs('authenticated', OWNER_ID, sql)).rejects.toThrow('permission denied');
    }
  });

  it('keeps separate dated cooks and blocks logging against someone else’s recipe', async () => {
    await runScript([mockFile()]);
    const [{ id }] = await queryAs<{ id: string }>('authenticated', OWNER_ID, 'select id from public.recipes');
    const insert = `insert into public.cooks (recipe_id, cooked_on)
      values ('${id}', '2026-11-01'), ('${id}', '2026-12-05') returning id`;
    expect(await queryAs('authenticated', OWNER_ID, insert)).toHaveLength(2);
    expect(await queryAs('authenticated', STRANGER_ID, 'select id from public.cooks')).toHaveLength(0);
    await expect(queryAs('authenticated', STRANGER_ID, insert)).rejects.toThrow('foreign key');
  });
});
