-- Extend the primary kind list only. Validate existing stories before retiring
-- the previous check. Additional film selections and funding still use its rules.
alter table public.focus_submissions add constraint focus_content_with_other
  check (jsonb_typeof(content)='object'
    and length(trim(coalesce(content->>'title',''))) between 1 and 120
    and length(trim(coalesce(content->>'intro',''))) between 1 and 320
    and length(trim(coalesce(content->>'body',''))) between (case when content->>'kind' in ('idea','script') then 0 else 1 end) and 3000
    and (content->>'kind') in ('self','company','idea','script','project','funding','film','set','other')
    and ((content->>'kind'<>'film' and not coalesce((content->'kinds') ? 'film',false)
          and content->'videoFirst' is distinct from 'true'::jsonb)
      or (jsonb_typeof(content->'clip')='string' and coalesce(content->>'clip','') ~ '[^[:space:]]')
      or coalesce(content->>'vimeo','') ~ '^https://vimeo[.]com/[1-9][0-9]{0,14}$'
      or focus_private.has_focus_screening(content))
    and (content->>'kind' in ('idea','script','project','funding') or
      not content ?| array['goal','raised','purpose','campaign','paypal','until'])
    and content ? 'kind' and octet_length(content::text) <= 40000);
alter table public.focus_submissions drop constraint focus_content_with_screenings;
