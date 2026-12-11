create function dorse_private.demo_rol_degistir(
  p_user_id uuid, p_demo_nesli integer, p_rol public.uye_rolu, p_uzmanlik public.uzmanlik
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uye public.uye;
  v_atolye public.atolye;
begin
  v_uye := dorse_private.kilitli_uye(p_user_id);
  select * into strict v_atolye from public.atolye where id = v_uye.atolye_id;
  if v_atolye.demo_bitis is null or v_uye.rol = 'patron'
    or p_rol is null or p_rol not in ('usta', 'kontrolcu')
    or (p_rol = 'usta') <> (p_uzmanlik is not null) then
    raise exception 'yetki_yok';
  end if;
  if p_demo_nesli is distinct from v_atolye.demo_nesli then
    raise exception 'demo_nesli_uyusmuyor';
  end if;
  update public.uye set rol = p_rol, uzmanlik = p_uzmanlik where id = v_uye.id;
  return jsonb_build_object('atolye_id', v_atolye.id, 'uye_id', v_uye.id, 'demo_nesli', v_atolye.demo_nesli);
end;
$$;

revoke execute on function dorse_private.demo_rol_degistir(uuid, integer, public.uye_rolu, public.uzmanlik)
  from public, anon, authenticated, service_role;
grant execute on function dorse_private.demo_rol_degistir(uuid, integer, public.uye_rolu, public.uzmanlik)
  to dorse_server;
