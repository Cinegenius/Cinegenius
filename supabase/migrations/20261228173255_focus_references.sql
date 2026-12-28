-- A person accepts the specific edition approved by its author. Highlight changes
-- do not create a new edition. A later approval always has its own history key.
create table public.focus_profile_decisions (
  submission_id uuid not null,
  user_id text not null references public.profiles(user_id) on delete cascade,
  edition integer not null,
  accepted boolean not null,
  decided_at timestamptz not null default now(),
  primary key (submission_id,user_id),
  foreign key (submission_id,edition) references public.focus_history(submission_id,revision) on delete cascade
);
create index focus_decisions_by_user on public.focus_profile_decisions(user_id,submission_id);
alter table public.focus_profile_decisions enable row level security;
revoke all on public.focus_profile_decisions from public, anon, authenticated, service_role;

-- A screening can stand on its own. Its venue and calendar date must be on
-- the same screening fact. Never infer either value from an award or a link.
create function focus_private.has_focus_screening(material jsonb)
returns boolean language plpgsql immutable strict security invoker set search_path='' as $$
declare fact jsonb; day text;
begin
  if jsonb_typeof(material->'facts') is distinct from 'array'
     or coalesce(material->'videoFirst','false'::jsonb)<>'false'::jsonb
    then return false; end if;
  for fact in select jsonb_array_elements(material->'facts') loop
    day := fact->>'date';
    if fact->>'type'='screening' and jsonb_typeof(fact->'name')='string'
       and fact->>'name' ~ '[^[:space:]]' and length(fact->>'name')<=140
       and jsonb_typeof(fact->'date')='string' and day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      begin
        perform make_date(substr(day,1,4)::int,substr(day,6,2)::int,substr(day,9,2)::int);
        return true;
      exception when datetime_field_overflow then continue;
      end;
    end if;
  end loop;
  return false;
end $$;
revoke all on function focus_private.has_focus_screening(jsonb) from public,anon,authenticated,service_role;

-- Validate the replacement before removing the original inline content check.
-- Retain all text, funding and byte limits. A secondary film category follows
-- the same rule as a primary film. Video-first presentations still need video.
alter table public.focus_submissions add constraint focus_content_with_screenings
  check (jsonb_typeof(content)='object'
    and length(trim(coalesce(content->>'title',''))) between 1 and 120
    and length(trim(coalesce(content->>'intro',''))) between 1 and 320
    and length(trim(coalesce(content->>'body',''))) between (case when content->>'kind' in ('idea','script') then 0 else 1 end) and 3000
    and (content->>'kind') in ('self','company','idea','script','project','funding','film','set')
    and ((content->>'kind'<>'film' and not coalesce((content->'kinds') ? 'film',false)
          and content->'videoFirst' is distinct from 'true'::jsonb)
      or (jsonb_typeof(content->'clip')='string' and coalesce(content->>'clip','') ~ '[^[:space:]]')
      or coalesce(content->>'vimeo','') ~ '^https://vimeo[.]com/[1-9][0-9]{0,14}$'
      or focus_private.has_focus_screening(content))
    and (content->>'kind' in ('idea','script','project','funding') or
      not content ?| array['goal','raised','purpose','campaign','paypal','until'])
    and content ? 'kind' and octet_length(content::text) <= 40000);
alter table public.focus_submissions drop constraint focus_submissions_content_check;

-- The application canonicalizes URLs and resolves internal targets against current
-- permissions. No caller can substitute an href, a second role or a decision flag.
create function focus_private.valid_focus_references(refs jsonb)
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare item jsonb; kind text; destination text; seen text[] := '{}';
begin
  if jsonb_typeof(refs) is distinct from 'array' then return false; end if;
  if jsonb_array_length(refs)>30 then return false; end if;
  for item in select jsonb_array_elements(refs) loop
    if jsonb_typeof(item)<>'object' or jsonb_typeof(item->'kind') is distinct from 'string'
      or jsonb_typeof(item->'label') is distinct from 'string'
      or length(trim(item->>'label')) not between 1 and 180
      or (item ? 'role' and (jsonb_typeof(item->'role')<>'string' or length(item->>'role')>80))
      or (item->>'label') ~ '[[:cntrl:]]' or (item->>'role') ~ '[[:cntrl:]]'
    then return false; end if;
    kind := item->>'kind';
    if kind='external' then
      destination := item->>'url';
      if item - array['kind','label','role','url'] <> '{}'::jsonb
        or jsonb_typeof(item->'url') is distinct from 'string' or length(destination)>512
        or destination !~ '^https://([a-z0-9-]+[.])+[a-z][a-z0-9-]+/[^[:space:][:cntrl:]]*$'
        or destination ~ '^https://([a-z0-9-]+[.])*(cinegenius[.](co|de)|paypal[.](com|me)|kickstarter[.]com|seedandspark[.]com|startnext[.]com|indiegogo[.]com|local|internal|home|lan|onion|invalid|test|example|arpa)/'
      then return false; end if;
    else
      if kind not in ('profile','company','project','location','prop','equipment','fundus','job',
          'spotlight','school','organization','news','app','animal')
        or item - array['kind','label','role','id'] <> '{}'::jsonb
        or jsonb_typeof(item->'id') is distinct from 'string'
        or (item->>'id') !~ '^[a-zA-Z0-9_-][a-zA-Z0-9_.:-]{0,199}$'
        or (kind='profile' and (item->>'id') !~ '^[A-Za-z0-9_-]{1,128}[.][a-f0-9]{64}$')
      then return false; end if;
      destination := kind || ':' || (item->>'id');
    end if;
    if destination=any(seen) then return false; end if;
    seen := array_append(seen,destination);
  end loop;
  return true;
end $$;
revoke all on function focus_private.valid_focus_references(jsonb) from public,anon,authenticated,service_role;
alter table public.focus_submissions add constraint focus_references_shape
  check (not content ? 'references' or focus_private.valid_focus_references(content->'references'));
create index focus_public_references on public.focus_submissions using gin ((content->'references') jsonb_path_ops)
  where status in ('planned','live');

-- A public slug alone is not a stable identity. Reusing it after another member
-- renames or deletes a profile must never transfer a link or consent.
create function focus_private.profile_reference_id(p_slug text,p_user text)
returns text language sql immutable strict security invoker set search_path='' as $$
  select p_slug || '.' || encode(sha256(convert_to('spotlight-profile:'||p_user,'UTF8')),'hex');
$$;

-- Only used with a submission returned by focus_private.focus_publications.
-- Validate three relationships independently: author/viewer (by the publication
-- reader), author/participant and viewer/participant. No public row contains user_id.
create function focus_private.focus_profile_tags(story public.focus_submissions, viewer text)
returns table(user_id text,target_id text,role text,decision text,edition integer)
language sql stable security invoker set search_path='' as $$
  select p.user_id, tag->>'id', tag->>'role',
    case when p.user_id=story.owner_id or d.accepted then 'accepted'
         when d.accepted is false then 'declined' else 'pending' end, h.revision
  from jsonb_array_elements(story.content->'references') tag
  join public.profiles p on p.slug=split_part(tag->>'id','.',1)
    and focus_private.profile_reference_id(p.slug,p.user_id) = tag->>'id'
  cross join lateral (
    select history.revision from public.focus_history history
    where history.submission_id=story.id and history.status='ok' and not history.editorial
      and history.actor_id=story.owner_id and history.acknowledged_content=story.content
    order by history.revision desc limit 1
  ) h
  left join public.focus_profile_decisions d on d.submission_id=story.id
    and d.user_id=p.user_id and d.edition=h.revision
  where tag->>'kind'='profile' and focus_private.focus_profile_public(p.user_id)
    and not exists (select 1 from public.blocks b where
      (b.blocker_id=p.user_id and b.blocked_id in (viewer,story.owner_id))
      or (b.blocked_id=p.user_id and b.blocker_id in (viewer,story.owner_id)));
$$;

-- Filter the public projection, not the version signed by the submitting member.
-- Preserve the order and omit even the references key if no public link remains.
create function focus_private.focus_visible_publications(p_viewer text,p_id uuid,p_highlights boolean)
returns table(id uuid,content jsonb,author text,slug text,highlight boolean,published_at timestamptz)
language sql stable security definer set search_path='' as $$
  select pub.id, case when refs.items is null then pub.content - 'references'
    else jsonb_set(pub.content,'{references}',refs.items) end,
    pub.author,pub.slug,pub.highlight,pub.published_at
  from focus_private.focus_publications(p_viewer,p_id,p_highlights) pub
  join public.focus_submissions s on s.id=pub.id
  cross join lateral (
    select jsonb_agg(ref order by position) items
    from jsonb_array_elements(pub.content->'references') with ordinality links(ref,position)
    where ref->>'kind'<>'profile' or ref->>'id' in (
      select t.target_id from focus_private.focus_profile_tags(s,p_viewer) t where t.decision='accepted'
    )
  ) refs
  order by pub.published_at desc,pub.id;
$$;

create function focus_private.focus_profile_mentions(p_actor text)
returns table(id uuid,title text,author text,role text,revision integer,decision text)
language sql stable security definer set search_path='' as $$
  select s.id,pub.content->>'title',pub.author,t.role,s.revision,t.decision
  from public.profiles p
  join public.focus_submissions s on s.content->'references' @> jsonb_build_array(jsonb_build_object(
    'kind','profile','id',focus_private.profile_reference_id(p.slug,p.user_id)))
  cross join lateral focus_private.focus_publications(p_actor,s.id,false) pub
  cross join lateral focus_private.focus_profile_tags(s,p_actor) t
  where p.user_id=p_actor and s.owner_id<>p_actor and s.status in ('planned','live') and t.user_id=p_actor
  order by pub.published_at desc,s.id;
$$;

create function focus_private.focus_profile_stories(p_owner text,p_viewer text)
returns table(id uuid,title text,role text)
language sql stable security definer set search_path='' as $$
  with candidates as (
    select s.id from public.focus_submissions s where s.owner_id=p_owner and s.status in ('planned','live')
    union all
    select d.submission_id from public.focus_profile_decisions d where d.user_id=p_owner and d.accepted
  )
  select s.id,pub.content->>'title',t.role
  from candidates c join public.focus_submissions s on s.id=c.id
  cross join lateral focus_private.focus_publications(p_viewer,s.id,false) pub
  left join lateral focus_private.focus_profile_tags(s,p_viewer) t on t.user_id=p_owner
  where s.owner_id=p_owner or t.decision='accepted'
  order by pub.published_at desc,s.id limit 20;
$$;

create function focus_private.decide_focus_mention(p_actor text,p_id uuid,p_revision integer,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' set lock_timeout='2s' as $$
declare s public.focus_submissions; approval integer;
begin
  if nullif(trim(p_actor),'') is null or p_id is null or p_revision is null or p_revision<1 or p_accept is null
    then raise exception 'invalid' using errcode='PT422'; end if;
  select * into s from public.focus_submissions f where f.id=p_id and f.owner_id<>p_actor for update;
  if not found or not exists (select 1 from focus_private.focus_publications(p_actor,p_id,false))
    then raise exception 'forbidden' using errcode='PT403'; end if;
  select t.edition into approval from focus_private.focus_profile_tags(s,p_actor) t where t.user_id=p_actor;
  if not found then raise exception 'forbidden' using errcode='PT403'; end if;
  if s.revision<>p_revision then raise exception 'conflict' using errcode='PT409'; end if;
  insert into public.focus_profile_decisions(submission_id,user_id,edition,accepted)
    values(p_id,p_actor,approval,p_accept)
    on conflict (submission_id,user_id) do update
      set edition=excluded.edition,accepted=excluded.accepted,decided_at=now();
  return true;
end $$;

-- A post-publication change is a new, private review, never a direct patch to
-- the approved story. The existing history and original media remain attached.
create function focus_private.change_focus_references(p_actor text,p_id uuid,p_revision integer,p_references jsonb)
returns boolean language plpgsql security definer set search_path='' set lock_timeout='2s' as $$
declare s public.focus_submissions; material jsonb;
begin
  if nullif(trim(p_actor),'') is null or p_id is null or p_revision is null or p_revision<1
    or not focus_private.valid_focus_references(p_references)
    or p_references @> jsonb_build_array(jsonb_build_object('kind','spotlight','id',p_id::text))
    then raise exception 'invalid' using errcode='PT422'; end if;
  select * into s from public.focus_submissions f where f.id=p_id and f.owner_id=p_actor for update;
  if not found or s.status in ('archive','no') then raise exception 'forbidden' using errcode='PT403'; end if;
  if s.revision<>p_revision then raise exception 'conflict' using errcode='PT409'; end if;
  if coalesce(s.content->'references','[]'::jsonb)=p_references then return false; end if;
  material := case when p_references='[]'::jsonb then s.content-'references'
    else jsonb_set(s.content,'{references}',p_references) end;
  if octet_length(material::text)>40000 then raise exception 'invalid' using errcode='PT422'; end if;
  update public.focus_submissions set status='review',content=material,revision=revision+1,updated_at=now(),
    approved_at=null,approved_content=null,release_at=null,released_by=null,highlight=false where id=s.id;
  insert into public.focus_history(submission_id,revision,status,actor_id,editorial)
    values(s.id,s.revision+1,'review',p_actor,false);
  return true;
end $$;

-- Only the server calls the wrappers, after Clerk authentication and validation.
create or replace function public.focus_publications(p_viewer text,p_id uuid default null,p_highlights boolean default false)
returns table(id uuid,content jsonb,author text,slug text,highlight boolean,published_at timestamptz)
language sql stable security invoker set search_path='' as $$
  select * from focus_private.focus_visible_publications(p_viewer,p_id,p_highlights);
$$;
create function public.focus_profile_mentions(p_actor text)
returns table(id uuid,title text,author text,role text,revision integer,decision text)
language sql stable security invoker set search_path='' as $$
  select * from focus_private.focus_profile_mentions(p_actor);
$$;
create function public.focus_profile_stories(p_owner text,p_viewer text)
returns table(id uuid,title text,role text)
language sql stable security invoker set search_path='' as $$
  select * from focus_private.focus_profile_stories(p_owner,p_viewer);
$$;
create function public.decide_focus_mention(p_actor text,p_id uuid,p_revision integer,p_accept boolean)
returns boolean language sql security invoker set search_path='' as $$
  select focus_private.decide_focus_mention(p_actor,p_id,p_revision,p_accept);
$$;
create function public.change_focus_references(p_actor text,p_id uuid,p_revision integer,p_references jsonb)
returns boolean language sql security invoker set search_path='' as $$
  select focus_private.change_focus_references(p_actor,p_id,p_revision,p_references);
$$;

revoke all on function focus_private.profile_reference_id(text,text),
  focus_private.focus_profile_tags(public.focus_submissions,text),
  focus_private.focus_publications(text,uuid,boolean) from public,anon,authenticated,service_role;
revoke all on function focus_private.focus_visible_publications(text,uuid,boolean),
  focus_private.focus_profile_mentions(text),focus_private.focus_profile_stories(text,text),
  focus_private.decide_focus_mention(text,uuid,integer,boolean),focus_private.change_focus_references(text,uuid,integer,jsonb),
  public.focus_publications(text,uuid,boolean),public.focus_profile_mentions(text),public.focus_profile_stories(text,text),
  public.decide_focus_mention(text,uuid,integer,boolean),public.change_focus_references(text,uuid,integer,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function focus_private.focus_visible_publications(text,uuid,boolean),
  focus_private.focus_profile_mentions(text),focus_private.focus_profile_stories(text,text),
  focus_private.decide_focus_mention(text,uuid,integer,boolean),focus_private.change_focus_references(text,uuid,integer,jsonb),
  public.focus_publications(text,uuid,boolean),public.focus_profile_mentions(text),public.focus_profile_stories(text,text),
  public.decide_focus_mention(text,uuid,integer,boolean),public.change_focus_references(text,uuid,integer,jsonb)
  to service_role;
notify pgrst,'reload schema';
