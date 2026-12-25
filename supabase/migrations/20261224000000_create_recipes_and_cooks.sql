create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  body_markdown text not null default '',
  google_doc_id text unique,
  doc_modified_at timestamptz,
  -- Subfolder the Doc lives in, such as the cooking class it came from.
  folder_name text,
  source_url text,
  source_note text,
  synced_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.cooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id uuid not null,
  -- No default: the server's date is UTC, which is the wrong day for an evening cook.
  cooked_on date not null,
  would_make_again boolean,
  servings_made numeric check (servings_made > 0),
  reheats text check (reheats in ('well', 'okay', 'poorly')),
  notes text,
  created_at timestamptz not null default now(),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id)
);

create index recipes_user_id_idx on public.recipes (user_id);
create index cooks_user_id_cooked_on_idx on public.cooks (user_id, cooked_on desc);
create index cooks_recipe_id_idx on public.cooks (recipe_id);

alter table public.recipes enable row level security;
alter table public.cooks enable row level security;

-- Google Docs own recipe text, so the app can read recipes but never write them.
revoke all on public.recipes, public.cooks from anon, authenticated;
grant select on public.recipes to authenticated;
grant select, insert, update, delete on public.cooks to authenticated;
grant all on public.recipes, public.cooks to service_role;

create policy "Owner reads recipes" on public.recipes
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Owner manages cooks" on public.cooks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Takes every Doc in the folder, archives recipes whose Doc is gone, and returns
-- the IDs of Docs whose content needs uploading. Interrupted syncs resume on the next call.
create function public.sync_doc_manifest(p_user_id uuid, p_docs jsonb)
returns setof text
language plpgsql
set search_path = ''
as $$
begin
  -- An empty list is far more likely a Drive glitch than a deleted collection.
  if jsonb_typeof(p_docs) is distinct from 'array' or jsonb_array_length(p_docs) = 0 then
    raise exception 'Refusing to sync an empty Doc list';
  end if;

  update public.recipes
  set archived_at = now()
  where user_id = p_user_id
    and google_doc_id is not null
    and archived_at is null
    and google_doc_id not in (select doc ->> 'googleDocId' from jsonb_array_elements(p_docs) as doc);

  update public.recipes as recipe
  set synced_at = now()
  from jsonb_array_elements(p_docs) as doc
  where recipe.user_id = p_user_id
    and recipe.google_doc_id = doc ->> 'googleDocId'
    and recipe.archived_at is null
    and recipe.title = doc ->> 'title'
    and recipe.folder_name is not distinct from doc ->> 'folderName'
    and recipe.doc_modified_at >= (doc ->> 'modifiedAt')::timestamptz;

  return query
  select doc ->> 'googleDocId'
  from jsonb_array_elements(p_docs) as doc
  left join public.recipes as recipe
    on recipe.google_doc_id = doc ->> 'googleDocId' and recipe.user_id = p_user_id
  where recipe.id is null
    or recipe.archived_at is not null
    or recipe.title <> doc ->> 'title'
    or recipe.folder_name is distinct from doc ->> 'folderName'
    or recipe.doc_modified_at is null
    or recipe.doc_modified_at < (doc ->> 'modifiedAt')::timestamptz;
end;
$$;

revoke execute on function public.sync_doc_manifest from public, anon, authenticated;
grant execute on function public.sync_doc_manifest to service_role;
