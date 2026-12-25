import { createClient } from '@supabase/supabase-js';

import { createHandler } from './handler.ts';

const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!);
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, secretKeys['default']);

Deno.serve(
  createHandler({
    secret: Deno.env.get('DOCS_SYNC_SECRET') ?? '',
    userId: Deno.env.get('DOCS_SYNC_USER_ID') ?? '',
    syncManifest: async (userId, docs) => {
      const { data, error } = await supabase.rpc('sync_doc_manifest', {
        p_user_id: userId,
        p_docs: docs,
      });
      if (error) throw error;
      return data;
    },
    upsertRecipes: async (rows) => {
      const { error } = await supabase
        .from('recipes')
        .upsert(rows, { onConflict: 'google_doc_id' });
      if (error) throw error;
    },
  })
);
