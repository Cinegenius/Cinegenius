-- Optional editorial text versions belong to one article. Keep its original
-- fields, publication state, links, bookmarks, media and source attribution.
alter table public.organization_entries
  add column language_editions jsonb not null default '{}'::jsonb;

create function public.news_editions_guard() returns trigger
language plpgsql security invoker set search_path = pg_catalog, pg_temp as $$
declare
  languages constant text[] := array['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT',
    'zh-Hans','ja','ko','ru','uk','ar','sw','hi','pt-BR','ta','te','tr'];
  doc jsonb := new.language_editions;
  locale text;
  edition jsonb;
begin
  if tg_op = 'UPDATE' and old.language_editions is distinct from doc
     and old.moderation_status in ('approved','ended') and new.moderation_status in ('approved','ended') then
    raise sqlstate 'PT409' using message = 'review_required';
  end if;
  if doc = '{}'::jsonb then return new; end if;
  if new.entry_type <> 'news' or jsonb_typeof(doc) is distinct from 'object'
     or doc - array['original','variants'] <> '{}'::jsonb
     or (doc ? 'original' and (jsonb_typeof(doc->'original') <> 'string' or not (doc->>'original' = any(languages))))
     or (doc ? 'variants' and jsonb_typeof(doc->'variants') <> 'object') then
    raise sqlstate 'PT400' using message = 'invalid_news_editions';
  end if;
  for locale, edition in select key, value from jsonb_each(doc->'variants') loop
    if not (locale = any(languages)) or locale = doc->>'original'
       or jsonb_typeof(edition) is distinct from 'object'
       or edition - array['title','summary','description'] <> '{}'::jsonb
       or jsonb_typeof(edition->'title') is distinct from 'string'
       or jsonb_typeof(edition->'summary') is distinct from 'string'
       or jsonb_typeof(edition->'description') is distinct from 'string'
       or length(btrim(edition->>'title')) not between 2 and 180
       or length(btrim(edition->>'summary')) not between 1 and 500
       or length(btrim(edition->>'description')) not between 1 and 12000 then
      raise sqlstate 'PT400' using message = 'invalid_news_edition';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.news_editions_guard() from public, anon, authenticated;
grant execute on function public.news_editions_guard() to service_role;
create trigger news_editions_guard before insert or update of language_editions, entry_type
  on public.organization_entries for each row execute function public.news_editions_guard();
