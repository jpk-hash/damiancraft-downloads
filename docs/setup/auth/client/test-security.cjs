const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),assert=require('assert/strict');
(async()=>{const db=new PGlite();const R=require('path').resolve(__dirname,'..')+'/';
await db.exec(`create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;insert into auth.users values('00000000-0000-0000-0000-000000000001','first@example.invalid',now()),('00000000-0000-0000-0000-000000000002','owner@example.invalid',now()),('00000000-0000-0000-0000-000000000003','unverified@example.invalid',null);`);
await db.exec(fs.readFileSync(R+'001-owner-auth.sql','utf8'));
const become=async(role,id='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role)};
const scalar=async(sql)=>(await db.query(sql)).rows[0].value;
const denied=async(sql)=>{try{await db.query(sql);assert.fail('Expected denial')}catch(e){assert.equal(e.code,'42501')}};
await become('authenticated','00000000-0000-0000-0000-000000000001');assert.equal(await scalar('select public.is_portal_admin() as value'),false,'first signup is not admin');await denied('select public.portal_admin_overview()');
await become('postgres');await db.exec(fs.readFileSync(R+'002-bind-owner.sql','utf8').replace('OWNER_VERIFIED_EMAIL','owner@example.invalid'));
await become('authenticated','00000000-0000-0000-0000-000000000001');assert.equal(await scalar('select public.is_portal_admin() as value'),false);await db.query("select set_config('request.jwt.claims', $1,false)",[JSON.stringify({user_metadata:{admin:true,role:'admin'}})]);assert.equal(await scalar('select public.is_portal_admin() as value'),false,'metadata cannot grant admin');
await denied("insert into webgames_private.portal_owner values(true,'00000000-0000-0000-0000-000000000001')");await denied("update webgames_private.portal_owner set user_id='00000000-0000-0000-0000-000000000001'");await denied('select * from webgames_private.portal_owner');await denied('select public.portal_admin_overview()');
await become('anon');await denied('select public.is_portal_admin()');await denied('select public.portal_admin_overview()');
await become('authenticated','00000000-0000-0000-0000-000000000002');assert.equal(await scalar('select public.is_portal_admin() as value'),true);const stats=await scalar('select public.portal_admin_overview() as value');assert.deepEqual(stats,{registered_accounts:3,verified_accounts:2});await denied("update webgames_private.portal_owner set user_id='00000000-0000-0000-0000-000000000001'");
await become('postgres');try{await db.query("insert into webgames_private.portal_owner values(false,'00000000-0000-0000-0000-000000000003')");assert.fail()}catch(e){assert.equal(e.code,'23514','cannot create a second owner slot')}
await db.query("update webgames_private.portal_owner set user_id='00000000-0000-0000-0000-000000000003'");await become('authenticated','00000000-0000-0000-0000-000000000003');assert.equal(await scalar('select public.is_portal_admin() as value'),false,'unconfirmed email cannot administer');await denied('select public.portal_admin_overview()');
await become('postgres');await db.query("update webgames_private.portal_owner set user_id='00000000-0000-0000-0000-000000000002'");try{await db.exec(fs.readFileSync(R+'002-bind-owner.sql','utf8').replace('OWNER_VERIFIED_EMAIL','first@example.invalid'));assert.fail()}catch(e){assert.match(e.message,/already bound/);await db.exec('rollback')}
await become('postgres');
await db.exec("delete from webgames_private.portal_owner; delete from webgames_private.portal_owner_reservation; update auth.users set email_confirmed_at=null where id='00000000-0000-0000-0000-000000000002';");
await db.exec(fs.readFileSync(R+'002-bind-owner.sql','utf8').replace('OWNER_VERIFIED_EMAIL','owner@example.invalid'));
await become('authenticated','00000000-0000-0000-0000-000000000002');
assert.equal(await scalar('select public.is_portal_admin() as value'),false,'reservation alone grants no admin rights');
await denied('select * from webgames_private.portal_owner_reservation');
await become('postgres');await db.exec("update auth.users set email_confirmed_at=now() where id='00000000-0000-0000-0000-000000000002'");
await become('authenticated','00000000-0000-0000-0000-000000000002');
assert.equal(await scalar('select public.is_portal_admin() as value'),true,'confirmed reserved email binds owner automatically');
await become('postgres');await db.exec("update auth.users set email='owner@example.invalid',email_confirmed_at=now() where id='00000000-0000-0000-0000-000000000003'");
await become('authenticated','00000000-0000-0000-0000-000000000003');
assert.equal(await scalar('select public.is_portal_admin() as value'),false,'later confirmation cannot steal a bound owner UUID');
console.log('PASS PostgreSQL security: no first-user admin, owner-only access, metadata forgery blocked, owner changes blocked, anon denied, unique owner, verified email required, reserved-email activation, no silent owner takeover');await db.close();})().catch(e=>{console.error(e);process.exit(1)});
