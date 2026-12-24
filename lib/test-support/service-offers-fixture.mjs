import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createTeamErasureDb} from '../team-file-erasure-base-fixture.mjs';
const root=process.cwd(),sql=n=>readFileSync(resolve(root,'supabase/migrations',n),'utf8');
export async function createServiceOffersDb({accessFix=true}={}){
 const h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:resolve(root,'supabase/migrations/20261125165142_account_erasure_requests.sql'),teamFilesMigrationPath:resolve(root,'supabase/migrations/20261126084543_workspace_team_files.sql'),expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 const pg=h.pg;
 try{
 // The legacy images column coexists with the primary and extra photo fields.
 // Omitting it hides PL/pgSQL name collisions in the offer save command.
 await pg.exec(`alter role service_role bypassrls;
 alter table listings add title text,add type text,add description text,add city text,add image_url text,add extra_images text[],add images text[],add metadata jsonb,add price numeric NOT NULL default 0,add category text,
 add place_country_code text,add place_region_id text,add place_city_id text,add place_city_name text,add place_region_name text,add place_status text default 'pending',add created_at timestamptz default now();
 alter table profiles add verified boolean default false,add place_country_code text;
 alter table companies add place_country_code text,add created_at timestamptz default now(),add updated_at timestamptz;
 create table verification_requests(id uuid primary key default gen_random_uuid(),user_id text,display_name text,status text,notes text,submitted_at timestamptz default now(),reviewed_at timestamptz,reviewed_by text);
 create table company_equipment(id uuid primary key default gen_random_uuid(),company_id uuid,name text,category text,image_url text,published boolean default false);
 create table admin_audit_log(actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
 create table notifications(user_id text,type text,title text,body text,href text,localization jsonb);
 create view privacy_visible_listings as select * from listings where published;`);
 for(const f of ['20261028200000_offer_moderation.sql','20261028210000_marketplace_profile_publication.sql','20261029020000_admin_review_discretion.sql','20261031150000_admin_company_review_publication.sql','20261112191000_verification_review_atomic.sql','20261110120000_listing_freshness.sql','20261203102753_managed_services.sql','20261203104300_country_review_teams.sql'])await pg.exec(sql(f));
 for(const f of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql','20261202160054_workspace_team_editable_documents.sql','20261203085421_workspace_team_permanent_delete.sql','20261203104132_workspace_team_layout.sql','20261204002241_team_working_documents.sql','20261204002242_account_active_cleanup.sql','20261204002243_restore_acceptance_fence.sql','20261204002244_restore_quarantine_gate.sql'])await pg.exec(sql(f));
 // Fixture migrations above add offer columns after the base account harness;
 // reproduce its discovery for these exact real columns as in production.
 await pg.exec(`DO $$ DECLARE r record;fields text[];args text;BEGIN
 FOR r IN SELECT oid,relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN('listings','offer_moderation_events','listing_freshness_events') LOOP
 SELECT array_agg(attname::text ORDER BY attname),string_agg(quote_literal(attname),',' ORDER BY attname) INTO fields,args FROM pg_attribute WHERE attrelid=r.oid AND attnum>0 AND NOT attisdropped AND attname IN('user_id','last_editor_id','submitted_by','reviewed_by','actor_user_id');
 INSERT INTO account_erasure_private.guarded_tables VALUES('public',r.relname,fields) ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields;
 EXECUTE format('DROP TRIGGER IF EXISTS account_erasure_activity ON public.%I',r.relname);
 EXECUTE format('CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard(%s)',r.relname,args);
 END LOOP;END $$;`);
 await pg.exec(sql('20261204110300_service_offer_workspace.sql'));
 if(accessFix){
  await pg.exec(sql('20261204161646_service_access_busy.sql'));
  await pg.exec(sql('20261224132000_service_offer_gallery.sql'));
 }
 await pg.exec('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO service_role');
 return h;
 }catch(e){await h.close();throw e;}
}
