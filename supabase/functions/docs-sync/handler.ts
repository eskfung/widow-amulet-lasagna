import { createHash, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

import { parseDoc } from './parse-doc.ts';

const DocSchema = z.object({
  googleDocId: z.string().min(1),
  title: z.string(),
  folderName: z.string().nullable(),
  modifiedAt: z.iso.datetime(),
});

const RequestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('manifest'), docs: z.array(DocSchema).min(1) }),
  z.object({
    action: z.literal('upload'),
    docs: z.array(DocSchema.extend({ markdown: z.string() })).min(1),
  }),
]);

export type ManifestDoc = z.infer<typeof DocSchema>;

export interface RecipeRow {
  user_id: string;
  google_doc_id: string;
  title: string;
  folder_name: string | null;
  body_markdown: string;
  source_url: string | null;
  doc_modified_at: string;
  synced_at: string;
  archived_at: null;
}

export interface HandlerOptions {
  secret: string;
  userId: string;
  syncManifest: (userId: string, docs: ManifestDoc[]) => Promise<string[]>;
  upsertRecipes: (rows: RecipeRow[]) => Promise<void>;
}

const hash = (value: string) => createHash('sha256').update(value).digest();

export function createHandler({ secret, userId, syncManifest, upsertRecipes }: HandlerOptions) {
  if (!secret || !userId) throw new Error('Set DOCS_SYNC_SECRET and DOCS_SYNC_USER_ID.');

  return async (request: Request): Promise<Response> => {
    const providedSecret = request.headers.get('x-sync-secret') ?? '';
    if (!timingSafeEqual(hash(providedSecret), hash(secret))) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = RequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: z.prettifyError(body.error) }, { status: 400 });
    }

    try {
      if (body.data.action === 'manifest') {
        return Response.json({ docIdsToUpload: await syncManifest(userId, body.data.docs) });
      }

      const syncedAt = new Date().toISOString();
      const rows = body.data.docs.map((doc): RecipeRow => {
        const { bodyMarkdown, sourceUrl } = parseDoc(doc.markdown);
        return {
          user_id: userId,
          google_doc_id: doc.googleDocId,
          title: doc.title,
          folder_name: doc.folderName,
          body_markdown: bodyMarkdown,
          source_url: sourceUrl,
          doc_modified_at: doc.modifiedAt,
          synced_at: syncedAt,
          archived_at: null,
        };
      });
      await upsertRecipes(rows);
      return Response.json({ uploaded: rows.length });
    } catch (error) {
      console.error(error);
      return Response.json({ error: 'Sync failed. See the function logs.' }, { status: 500 });
    }
  };
}
