import {readFileSync} from 'node:fs';
import {createMessagingDb} from '../messaging-db-fixture.mjs';
const migration=n=>readFileSync(new URL('../../supabase/migrations/'+n,import.meta.url),'utf8');
export async function createCountryAdminDb(){
 const pg=await createMessagingDb();
 await pg.exec(`alter role service_role bypassrls;
 alter table listings add title text,add type text,add description text,add city text,add image_url text,add place_country_code text default 'MX',add created_at timestamptz default now();
 alter table profiles add verified boolean default false,add place_country_code text;
 alter table companies add place_country_code text,add created_at timestamptz default now(),add updated_at timestamptz;
 create table verification_requests(id uuid primary key default gen_random_uuid(),user_id text,display_name text,status text,notes text,submitted_at timestamptz default now(),reviewed_at timestamptz,reviewed_by text);
 create table message_attachments(id uuid primary key default gen_random_uuid(),storage_path text,mime_type text,filename text,message_id uuid references messages(id));
 create table company_equipment(id uuid primary key default gen_random_uuid(),company_id uuid,name text,category text,image_url text,published boolean default false);
 create table admin_audit_log(id uuid primary key default gen_random_uuid(),actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
 create table notifications(user_id text,type text,title text,body text,href text,localization jsonb);
 insert into listings(id,user_id,published,title,type,description,city,image_url) values
 ('10000000-0000-4000-8000-000000000010','legacy-support',true,'Synthetic seaside location','location','Original description','Test City','/own-original.png'),
 ('10000000-0000-4000-8000-000000000011','legacy-support',true,'Synthetic second location','location','Original second','Test City','/own-second.png'),
 ('10000000-0000-4000-8000-000000000012','legacy-support',false,'Synthetic draft','location','Draft','Test City',null),
 ('10000000-0000-4000-8000-000000000013','legacy-support',true,'Synthetic prop','prop','Prop','Test City',null);
 create view privacy_visible_listings as select * from listings where published;`);
 for(const f of ['20261028200000_offer_moderation.sql','20261028210000_marketplace_profile_publication.sql','20261029020000_admin_review_discretion.sql','20261031150000_admin_company_review_publication.sql','20261112191000_verification_review_atomic.sql'])await pg.exec(migration(f));

 await pg.exec(migration('projects.sql'));
 await pg.exec(readFileSync(new URL('../../supabase/ghost-profiles-migration.sql',import.meta.url),'utf8'));
 await pg.exec(migration('project_drafts.sql'));
 await pg.exec(`ALTER TABLE projects ADD place_country_code text,ADD place_region_id text,ADD place_city_id text,ADD place_city_name text,ADD place_region_name text,ADD place_status text,ADD place_original text;
 CREATE TABLE project_festivals(id uuid DEFAULT gen_random_uuid(),project_id uuid REFERENCES projects(id),title text);`);
 for(const f of ['20261113190610_atomic_project_publication.sql','20261129215007_private_project_credits.sql','20261129215009_admin_project_management.sql','20261129223551_project_review_queue.sql','20261129230116_project_series_entries.sql','20261130101214_project_creation_duplicates.sql'])await pg.exec(migration(f));
 await pg.exec(`
 CREATE TABLE reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),target_type text,target_id text);
 CREATE TABLE reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),reporter_id text,target_type text,target_id text,reason text,status text DEFAULT 'pending',created_at timestamptz DEFAULT now());`);
 for (const f of ['community_board.sql','20261103170000_organizations_and_news.sql']) await pg.exec(migration(f).split('-- Keep organization media')[0]);
 await pg.exec(`ALTER TABLE community_posts ADD place_country_code text; ALTER TABLE organizations ADD place_country_code text; ALTER TABLE organization_entries ADD place_country_code text,ADD publication_authority text;`);
 for(const f of ['20261203102753_managed_services.sql','20261203104300_country_review_teams.sql','20261203144831_country_admin_workspace.sql','20261204102257_country_admin_queue_correction.sql'])await pg.exec(migration(f));
 await pg.exec('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO service_role; SET ROLE service_role');
 return pg;
}
