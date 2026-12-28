-- A stale second tab cannot bind a file after another tab removed it.
-- The submission transaction acquires the same row locks in the same order.
create function focus_private.check_draft_uploads()
returns trigger language plpgsql security definer set search_path='' as $$
declare attachment record;
begin
  for attachment in select * from focus_private.focus_upload_refs(new.draft_data)
    where url like '/api/media/focus/%' order by url loop
    perform 1 from public.focus_media m where m.reference_url=attachment.url
      and m.owner_id=new.user_id and m.mime_type=attachment.mime and m.retired_at is null for share;
    if not found then raise exception 'source_unavailable' using errcode='PT409'; end if;
  end loop;
  return new;
end $$;
revoke all on function focus_private.check_draft_uploads() from public,anon,authenticated,service_role;
create trigger focus_draft_uploads before insert or update of draft_data on public.private_form_drafts
  for each row when (new.form_key='focus:new' and new.draft_data is not null)
  execute function focus_private.check_draft_uploads();

-- Only the authenticated uploader can explicitly remove an unbound file.
-- Keep a non-readable tombstone for safe retries if Storage is unavailable.
create function focus_private.retire_focus_upload(p_owner text,p_url text,p_confirm boolean)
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
  then return null; end if;
  if p_confirm then
    if item.retired_at is null or exists (select 1 from storage.objects o where o.name=item.storage_path
      and o.bucket_id=case when item.mime_type='image/webp' then 'protected-media' else 'school-clips-v1' end)
    then return null; end if;
    delete from public.focus_media where reference_url=p_url;
  else
    update public.focus_media set retired_at=coalesce(retired_at,now()) where reference_url=p_url;
  end if;
  return item.storage_path;
end $$;
create function public.retire_focus_upload(p_owner text,p_url text,p_confirm boolean)
returns text language sql security invoker set search_path='' as $$
  select focus_private.retire_focus_upload(p_owner,p_url,p_confirm);
$$;
revoke all on function focus_private.retire_focus_upload(text,text,boolean),public.retire_focus_upload(text,text,boolean)
  from public,anon,authenticated,service_role;
grant execute on function focus_private.retire_focus_upload(text,text,boolean),public.retire_focus_upload(text,text,boolean)
  to service_role;
