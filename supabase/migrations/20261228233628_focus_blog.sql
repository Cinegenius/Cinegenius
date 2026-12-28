-- A member submits an immutable text. Only a separate moderator can make it public.
-- There are no direct table grants, even to the server role. Clerk and the additional
-- admin session are verified by the API before it supplies the actor and scope.
create table public.focus_blog_entries (
  id uuid primary key default gen_random_uuid(),
  spotlight_id uuid not null references public.focus_submissions(id) on delete cascade,
  owner_id text not null references public.profiles(user_id) on delete cascade,
  post_id uuid,
  kind text not null check (kind in ('update','story','screenplay','reply')),
  title text not null,
  body text not null check (body ~ '[^[:space:]]'
    and char_length(body)<=case when kind='reply' then 2000 else 60000 end),
  status text not null default 'pending' check (status in ('pending','live','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check ((status='live')=(published_at is not null)),
  check ((kind='reply')=(post_id is not null)),
  check (case when kind='reply' then title=''
    else char_length(title)<=140 and title ~ '[^[:space:]]' end),
  check (post_id is distinct from id),
  unique (id,spotlight_id),
  foreign key (post_id,spotlight_id) references public.focus_blog_entries(id,spotlight_id) on delete cascade
);
alter table public.focus_blog_entries enable row level security;
revoke all on public.focus_blog_entries from public,anon,authenticated,service_role;
create index focus_blog_roots on public.focus_blog_entries(spotlight_id,coalesce(published_at,created_at),id)
  where post_id is null;
create index focus_blog_replies on public.focus_blog_entries(post_id,spotlight_id) where post_id is not null;
create index focus_blog_mine on public.focus_blog_entries(owner_id,created_at desc,id);
create index focus_blog_review on public.focus_blog_entries((status='pending') desc,created_at desc,id)
  where status in ('pending','live');

create function focus_private.focus_blog(
  p_viewer text,p_spotlight uuid,p_scope text,p_offset integer,p_post uuid,p_oldest boolean
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  presenter text;
  can_reply boolean := false;
  page_ids uuid[];
  page_size integer := case when p_scope='thread' then 25 else 10 end;
  more_replies boolean;
  entries jsonb;
begin
  if p_scope is null or p_scope not in ('thread','admin','mine')
    or p_offset is null or p_offset<0 or p_oldest is null
    or (p_scope='thread')<>(p_spotlight is not null)
    or (p_scope<>'thread' and p_post is not null)
    then raise exception 'invalid' using errcode='PT422'; end if;

  if p_scope='thread' then
    -- Re-evaluate the exact same Spotlight publication, source and block checks
    -- on every read. An old link cannot restore a withdrawn presentation.
    select s.owner_id into presenter from public.focus_submissions s
      join focus_private.focus_publications(p_viewer,p_spotlight,false) pub on pub.id=s.id;
    if not found then raise exception 'forbidden' using errcode='PT403'; end if;
    can_reply := p_viewer is not null and focus_private.focus_profile_public(p_viewer);
    page_ids := array(
      select b.id from public.focus_blog_entries b
      where b.spotlight_id=p_spotlight and b.post_id is null and b.owner_id=presenter
        and (p_post is null or b.id=p_post)
        and (b.status='live' or (b.owner_id=p_viewer and b.status in ('pending','rejected')))
      order by case when p_oldest then coalesce(b.published_at,b.created_at) end,
        case when not p_oldest then coalesce(b.published_at,b.created_at) end desc,b.id
      limit (page_size+1) offset (case when p_post is null then p_offset else 0 end)
    );
  else
    if nullif(trim(p_viewer),'') is null then raise exception 'forbidden' using errcode='PT403'; end if;
    page_ids := array(
      select b.id from public.focus_blog_entries b
      where (p_scope='admin' and b.status in ('pending','live'))
        or (p_scope='mine' and b.owner_id=p_viewer and b.status in ('pending','live','rejected'))
      order by (b.status='pending') desc,b.created_at desc,b.id
      limit (page_size+1) offset p_offset
    );
  end if;

  -- Page by roots, not by individual messages. The three relationships between
  -- presenter, commenter and reader are independent. Never include a private
  -- presentation's title in another member's personal reply history.
  -- Keep previews short. Even a screenplay with a large discussion has bounded
  -- responses: 25 excerpts, 10 complete desk entries, or one text with 100 replies.
  with visible_replies as materialized (
    select r.id,r.post_id,coalesce(r.published_at,r.created_at) as reply_date
    from public.focus_blog_entries r
    where p_scope='thread' and r.spotlight_id=p_spotlight
      and r.post_id=any(page_ids[1:page_size])
      and (r.status='live' or (r.owner_id=p_viewer and r.status in ('pending','rejected')))
      and focus_private.focus_profile_public(r.owner_id)
      and not exists (select 1 from public.blocks x where
        (x.blocker_id=r.owner_id and x.blocked_id in (p_viewer,presenter))
        or (x.blocked_id=r.owner_id and x.blocker_id in (p_viewer,presenter)))
  ), reply_page as (
    select id,reply_date from visible_replies where p_post is not null
    order by reply_date,id limit 101 offset p_offset
  ), page as (
    select id,position from unnest(page_ids[1:page_size]) with ordinality as roots(id,position)
    union all
    (select id,2::bigint from reply_page order by reply_date,id limit 100)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',b.id,'spotlightId',b.spotlight_id,
    'spotlightTitle',case when p_scope='mine' and s.owner_id<>p_viewer then
      coalesce((select pub.content->>'title' from focus_private.focus_publications(p_viewer,s.id,false) pub),'')
      else s.content->>'title' end,
    'postId',b.post_id,'kind',b.kind,'title',b.title,'replyCount',coalesce(counts.replies,0),
    'body',case when p_scope='thread' and p_post is null then left(b.body,320) else b.body end,
    'author',coalesce(p.display_name,''),'slug',coalesce(p.slug,''),'status',b.status,
    'mine',coalesce(b.owner_id=p_viewer,false),'createdAt',b.created_at,'publishedAt',b.published_at
  ) order by page.position,b.post_id is not null,coalesce(b.published_at,b.created_at),b.id),'[]'::jsonb)
    ,(select count(*)>100 from reply_page)
  into entries,more_replies
  from page
  join public.focus_blog_entries b on b.id=page.id
  left join (select post_id,count(*) as replies from visible_replies group by post_id) counts on counts.post_id=b.id
  join public.focus_submissions s on s.id=b.spotlight_id
  join public.profiles p on p.user_id=b.owner_id;

  return jsonb_build_object('canPost',coalesce(presenter=p_viewer,false),'canReply',can_reply,
    'hasMore',case when p_post is null then cardinality(page_ids)>page_size else more_replies end,
    'entries',entries);
end $$;

create function focus_private.apply_focus_blog(p_actor text,p_editor boolean,p_command jsonb)
returns jsonb language plpgsql security definer set search_path='' set lock_timeout='2s' as $$
declare
  operation text := p_command->>'action';
  entry public.focus_blog_entries;
  presenter text;
  prior text;
  duplicate uuid;
begin
  if nullif(trim(p_actor),'') is null or p_editor is null or operation is null
    or jsonb_typeof(p_command)<>'object'
    or operation not in ('submit','approve','reject','withdraw','unpublish')
    then raise exception 'invalid' using errcode='PT422'; end if;
  if p_editor<>(operation in ('approve','reject','unpublish'))
    then raise exception 'forbidden' using errcode='PT403'; end if;

  if operation='submit' then
    if p_command-'action'-'kind'-'title'-'body'-'spotlightId'-'postId'-'rights'<>'{}'::jsonb
      or p_command->'rights' is distinct from 'true'::jsonb
      or jsonb_typeof(p_command->'body') is distinct from 'string'
      or jsonb_typeof(p_command->'title') is distinct from 'string'
      or p_command->>'kind' is null or p_command->>'kind' not in ('update','story','screenplay','reply')
      or p_command->>'spotlightId' is null
      or (p_command->>'kind'='reply')<>(p_command ? 'postId')
      or (p_command ? 'postId' and p_command->>'postId' is null)
      then raise exception 'invalid' using errcode='PT422'; end if;
    entry.owner_id := p_actor;
    entry.spotlight_id := (p_command->>'spotlightId')::uuid;
    entry.post_id := (p_command->>'postId')::uuid;
    entry.kind := p_command->>'kind';
    entry.title := p_command->>'title';
    entry.body := p_command->>'body';
    -- Concurrent retries from the same account share a submission.
    perform 1 from public.profiles p where p.user_id=p_actor for no key update;
    if not found then raise exception 'profile_required' using errcode='PT422'; end if;
  else
    if p_command-'action'-'id'<>'{}'::jsonb or p_command->>'id' is null
      then raise exception 'invalid' using errcode='PT422'; end if;
    select b.* into entry from public.focus_blog_entries b
      where b.id=(p_command->>'id')::uuid and (p_editor or b.owner_id=p_actor)
      for update;
    if not found or (p_editor and entry.owner_id=p_actor)
      then raise exception 'forbidden' using errcode='PT403'; end if;
    prior := entry.status;
    if not ((operation in ('approve','reject') and prior='pending')
      or (operation='unpublish' and prior='live')
      or (operation='withdraw' and prior in ('pending','live','rejected')))
      then raise exception 'conflict' using errcode='PT409'; end if;
  end if;

  -- A hidden parent must never prevent rejection or withdrawal. Approval repeats
  -- the original member's eligibility checks even when initiated by an editor.
  if operation in ('submit','approve') then
    select s.owner_id into presenter from public.focus_submissions s
      where s.id=entry.spotlight_id for share;
    if not found or not exists (
        select 1 from focus_private.focus_publications(entry.owner_id,entry.spotlight_id,false))
      or not focus_private.focus_profile_public(entry.owner_id)
      or (entry.post_id is null and presenter<>entry.owner_id)
      then raise exception 'forbidden' using errcode='PT403'; end if;
    if entry.post_id is not null then
      perform 1 from public.focus_blog_entries b
        where b.id=entry.post_id and b.spotlight_id=entry.spotlight_id and b.owner_id=presenter
          and b.post_id is null and b.status='live' for share;
      if not found then raise exception 'forbidden' using errcode='PT403'; end if;
    end if;
  end if;

  if operation='submit' then
    select b.id into duplicate from public.focus_blog_entries b
      where b.owner_id=p_actor and b.spotlight_id=entry.spotlight_id
        and b.post_id is not distinct from entry.post_id and b.kind=entry.kind
        and b.status in ('pending','live') and b.created_at>now()-interval '10 minutes'
        and b.title=entry.title and b.body=entry.body
      order by b.created_at desc limit 1;
    if found then return jsonb_build_object('id',duplicate); end if;
    insert into public.focus_blog_entries(spotlight_id,owner_id,post_id,kind,title,body)
      values(entry.spotlight_id,p_actor,entry.post_id,entry.kind,entry.title,entry.body)
      returning id into entry.id;
  else
    update public.focus_blog_entries b set
      status=case operation when 'approve' then 'live' when 'reject' then 'rejected' else 'withdrawn' end,
      published_at=case when operation='approve' then now() end
      where b.id=entry.id;
    if p_editor then
      insert into public.admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome,metadata)
        values(p_actor,'focus.blog.'||operation,'focus_blog_entry',entry.id::text,
          'Spotlight blog review','succeeded',jsonb_build_object('previous',prior));
    end if;
  end if;
  return jsonb_build_object('id',entry.id);
exception when invalid_text_representation or check_violation then
  raise exception 'invalid' using errcode='PT422';
end $$;

-- No browser has permission to supply actor, scope or moderation status directly.
create function public.focus_blog(
  p_viewer text,p_spotlight uuid,p_scope text,p_offset integer default 0,
  p_post uuid default null,p_oldest boolean default false
) returns jsonb language sql stable security invoker set search_path='' as $$
  select focus_private.focus_blog(p_viewer,p_spotlight,p_scope,p_offset,p_post,p_oldest);
$$;
create function public.apply_focus_blog(p_actor text,p_editor boolean,p_command jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select focus_private.apply_focus_blog(p_actor,p_editor,p_command);
$$;

revoke all on function focus_private.focus_blog(text,uuid,text,integer,uuid,boolean),
  public.focus_blog(text,uuid,text,integer,uuid,boolean),
  focus_private.apply_focus_blog(text,boolean,jsonb), public.apply_focus_blog(text,boolean,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function focus_private.focus_blog(text,uuid,text,integer,uuid,boolean),
  public.focus_blog(text,uuid,text,integer,uuid,boolean),
  focus_private.apply_focus_blog(text,boolean,jsonb), public.apply_focus_blog(text,boolean,jsonb)
  to service_role;
notify pgrst,'reload schema';
