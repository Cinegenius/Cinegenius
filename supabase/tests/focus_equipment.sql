-- Check the new kind with synthetic submissions only. No changes persist.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';

do $probe$
declare
  creator text:='tools_a_'||gen_random_uuid();
  editor text:='tools_b_'||gen_random_uuid();
  base jsonb:='{"kind":"equipment","title":"Costume workshop","intro":"On set","body":"Repairing a seam"}';
  material jsonb;
  response jsonb;
  story uuid;
  projected jsonb;
begin
  insert into public.profiles(user_id,display_name,slug)
    values(creator,'Spotlight test',substr(replace(creator,'_','-'),1,24)),
          (editor,'Test editor',substr(replace(editor,'_','-'),1,24));
  insert into public.user_settings(user_id,ghost_mode,profile_visibility) values(creator,false,'public')
    on conflict(user_id) do update set ghost_mode=false,profile_visibility='public';

  for material in select base||value from jsonb_array_elements('[
    {}, {"kinds":["equipment","self"],"sections":{"equipment":"Sewing machine"}},
    {"kind":"project","kinds":["equipment","project","funding"],"goal":500},
    {"kinds":["equipment","film"],"vimeo":"https://vimeo.com/123"}
  ]'::jsonb) loop
    response:=public.apply_focus_command(creator,false,jsonb_build_object('status','new','rights',true,'content',material));
    story:=(response->>'id')::uuid;
    if response->'content' is distinct from material or exists(select 1 from public.focus_publications(null,story,false))
      then raise exception 'Unexpected Spotlight submission or early publication'; end if;
    perform public.apply_focus_command(editor,true,jsonb_build_object('id',story,'revision',1,'status','review'));
    perform public.apply_focus_command(editor,true,jsonb_build_object('id',story,'revision',2,'status','sent'));
    perform public.apply_focus_command(creator,false,jsonb_build_object('id',story,'revision',3,'status','pending'));
    perform public.apply_focus_command(creator,false,jsonb_build_object('id',story,'revision',4,'status','ok','rights',true));
    perform public.apply_focus_command(editor,true,jsonb_build_object('id',story,'revision',5,'status','live'));
    select content into projected from public.focus_publications(null,story,false);
    if projected is distinct from material then raise exception 'Missing or changed Spotlight presentation'; end if;
  end loop;

  for material in select base||value from jsonb_array_elements('[
    {"kind":"unlisted"}, {"body":""}, {"goal":500}, {"videoFirst":true},
    {"kinds":["equipment","film"]}, {"screenplayAudience":"public"}
  ]'::jsonb) loop
    begin
      perform public.apply_focus_command(creator,false,jsonb_build_object('status','new','rights',true,'content',material));
      raise exception 'Missing Spotlight validation';
    exception when check_violation then null;
    end;
  end loop;
end $probe$;
rollback;
