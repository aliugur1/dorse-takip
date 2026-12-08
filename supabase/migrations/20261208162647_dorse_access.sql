-- The view breaks the workshop/member RLS dependency cycle. Only stored policies
-- can resolve it for authenticated users, who have no USAGE on dorse_private.
create view dorse_private.oturum_uyesi with (security_barrier = true) as
select u.id, u.atolye_id, u.rol, u.uzmanlik
from public.uye u
join public.atolye a on a.id = u.atolye_id
join auth.users au on au.id = u.user_id
where u.user_id = (select auth.uid()) and u.aktif
  and au.is_anonymous = (a.demo_bitis is not null)
  and (a.demo_bitis is null or a.demo_bitis > statement_timestamp());

revoke all on public.atolye, public.uye, public.musteri, public.siparis,
  public.is_kaydi, public.hata_kaydi, public.olay from public, anon, authenticated, service_role;
revoke all on sequence public.siparis_no_seq from public, anon, authenticated, service_role;
revoke all on all tables in schema dorse_private from public, anon, authenticated, service_role;
revoke execute on all functions in schema dorse_private from public, anon, authenticated, service_role;

grant select on public.atolye, public.uye, public.musteri, public.siparis,
  public.is_kaydi, public.hata_kaydi, public.olay to authenticated;
grant select on dorse_private.oturum_uyesi to authenticated;

create policy atolye_okuma on public.atolye for select to authenticated
using (id in (select atolye_id from dorse_private.oturum_uyesi));

create policy uye_okuma on public.uye for select to authenticated
using (id = (select id from dorse_private.oturum_uyesi));

create policy musteri_okuma on public.musteri for select to authenticated
using (atolye_id in (select atolye_id from dorse_private.oturum_uyesi where rol = 'patron'));

create policy siparis_okuma on public.siparis for select to authenticated
using (exists (
  select 1 from dorse_private.oturum_uyesi u
  where u.atolye_id = siparis.atolye_id
    and (u.rol = 'patron'
      or (u.rol = 'usta' and u.uzmanlik = siparis.bekleyen_uzmanlik)
      or (u.rol = 'kontrolcu' and siparis.istasyon = 'son_kontrol'))
));

create policy is_kaydi_okuma on public.is_kaydi for select to authenticated
using (exists (
  select 1 from public.siparis s
  where s.atolye_id = is_kaydi.atolye_id and s.id = is_kaydi.siparis_id
    and ((select rol from dorse_private.oturum_uyesi) = 'patron'
      or (is_kaydi.bitis is null and is_kaydi.istasyon = s.istasyon))
));

create policy hata_kaydi_okuma on public.hata_kaydi for select to authenticated
using (exists (
  select 1 from public.siparis s
  where s.atolye_id = hata_kaydi.atolye_id and s.id = hata_kaydi.siparis_id
    and ((select rol from dorse_private.oturum_uyesi) = 'patron'
      or hata_kaydi.hedef_istasyon = s.istasyon)
));

create policy olay_okuma on public.olay for select to authenticated
using (atolye_id in (select atolye_id from dorse_private.oturum_uyesi where rol = 'patron'));

-- An administrator provisions the password outside the migration.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'dorse_server') then
    create role dorse_server login noinherit;
  end if;
end;
$$;
grant usage on schema dorse_private to dorse_server;
revoke all on public.atolye, public.uye, public.musteri, public.siparis,
  public.is_kaydi, public.hata_kaydi, public.olay from dorse_server;
revoke all on sequence public.siparis_no_seq from dorse_server;
revoke all on all tables in schema dorse_private from dorse_server;
