create function dorse_private.suresi_dolan_demolari_temizle()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_atolye uuid;
  v_adaylar uuid[];
begin
  -- Bound the work of each opening; concurrent openings can handle other rows.
  for v_atolye in select id from public.atolye
    where demo_bitis <= statement_timestamp() order by demo_bitis, id limit 100 for update skip locked
  loop
    perform dorse_private.demo_verisini_sil(v_atolye);
    delete from public.uye where atolye_id = v_atolye;
    delete from public.atolye where id = v_atolye;
  end loop;

  -- FK checks on new memberships take a key-share lock on the Auth row.
  -- Recheck membership in a fresh snapshot after locking candidate accounts.
  select array_agg(c.id) into v_adaylar from (
    select au.id from auth.users au
    where au.is_anonymous and au.created_at <= statement_timestamp() - interval '24 hours'
      and not exists (select 1 from public.uye u where u.user_id = au.id)
    order by au.created_at, au.id limit 1000 for update of au skip locked
  ) c;
  delete from auth.users au where au.id = any(v_adaylar) and au.is_anonymous
    and not exists (select 1 from public.uye u where u.user_id = au.id);
end;
$$;

alter function dorse_private.demo_ac(uuid, bytea) rename to demo_hazirla;
create function dorse_private.demo_ac(p_user_id uuid, p_kod_ozeti bytea default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_sonuc jsonb;
begin
  -- Keep the opening account alive until its membership has been committed.
  perform 1 from auth.users where id = p_user_id and is_anonymous for key share;
  if not found then raise exception 'yetki_yok'; end if;
  v_sonuc := dorse_private.demo_hazirla(p_user_id, p_kod_ozeti);
  if p_kod_ozeti is null then
    perform dorse_private.suresi_dolan_demolari_temizle();
  end if;
  return v_sonuc;
end;
$$;

revoke execute on function dorse_private.suresi_dolan_demolari_temizle(),
  dorse_private.demo_hazirla(uuid, bytea), dorse_private.demo_ac(uuid, bytea)
  from public, anon, authenticated, service_role, dorse_server;
grant execute on function dorse_private.suresi_dolan_demolari_temizle(),
  dorse_private.demo_ac(uuid, bytea) to dorse_server;
