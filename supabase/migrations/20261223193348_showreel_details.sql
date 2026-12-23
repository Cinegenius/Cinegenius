begin;

-- Extend just the per-entry fields of the existing invoker trigger. Keep its
-- identity, grants, owner checks, row locks and clip / poster binding intact.
do $patch$
declare
  definition text := pg_get_functiondef('public.guard_portfolio_videos()'::regprocedure);
  needle text := $old$item - array['title','after','before'] <> '{}'::jsonb$old$;
  replacement text := $new$item - array['title','after','before','description','project','year','role','credits','coverTime'] <> '{}'::jsonb
       or (item ? 'description' and (jsonb_typeof(item->'description') <> 'string'
           or char_length(item->>'description') > 600 or replace(item->>'description',chr(10),'') ~ '[[:cntrl:]]'))
       or (item ? 'project' and (jsonb_typeof(item->'project') <> 'string'
           or char_length(item->>'project') > 120 or item->>'project' ~ '[[:cntrl:]]'))
       or (item ? 'role' and (jsonb_typeof(item->'role') <> 'string'
           or char_length(item->>'role') > 100 or item->>'role' ~ '[[:cntrl:]]'))
       or (item ? 'year' and (jsonb_typeof(item->'year') <> 'string'
           or (item->>'year') collate "C" !~ '^[0-9]{4}$'))
       or (item ? 'coverTime' and case when jsonb_typeof(item->'coverTime') = 'number'
           then (item->>'coverTime')::numeric not between 0 and 60 else true end)
       or (item ? 'credits' and case when jsonb_typeof(item->'credits') <> 'array' then true
           when jsonb_array_length(item->'credits') > 8 then true
           else exists (
             select 1 from jsonb_array_elements(item->'credits') as credits(credit)
             where case when jsonb_typeof(credit) <> 'object' then true else
               credit - array['name','href'] <> '{}'::jsonb
               or jsonb_typeof(credit->'name') is distinct from 'string'
               or char_length(credit->>'name') > 100 or credit->>'name' !~ '[^[:space:]]'
               or credit->>'name' ~ '[[:cntrl:]]'
               or (credit ? 'href' and (jsonb_typeof(credit->'href') <> 'string'
                 or (credit->>'href') collate "C" !~ '^/(profile|companies)/[A-Za-z0-9_-]{1,128}$'))
             end
           ) end)$new$;
begin
  if array_length(string_to_array(definition,needle),1) is distinct from 2 then
    raise exception 'Unknown portfolio video guard';
  end if;
  execute replace(definition,needle,replacement);
end $patch$;

commit;
