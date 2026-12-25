export interface Recipe {
  id: string;
  title: string;
  body_markdown: string;
  folder_name: string | null;
  google_doc_id: string | null;
  source_url: string | null;
  synced_at: string | null;
}
