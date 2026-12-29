-- Spotlight PDFs use separate random references and private object names. The
-- existing message-documents owner/UUID inventory also covers abandoned files.
-- Preserve the original owner, unique path and distinct-reference constraints.
alter table public.focus_media
  add constraint focus_media_allowed_type check (mime_type in ('image/webp','video/mp4','application/pdf')),
  add constraint focus_media_bytes check (byte_size between 1 and
    case when mime_type='video/mp4' then 3145728 else 4194304 end),
  add constraint focus_media_private_path check (storage_path ~ ('^'||owner_id||'/[a-f0-9]{32}[.]'||
    case mime_type when 'image/webp' then 'webp' when 'video/mp4' then 'mp4' else 'pdf' end||'$')),
  add constraint focus_media_public_reference check (reference_url ~ ('^/api/media/focus/'||owner_id||'/[a-f0-9]{32}[.]'||
    case mime_type when 'image/webp' then 'webp' when 'video/mp4' then 'mp4' else 'pdf' end||'$'));

alter table public.focus_media
  drop constraint focus_media_mime_type_check,
  drop constraint focus_media_check,
  drop constraint focus_media_check1,
  drop constraint focus_media_check2;

-- Check both fields together. Unknown values and JSON null must fail closed.
create function focus_private.valid_focus_screenplay(material jsonb, owner_id text)
returns boolean language sql immutable security invoker set search_path='' as $$
  select (jsonb_typeof(material->'screenplay')='string'
    and (material->>'screenplay') ~ '^/api/media/focus/[A-Za-z0-9_-]{1,128}/[a-f0-9]{32}[.]pdf$'
    and split_part(material->>'screenplay','/',5)=owner_id
    and jsonb_typeof(material->'screenplayAudience')='string'
    and material->>'screenplayAudience' in ('private','public','members','producers','writers','directors')) is true;
$$;
revoke all on function focus_private.valid_focus_screenplay(jsonb,text) from public,anon,authenticated,service_role;

alter table public.focus_submissions add constraint focus_screenplay_pair check (
  not content ?| array['screenplay','screenplayAudience'] or (
    focus_private.valid_focus_screenplay(content,owner_id) and
    (content->>'kind'='script' or (jsonb_typeof(content->'kinds')='array' and (content->'kinds') ? 'script')) is true
  )
);

-- A URL belongs to one submission for its whole lifetime, including after
-- removal from the edited version. The original acknowledgment survives edits.
create unique index focus_screenplay_first_submission
  on public.focus_history ((acknowledged_content->>'screenplay'))
  where status='new' and acknowledged_content ? 'screenplay';

create or replace function focus_private.focus_upload_refs(material jsonb)
returns table (url text, mime text) language sql immutable set search_path='' as $$
  select material->>'image', 'image/webp' where (material->>'image') like '/api/media/focus/%'
  union all select jsonb_array_elements_text(material->'photos'), 'image/webp'
  union all select material->>'clip', 'video/mp4' where material ? 'clip'
  union all select material->>'screenplay', 'application/pdf' where nullif(material->>'screenplay','') is not null;
$$;

-- Drafts can retain an attachment while choices are being changed. Without a
-- file the new form stores an empty string and the private default.
create or replace function focus_private.check_draft_uploads()
returns trigger language plpgsql security definer set search_path='' as $$
declare attachment record;
begin
  if new.draft_data ?| array['screenplay','screenplayAudience']
    and (new.draft_data->'screenplay'='""'::jsonb and
      coalesce(new.draft_data->'screenplayAudience','"private"'::jsonb) in ('"private"'::jsonb,'""'::jsonb)) is not true
    and not focus_private.valid_focus_screenplay(new.draft_data,new.user_id)
    then raise exception 'source_unavailable' using errcode='PT409'; end if;
  for attachment in select * from focus_private.focus_upload_refs(new.draft_data)
    where url like '/api/media/focus/%' order by url loop
    perform 1 from public.focus_media m where m.reference_url=attachment.url
      and m.owner_id=new.user_id and m.mime_type=attachment.mime and m.retired_at is null for share;
    if not found then raise exception 'source_unavailable' using errcode='PT409'; end if;
  end loop;
  return new;
end $$;

-- Keep the existing moderation state machine intact. Only two insertion
-- points are permitted, after the retry check and alongside immutable media.
do $migration$
declare
  source text:=pg_get_functiondef('focus_private.apply_focus_command(text,boolean,jsonb)'::regprocedure);
  needle text;
  replacement text;
begin
  needle:=$old$    insert into public.focus_submissions(owner_id,project_id,content)$old$;
  replacement:=$new$    if material ? 'screenplay' and exists (
      select 1 from public.focus_history h where h.status='new'
        and h.acknowledged_content ? 'screenplay'
        and h.acknowledged_content->>'screenplay'=material->>'screenplay'
    ) then raise exception 'source_unavailable' using errcode='PT422'; end if;
    insert into public.focus_submissions(owner_id,project_id,content)$new$;
  if array_length(string_to_array(source,needle),1) is distinct from 2
    then raise exception 'focus_submission_contract_changed'; end if;
  source:=replace(source,needle,replacement);
  needle:=$old$          or (material ? 'clip' and (material->>'clip') is distinct from (f.content->>'clip'))$old$;
  replacement:=$new$          or (material ? 'clip' and (material->>'clip') is distinct from (f.content->>'clip'))
          or (material ?| array['screenplay','screenplayAudience'] and (
            material->'screenplay' is distinct from f.content->'screenplay' or
            material->'screenplayAudience' is distinct from f.content->'screenplayAudience'))$new$;
  if array_length(string_to_array(source,needle),1) is distinct from 2
    then raise exception 'focus_editor_media_contract_changed'; end if;
  execute replace(source,needle,replacement);
end $migration$;

-- p_viewer is supplied exclusively by the authenticated server. Role-specific
-- access requires a public profile and a matching saved occupation and title.
-- IDs are the exact, untranslated occupationCatalogue IDs in primary-occupation.ts.
create function focus_private.focus_screenplay_reader(p_viewer text,p_audience text)
returns boolean language sql stable security invoker set search_path='' as $$
  select case
    when p_audience='public' then true
    when nullif(trim(p_viewer),'') is null then false
    when p_audience='members' then true
    when p_audience in ('producers','writers','directors') then
      focus_private.focus_profile_public(p_viewer) and exists (
        select 1 from public.profiles p
        cross join lateral (
          select to_jsonb(p.crew)->'primaryOccupation' as chosen
          union all
          select jsonb_array_elements(case when jsonb_typeof(to_jsonb(p.crew)->'occupations')='array'
            then to_jsonb(p.crew)->'occupations' else '[]'::jsonb end)
        ) selected
        join (values
          ('producers','produktion/Produzent%2Fin','Produzent/in'),
          ('producers','produktion/Executive%20Producer','Executive Producer'),
          ('producers','produktion/Co-Producer','Co-Producer'),
          ('producers','produktion/Associate%20Producer','Associate Producer'),
          ('producers','produktion/Junior%20Producer','Junior Producer'),
          ('producers','produktion/Line%20Producer','Line Producer'),
          ('producers','produktion/Creative%20Producer','Creative Producer'),
          ('producers','produktion/Development%20Producer*in','Development Producer*in'),
          ('writers','drehbuch/Drehbuchautor*in','Drehbuchautor*in'),
          ('writers','drehbuch/Re-Writer*in','Re-Writer*in'),
          ('directors','regie/Regisseur%2Fin','Regisseur/in'),
          ('directors','regie/Co-Regisseur*in','Co-Regisseur*in'),
          ('directors','regie/Second%20Unit%20Director','Second Unit Director'),
          ('directors','regie/2nd%20Unit%20Regisseur*in','2nd Unit Regisseur*in')
        ) allowed(audience,role_id,title)
          on allowed.audience=p_audience and selected.chosen->>'roleId'=allowed.role_id
          and selected.chosen->>'departmentId'=split_part(allowed.role_id,'/',1)
        where p.user_id=p_viewer and jsonb_typeof(to_jsonb(p.positions))='array'
          and to_jsonb(p.positions) ? allowed.title
      )
    else false end;
$$;
revoke all on function focus_private.focus_screenplay_reader(text,text) from public,anon,authenticated,service_role;

-- Redact at the common source used by detail, lists, highlights and references.
-- Approval, completeness and availability are checked on the unmodified edition.
create or replace function focus_private.focus_publications(p_viewer text, p_id uuid default null, p_highlights boolean default false)
returns table (id uuid, content jsonb, author text, slug text, highlight boolean, published_at timestamptz)
language sql stable security definer set search_path='' as $$
  select f.id, case when not f.content ? 'screenplay' or f.owner_id=p_viewer
      or focus_private.focus_screenplay_reader(p_viewer,f.content->>'screenplayAudience')
    then f.content else f.content - array['screenplay','screenplayAudience'] end,
    p.display_name::text, coalesce(p.slug,'')::text, f.highlight, f.release_at
  from public.focus_submissions f join public.profiles p on p.user_id=f.owner_id
  where (p_id is null or f.id=p_id) and (not p_highlights or f.highlight) and f.status in ('planned','live') and f.release_at<=now()
    and f.released_by is not null and f.released_by<>f.owner_id
    and f.approved_at is not null and f.content=f.approved_content
    and focus_private.focus_profile_public(f.owner_id)
    and not exists (select 1 from public.blocks b where
      (b.blocker_id=p_viewer and b.blocked_id=f.owner_id) or (b.blocker_id=f.owner_id and b.blocked_id=p_viewer))
    and (f.project_id is null or exists (select 1 from public.projects j where j.id=f.project_id and j.created_by=f.owner_id))
    and (not f.content ? 'image' or (f.content->>'image') like '/api/media/focus/%'
      or focus_private.focus_image_readable(f.owner_id,f.project_id,f.content->>'image'))
    and not exists (select 1 from focus_private.focus_upload_refs(f.content) r
      where not exists (select 1 from public.focus_media m where m.reference_url=r.url and m.owner_id=f.owner_id
        and m.mime_type=r.mime and m.retired_at is null))
  order by f.release_at desc, f.id limit case when p_highlights then 4 end;
$$;

-- Readers must see the exact media reference on the projected edition.
-- Check MIME as well so a photo or clip cannot authorize a PDF download.
-- Owners already read their own uploads in the authenticated media route.
create or replace function focus_private.focus_media_visible(p_owner text, p_url text, p_viewer text, p_editor boolean)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.focus_media m join public.focus_submissions f on f.owner_id=m.owner_id
    where m.owner_id=p_owner and m.reference_url=p_url and m.retired_at is null
      and f.status not in ('archive','no')
      and exists (select 1 from focus_private.focus_upload_refs(f.content) r
        where r.url=p_url and r.mime=m.mime_type)
      and ((p_editor and nullif(trim(p_viewer),'') is not null)
        or exists (select 1 from focus_private.focus_publications(p_viewer,f.id) pub
          cross join lateral focus_private.focus_upload_refs(pub.content) r
          where r.url=p_url and r.mime=m.mime_type))
  );
$$;

create or replace function focus_private.retire_focus_upload(p_owner text,p_url text,p_confirm boolean)
returns text language plpgsql security definer set search_path='' set lock_timeout='2s' as $$
declare item public.focus_media%rowtype;
begin
  select * into item from public.focus_media
    where owner_id=p_owner and reference_url=p_url for update;
  if not found then return null; end if;
  if exists (select 1 from public.private_form_drafts d where d.user_id=p_owner and d.form_key='focus:new'
      and strpos(d.draft_data::text,p_url)>0)
    or exists (select 1 from public.focus_submissions f where f.owner_id=p_owner
      and (strpos(f.content::text,p_url)>0 or strpos(f.approved_content::text,p_url)>0))
    or exists (select 1 from public.focus_history h join public.focus_submissions f on f.id=h.submission_id
      where f.owner_id=p_owner and strpos(h.acknowledged_content::text,p_url)>0)
    or exists (select 1 from public.media_assets a where a.storage_path=item.storage_path)
    or (item.mime_type='application/pdf' and exists (
      select 1 from public.message_attachments a where a.storage_path=item.storage_path))
  then return null; end if;
  if p_confirm then
    if item.retired_at is null or exists (select 1 from storage.objects o where o.name=item.storage_path
      and o.bucket_id=case item.mime_type when 'image/webp' then 'protected-media'
        when 'application/pdf' then 'message-documents' else 'school-clips-v1' end)
    then return null; end if;
    delete from public.focus_media where reference_url=p_url;
  else
    update public.focus_media set retired_at=coalesce(retired_at,now()) where reference_url=p_url;
  end if;
  return item.storage_path;
end $$;
