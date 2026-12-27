-- Operator-only step inside an explicit transaction. Run after private upload
-- and byte verification, BEFORE retiring any public object. This does not
-- install a persistent RPC, grant rights, touch Storage or remove originals.
-- Caller passes independently pinned object identity, version and digest.
create or replace function pg_temp.bind_reviewed_project_poster(
  target uuid, archive_id uuid, owner_key text, original_id uuid, original_version text,
  old_path text, old_url text, new_path text, digest_hex text, byte_count bigint
) returns boolean language plpgsql security invoker set search_path = pg_catalog,public,pg_temp as $body$
declare
  parent public.projects;
  archive public.project_drafts;
  bound public.media_assets;
  new_url text := '/api/media/' || new_path;
begin
  if num_nulls(target,archive_id,owner_key,original_id,original_version,old_path,old_url,new_path,digest_hex,byte_count) <> 0
    or owner_key !~ '^[a-zA-Z0-9_-]{1,128}$' or old_path !~ '^[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+$'
    or split_part(old_path,'/',1) <> owner_key or split_part(new_path,'/',1) <> owner_key
    or new_path !~ '^[a-zA-Z0-9_-]+/[a-f0-9]{32}\.jpg$' or old_path=new_path
    or old_url !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/listing-images/'
    or split_part(old_url,'/listing-images/',2) <> old_path
    or digest_hex !~ '^[0-9a-f]{64}$' or byte_count not between 1 and 4194304 then
    raise exception 'Invalid reviewed poster';
  end if;
  select * into strict parent from public.projects where id=target for update;
  select * into strict archive from public.project_drafts where id=archive_id for update;
  if parent.created_by is distinct from owner_key or archive.user_id is distinct from owner_key
    or archive.published_project_id is distinct from target or parent.poster_url is distinct from old_url
    or archive.draft_data->>'poster_url' is distinct from old_url
    or parent.metadata->'media_rights' is not null or public.project_media_has_rights(to_jsonb(parent),old_url)
    or exists (select from public.projects p where p.id<>target and p.poster_url=old_url)
    or exists (select from public.project_drafts d where d.id<>archive_id and d.draft_data->>'poster_url'=old_url)
    or position(old_url in (to_jsonb(parent)-'poster_url')::text)>0
    or position(old_url in (archive.draft_data-'poster_url')::text)>0 then
    raise exception 'Project, draft or rights changed';
  end if;
  if not exists(select from storage.objects o where o.bucket_id='listing-images' and o.id=original_id
      and o.name=old_path and o.version::text=original_version and (o.metadata->>'size')::bigint=byte_count
      and o.metadata->>'mimetype'='image/jpeg')
    or not exists(select from storage.objects o join storage.buckets b on b.id=o.bucket_id
      where o.bucket_id='protected-media' and b.public is false and o.name=new_path
      and (o.metadata->>'size')::bigint=byte_count and o.metadata->>'mimetype'='image/jpeg') then
    raise exception 'Storage version or private copy not confirmed';
  end if;
  insert into public.media_assets(storage_path,reference_url,owner_user_id,mime_type,legacy_bucket,legacy_path,
      legacy_reference,legacy_sha256,content_sha256)
    values(new_path,new_url,owner_key,'image/jpeg','listing-images',old_path,old_url,digest_hex,digest_hex);
  -- The first binding is the existing project. Never make the archived draft
  -- the source, and never create or extend a publication licence.
  update public.projects set poster_url=new_url where id=target;
  update public.project_drafts set draft_data=jsonb_set(draft_data,'{poster_url}',to_jsonb(new_url),false) where id=archive_id;
  select * into strict bound from public.media_assets where storage_path=new_path;
  if bound.source_type is distinct from 'project' or bound.source_id is distinct from target::text
     or not exists(select from public.projects p where p.id=target and p.poster_url=new_url
         and p.metadata is not distinct from parent.metadata and p.created_by=owner_key)
     or not exists(select from public.project_drafts d where d.id=archive_id and d.published_project_id=target
         and d.user_id=owner_key and d.draft_data=jsonb_set(archive.draft_data,'{poster_url}',to_jsonb(new_url),false))
     or exists(select from public.readable_media_asset(new_path,null))
     or not exists(select from public.readable_media_asset(new_path,owner_key)) then
    raise exception 'Project binding or read permissions not confirmed';
  end if;
  return true;
end $body$;
