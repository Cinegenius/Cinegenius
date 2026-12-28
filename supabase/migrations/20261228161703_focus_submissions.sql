-- No import from support, News or private drafts. Only a submitted version enters this queue.
create schema focus_private;
revoke all on schema focus_private from public,anon,authenticated;
grant usage on schema focus_private to service_role;

create table public.focus_submissions (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references public.profiles(user_id) on delete cascade,
  project_id uuid, -- Removing the original project hides the story, but preserves the private review.
  content jsonb not null check (jsonb_typeof(content)='object'
    and length(trim(coalesce(content->>'title',''))) between 1 and 120
    and length(trim(coalesce(content->>'intro',''))) between 1 and 320
    and length(trim(coalesce(content->>'body',''))) between (case when content->>'kind' in ('idea','script') then 0 else 1 end) and 3000
    and (content->>'kind') in ('self','company','idea','script','project','funding','film','set')
    and (content->>'kind'<>'film' or content ? 'clip' or coalesce(content->>'vimeo','') ~ '^https://vimeo[.]com/[1-9][0-9]{0,14}$')
    and (content->>'kind' in ('idea','script','project','funding') or
      not content ?| array['goal','raised','purpose','campaign','paypal','until'])
    and content ? 'kind' and octet_length(content::text) <= 40000),
  status text not null default 'new' check (status in
    ('new','review','question','edit','sent','pending','ok','planned','live','no','archive')),
  revision integer not null default 1 check (revision>0),
  highlight boolean not null default false,
  messages jsonb not null default '[]' check (jsonb_typeof(messages)='array'),
  approved_content jsonb,
  approved_at timestamptz,
  released_by text,
  release_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status in ('ok','planned','live')) = (approved_at is not null)),
  check ((approved_at is null and approved_content is null)
      or (approved_at is not null and approved_content is not null and approved_content=content)),
  check ((status in ('planned','live')) = (release_at is not null)),
  check ((release_at is not null) = (released_by is not null)),
  check (released_by is null or (released_by <> owner_id and isfinite(release_at)))
);
create index focus_owner_queue on public.focus_submissions(owner_id,updated_at desc,id);
create index focus_editor_queue on public.focus_submissions(updated_at desc,id);
create index focus_public_date on public.focus_submissions(release_at desc,id) where status in ('planned','live');

-- Private record of who acknowledged which material and which editor released it.
-- Member replies never enter admin audit metadata or the public projection.
create table public.focus_history (
  submission_id uuid not null references public.focus_submissions(id) on delete cascade,
  revision integer not null, status text not null, actor_id text not null, editorial boolean not null,
  acknowledged_content jsonb, happened_at timestamptz not null default now(),
  primary key (submission_id,revision)
);
alter table public.focus_submissions enable row level security;
alter table public.focus_history enable row level security;
revoke all on public.focus_submissions, public.focus_history from public,anon,authenticated,service_role;

-- Verify the canonical parent as well as the current anonymous reader. A private photo
-- cannot be rebound by pasting the same URL into another submission or project.
create function focus_private.focus_image_readable(p_owner text, p_project uuid, p_url text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.media_assets m
    where m.reference_url=p_url and m.owner_user_id=p_owner and m.reference_url='/api/media/'||m.storage_path
      and ((m.source_type='profile' and m.source_id=p_owner)
        or (m.source_type='project' and m.source_id=p_project::text
          and exists(select 1 from public.projects j where j.id=p_project and j.created_by=p_owner
            and j.poster_url=p_url and public.project_media_has_rights(to_jsonb(j),p_url))))
      and exists (select 1 from public.readable_media_asset(m.storage_path,null) a where a.storage_path=m.storage_path)
  );
$$;

create function focus_private.focus_profile_public(p_owner text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.profiles p left join public.user_settings s on s.user_id=p.user_id
    where p.user_id=p_owner and nullif(trim(p.display_name),'') is not null
      and not coalesce(s.ghost_mode,false) and coalesce(s.profile_visibility,'public')='public'
  );
$$;

-- This picker has no access to unsubmitted drafts. It returns canonical references only.
create function focus_private.focus_source_images(p_owner text)
returns table (url text, project_id uuid) language sql stable security definer set search_path='' as $$
  select m.reference_url, j.id
  from public.media_assets m
  left join public.projects j on m.source_type='project' and j.id::text=m.source_id
    and j.created_by=p_owner and j.poster_url=m.reference_url
  where m.owner_user_id=p_owner and focus_private.focus_profile_public(p_owner)
    and ((m.source_type='profile' and m.source_id=p_owner) or j.id is not null)
    and focus_private.focus_image_readable(p_owner,j.id,m.reference_url)
  order by m.reference_url;
$$;

-- Uploads retain their private origins. Never create a public bucket copy.
create function focus_private.focus_upload_refs(material jsonb)
returns table (url text, mime text) language sql immutable set search_path='' as $$
  select material->>'image', 'image/webp' where (material->>'image') like '/api/media/focus/%'
  union all select jsonb_array_elements_text(material->'photos'), 'image/webp'
  union all select material->>'clip', 'video/mp4' where material ? 'clip';
$$;

-- Schedules become visible at database time. No background writer, cached snapshot
-- or client clock grants access. A private profile also hides stories from its owner here.
create function focus_private.focus_publications(p_viewer text, p_id uuid default null, p_highlights boolean default false)
returns table (id uuid, content jsonb, author text, slug text, highlight boolean, published_at timestamptz)
language sql stable security definer set search_path='' as $$
  select f.id, f.content, p.display_name::text, coalesce(p.slug,'')::text, f.highlight, f.release_at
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

-- File requests do not inherit an editor's privilege merely by knowing a URL.
-- An ordinary reader needs the exact reference on a currently visible edition.
create function focus_private.focus_media_visible(p_owner text, p_url text, p_viewer text, p_editor boolean)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from public.focus_submissions f where f.owner_id=p_owner
    and f.status not in ('archive','no')
    and (f.content->>'image'=p_url or f.content->>'clip'=p_url or (f.content->'photos') ? p_url)
    and ((p_editor and p_viewer is not null) or exists (select 1 from focus_private.focus_publications(p_viewer,f.id)))
  );
$$;

-- The service supplies the authenticated actor and verified editor flag, never JSON input.
create function focus_private.focus_queue(p_actor text, p_editor boolean, p_id uuid default null)
returns table (id uuid, revision integer, status text, content jsonb, author text, slug text, highlight boolean,
  updated_at timestamptz, approved_at timestamptz, scheduled_at timestamptz, project_id uuid, messages jsonb)
language sql stable security definer set search_path='' as $$
  select f.id,f.revision,case when f.status='planned' and f.release_at<=now() then 'live' else f.status end,
    f.content,p.display_name::text,coalesce(p.slug,'')::text,f.highlight,f.updated_at,f.approved_at,
    case when f.status='planned' and f.release_at>now() then f.release_at end,f.project_id,f.messages
  from public.focus_submissions f join public.profiles p on p.user_id=f.owner_id
  where (p_id is null or f.id=p_id) and (p_editor or f.owner_id=p_actor)
  order by f.updated_at desc,f.id;
$$;

create function focus_private.apply_focus_command(p_actor text, p_editor boolean, p_command jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  f public.focus_submissions;
  target text := p_command->>'status';
  prior text;
  note text := nullif(trim(p_command->>'message'),'');
  material jsonb := p_command->'content';
  project uuid := (p_command->>'projectId')::uuid;
  scheduled timestamptz := (p_command->>'scheduledAt')::timestamptz;
  feature boolean := (p_command->>'highlight')::boolean;
  result jsonb;
  attachment record;
begin
  if nullif(trim(p_actor),'') is null or p_editor is null or target is null
    or jsonb_typeof(p_command)<>'object' then raise exception 'invalid' using errcode='PT422'; end if;

  if target='new' then
    if p_editor or p_command ?| array['id','revision','highlight','message','scheduledAt']
      or (p_command->'rights') is distinct from 'true'::jsonb or material is null
      then raise exception 'invalid' using errcode='PT422'; end if;
    -- Serialize only this member's submissions. A retried double click is not a second request.
    perform 1 from public.profiles where user_id=p_actor and nullif(trim(display_name),'') is not null for update;
    if not found then raise exception 'profile_required' using errcode='PT422'; end if;
    select * into f from public.focus_submissions s where s.owner_id=p_actor and s.status='new'
      and s.project_id is not distinct from project and s.content=material and s.submitted_at>now()-interval '10 minutes'
      order by s.submitted_at desc limit 1;
    if found then
      select to_jsonb(q) into result from focus_private.focus_queue(p_actor,false,f.id) q;
      return result;
    end if;
    insert into public.focus_submissions(owner_id,project_id,content) values(p_actor,project,material) returning * into f;
  else
    select * into f from public.focus_submissions s where s.id=(p_command->>'id')::uuid
      and (p_editor or s.owner_id=p_actor) for update;
    if not found or (p_editor and p_actor=f.owner_id) then raise exception 'forbidden' using errcode='PT403'; end if;
    if f.revision is distinct from (p_command->>'revision')::integer then raise exception 'conflict' using errcode='PT409'; end if;
    prior := case when f.status='planned' and f.release_at<=now() then 'live' else f.status end;
    if p_command ? 'projectId' or prior='archive' or
       (material is not null and (not p_editor or prior<>'edit' or target not in ('edit','review','sent')))
       or (feature is not null and (not p_editor or target not in ('review','edit','ok','planned','live','sent')))
       or (scheduled is not null and target<>'planned')
       or (p_command ? 'rights' and target<>'ok')
       then raise exception 'invalid' using errcode='PT422'; end if;

    if not (
      target='archive'
      or (not p_editor and (
        (prior='sent' and target='pending')
        or (prior in ('question','pending') and target='review')
        or (prior='pending' and target='ok' and p_command->'rights' is not distinct from 'true'::jsonb)
      ))
      or (p_editor and (
        (prior in ('new','no','edit') and target='review')
        or (prior in ('review','edit','sent','pending','ok','planned','live') and target='edit')
        or (prior in ('review','edit') and target in ('sent','question','no'))
        or (prior in ('ok','planned') and target in ('planned','live'))
        or (prior=target and feature is not null and prior in ('review','ok','live'))
      ))
    ) then raise exception 'forbidden' using errcode='PT403'; end if;
    if (note is not null) <> (target in ('question','no') or (not p_editor and target='review'))
      or length(note)>1000 then raise exception 'invalid' using errcode='PT422'; end if;
    if note is not null then
      f.messages := f.messages || jsonb_build_array(jsonb_build_object('admin',p_editor,'at',now(),'text',note));
    end if;

    if material is not null then
      -- Resolve cover choices against the persisted gallery, never against incoming additions.
      if (material ? 'image' and (material->>'image') is distinct from (f.content->>'image')
          and not coalesce((f.content->'photos') ? (material->>'image'),false))
          or (material ? 'clip' and (material->>'clip') is distinct from (f.content->>'clip'))
          or not coalesce(f.content->'photos','[]'::jsonb) @> coalesce(material->'photos','[]'::jsonb)
        then raise exception 'source_unavailable' using errcode='PT422'; end if;
      f.content := material;
    end if;
    if target='ok' and not p_editor then
      f.approved_content := f.content;
      f.approved_at := now();
    elsif target not in ('ok','planned','live') then
      f.approved_content := null;
      f.approved_at := null;
    end if;
    if target in ('planned','live') then
      if not p_editor or f.approved_at is null or f.approved_content is distinct from f.content
        then raise exception 'forbidden' using errcode='PT403'; end if;
      if target='planned' and scheduled is not null and (scheduled<=now() or not isfinite(scheduled))
        then raise exception 'invalid' using errcode='PT422'; end if;
      if target='planned' and scheduled is null and (prior<>'planned' or feature is null)
        then raise exception 'invalid' using errcode='PT422'; end if;
      if prior<>target or scheduled is not null then
        f.release_at := coalesce(scheduled,now());
        f.released_by := p_actor;
      end if;
    else
      f.release_at := null;
      f.released_by := null;
    end if;
    f.status := target;
    f.highlight := coalesce(feature,f.highlight);
    f.revision := f.revision+1;
    f.updated_at := now();
    update public.focus_submissions set status=f.status, content=f.content, messages=f.messages,
      approved_content=f.approved_content, approved_at=f.approved_at, released_by=f.released_by,
      release_at=f.release_at, highlight=f.highlight, revision=f.revision, updated_at=f.updated_at
    where id=f.id;
  end if;

  -- Withdrawals must still work if the profile or its artwork has since been removed.
  if (target in ('ok','planned','live') and not focus_private.focus_profile_public(f.owner_id))
    or (target in ('new','sent','ok','planned','live') and (
        (f.project_id is not null and not exists(select 1 from public.projects j where j.id=f.project_id and j.created_by=f.owner_id))
        or (f.content ? 'image' and (f.content->>'image') not like '/api/media/focus/%'
          and not focus_private.focus_image_readable(f.owner_id,f.project_id,f.content->>'image'))
    )) then raise exception 'source_unavailable' using errcode='PT422'; end if;
  if target in ('new','sent','ok','planned','live') or material is not null then
    for attachment in select * from focus_private.focus_upload_refs(f.content) order by url loop
      perform 1 from public.focus_media m where m.reference_url=attachment.url and m.owner_id=f.owner_id
        and m.mime_type=attachment.mime and m.retired_at is null for share;
      if not found then raise exception 'source_unavailable' using errcode='PT422'; end if;
    end loop;
  end if;
  insert into public.focus_history(submission_id,revision,status,actor_id,editorial,acknowledged_content)
    values(f.id,f.revision,target,p_actor,p_editor,case when target in ('new','ok') and not p_editor then f.content end);
  if p_editor then
    insert into public.admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome,metadata)
      values(p_actor,'focus.'||target,'focus_submission',f.id::text,'Editorial review','succeeded',
        jsonb_build_object('previous',prior,'revision',f.revision,'highlight',f.highlight,'release_at',f.release_at));
  end if;
  select to_jsonb(q) into result from focus_private.focus_queue(p_actor,p_editor,f.id) q;
  return result;
end $$;

revoke all on function focus_private.focus_upload_refs(jsonb),focus_private.focus_image_readable(text,uuid,text),focus_private.focus_profile_public(text),
  focus_private.focus_source_images(text),focus_private.focus_publications(text,uuid,boolean),focus_private.focus_queue(text,boolean,uuid),
  focus_private.focus_media_visible(text,text,text,boolean),focus_private.apply_focus_command(text,boolean,jsonb) from public,anon,authenticated,service_role;
grant execute on function focus_private.focus_source_images(text),focus_private.focus_publications(text,uuid,boolean),
  focus_private.focus_queue(text,boolean,uuid),focus_private.focus_media_visible(text,text,text,boolean),
  focus_private.apply_focus_command(text,boolean,jsonb) to service_role;

-- The project authenticates with Clerk. Only the server role can invoke these entry points.
-- The API schema exposes no definer and no grants to read or modify either base table.
create function public.focus_source_images(p_owner text)
returns table (url text, project_id uuid) language sql stable security invoker set search_path='' as $$
  select * from focus_private.focus_source_images(p_owner);
$$;
create function public.focus_publications(p_viewer text, p_id uuid default null, p_highlights boolean default false)
returns table (id uuid, content jsonb, author text, slug text, highlight boolean, published_at timestamptz)
language sql stable security invoker set search_path='' as $$
  select * from focus_private.focus_publications(p_viewer,p_id,p_highlights);
$$;
create function public.focus_queue(p_actor text, p_editor boolean, p_id uuid default null)
returns table (id uuid, revision integer, status text, content jsonb, author text, slug text, highlight boolean,
  updated_at timestamptz, approved_at timestamptz, scheduled_at timestamptz, project_id uuid, messages jsonb)
language sql stable security invoker set search_path='' as $$
  select * from focus_private.focus_queue(p_actor,p_editor,p_id);
$$;
create function public.focus_media_visible(p_owner text, p_url text, p_viewer text, p_editor boolean)
returns boolean language sql stable security invoker set search_path='' as $$
  select focus_private.focus_media_visible(p_owner,p_url,p_viewer,p_editor);
$$;
create function public.apply_focus_command(p_actor text, p_editor boolean, p_command jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select focus_private.apply_focus_command(p_actor,p_editor,p_command);
$$;

revoke all on function public.focus_source_images(text),public.focus_publications(text,uuid,boolean),
  public.focus_queue(text,boolean,uuid),public.focus_media_visible(text,text,text,boolean),
  public.apply_focus_command(text,boolean,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.focus_source_images(text),public.focus_publications(text,uuid,boolean),
  public.focus_queue(text,boolean,uuid),public.focus_media_visible(text,text,text,boolean),
  public.apply_focus_command(text,boolean,jsonb) to service_role;
notify pgrst,'reload schema';
