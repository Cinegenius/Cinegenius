-- Rollback-only access checks with synthetic accounts and references. No file
-- is uploaded and no existing submission is read or changed.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';

create function pg_temp.screenplay_check(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'SCREENPLAY_CHECK_FAILED %',label; end if;
end $$;

do $probe$
declare
  creator text:='pdf_a_'||gen_random_uuid();
  reader text:='pdf_b_'||gen_random_uuid();
  editor text:='pdf_c_'||gen_random_uuid();
  account text;
  audience text;
  link text;
  material jsonb;
  response jsonb;
  story uuid;
  viewer text;
  allowed boolean;
  projected jsonb;
  fn regprocedure;
begin
  foreach account in array array['anon','authenticated','service_role'] loop
    foreach fn in array array[
      'public.focus_publications(text,uuid,boolean)'::regprocedure,
      'public.focus_media_visible(text,text,text,boolean)'::regprocedure,
      'public.apply_focus_command(text,boolean,jsonb)'::regprocedure,
      'public.retire_focus_upload(text,text,boolean)'::regprocedure
    ] loop
      perform pg_temp.screenplay_check(has_function_privilege(account,fn,'EXECUTE')=(account='service_role'),'wrapper');
    end loop;
    perform pg_temp.screenplay_check(
      not has_function_privilege(account,'focus_private.focus_screenplay_reader(text,text)','EXECUTE') and
      not has_function_privilege(account,'focus_private.valid_focus_screenplay(jsonb,text)','EXECUTE') and
      not has_function_privilege(account,'focus_private.focus_publications(text,uuid,boolean)','EXECUTE') and
      not has_table_privilege(account,'public.focus_history','SELECT,INSERT,UPDATE,DELETE') and
      not has_table_privilege(account,'public.focus_submissions','SELECT,INSERT,UPDATE,DELETE'),
      'private SQL surface');
  end loop;
  foreach account in array array[creator,reader,editor] loop
    insert into public.profiles(user_id,display_name,slug)
      values(account,'Spotlight test',substr(replace(account,'_','-'),1,24));
    insert into public.user_settings(user_id,ghost_mode,profile_visibility) values(account,false,'public')
      on conflict(user_id) do update set ghost_mode=false,profile_visibility='public';
  end loop;
  update public.profiles set positions=array['Drehbuchautor*in'],
    crew='{"occupations":[{"departmentId":"drehbuch","roleId":"drehbuch/Drehbuchautor*in"}]}' where user_id=reader;

  foreach audience in array array['private','public','members','writers','producers','directors'] loop
    link:='/api/media/focus/'||creator||'/'||replace(gen_random_uuid()::text,'-','')||'.pdf';
    insert into public.focus_media(owner_id,reference_url,storage_path,mime_type,byte_size)
      values(creator,link,creator||'/'||replace(gen_random_uuid()::text,'-','')||'.pdf','application/pdf',4194304);
    material:=jsonb_build_object('kind','script','title','Synthetic screenplay','intro','Sample',
      'body','','screenplay',link,'screenplayAudience',audience);
    perform pg_temp.screenplay_check(not public.focus_media_visible(creator,link,editor,true),'unsubmitted file');
    response:=public.apply_focus_command(creator,false,jsonb_build_object('status','new','rights',true,'content',material));
    story:=(response->>'id')::uuid;
    perform pg_temp.screenplay_check(response->'content'=material
      and public.focus_media_visible(creator,link,editor,true)
      and not public.focus_media_visible(creator,link,null,true)
      and not public.focus_media_visible(creator,link,reader,false)
      and not exists(select 1 from public.focus_publications(null,story,false)),'editorial review');
    perform public.apply_focus_command(editor,true,jsonb_build_object('id',story,'revision',1,'status','review'));
    perform public.apply_focus_command(editor,true,jsonb_build_object('id',story,'revision',2,'status','sent'));
    perform public.apply_focus_command(creator,false,jsonb_build_object('id',story,'revision',3,'status','pending'));
    perform public.apply_focus_command(creator,false,jsonb_build_object('id',story,'revision',4,'status','ok','rights',true));
    perform pg_temp.screenplay_check(not public.focus_media_visible(creator,link,reader,false),'unreleased approval');
    perform public.apply_focus_command(editor,true,jsonb_build_object('id',story,'revision',5,'status','live'));
    foreach viewer in array array[null,reader,creator] loop
      allowed:=audience='public' or viewer is not distinct from creator
        or (viewer is not distinct from reader and audience in ('members','writers'));
      select content into projected from public.focus_publications(viewer,story,false);
      perform pg_temp.screenplay_check(projected=case when allowed then material
        else material-array['screenplay','screenplayAudience'] end,'publication '||audience);
      perform pg_temp.screenplay_check(public.focus_media_visible(creator,link,viewer,false)=allowed,'direct link '||audience);
    end loop;
    perform pg_temp.screenplay_check(public.retire_focus_upload(creator,link,false) is null,'published guard');
    perform public.apply_focus_command(creator,false,jsonb_build_object('id',story,'revision',6,'status','archive'));
    perform pg_temp.screenplay_check(not public.focus_media_visible(creator,link,editor,true)
      and not public.focus_media_visible(creator,link,reader,false)
      and not public.focus_media_visible(creator,link,null,false)
      and public.retire_focus_upload(creator,link,false) is null,'withdrawn '||audience);
  end loop;
end $probe$;
rollback;
