drop policy uye_okuma on public.uye;
create policy uye_okuma on public.uye for select to authenticated
using (
  id = (select id from dorse_private.oturum_uyesi)
  or atolye_id in (select atolye_id from dorse_private.oturum_uyesi where rol = 'patron')
);

create table dorse_private.istek_sayaci (
  islem text not null,
  dakika timestamptz not null,
  anahtar text not null,
  adet integer not null,
  primary key (islem, dakika, anahtar)
);
revoke all on dorse_private.istek_sayaci from public, anon, authenticated, service_role, dorse_server;

create function dorse_private.istek_izni(p_islem text, p_ip inet, p_user_id uuid default null)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_dakika timestamptz := date_trunc('minute', statement_timestamp());
  v_anahtar text;
  v_adet integer;
  v_toplam integer;
  v_ip_siniri integer;
  v_kullanici_siniri integer;
begin
  case p_islem
    when 'takip' then v_toplam := 300; v_ip_siniri := 30;
    when 'eslestirme' then v_toplam := 120; v_ip_siniri := 20; v_kullanici_siniri := 5;
    when 'demo' then v_toplam := 60; v_ip_siniri := 10;
    else raise exception 'islem_gecersiz';
  end case;

  -- Count the narrowest limit first, so that rejected callers never use up the
  -- shared budget. Every transaction locks IP, then user, then total.
  -- Coalesce IPv4-mapped IPv6 and group IPv6 privacy addresses by /64.
  v_anahtar := 'ip:' || coalesce(case
    when p_ip <<= '::ffff:0:0/96'::inet then host('0.0.0.0'::inet + (p_ip - '::ffff:0:0'::inet))
    when family(p_ip) = 6 then host(network(set_masklen(p_ip, 64)))
    else host(p_ip)
  end, 'yerel');
  insert into dorse_private.istek_sayaci as s values (p_islem, v_dakika, v_anahtar, 1)
  on conflict (islem, dakika, anahtar) do update set adet = least(s.adet + 1, v_ip_siniri + 1)
  returning adet into v_adet;
  if v_adet > v_ip_siniri then return false; end if;

  if v_kullanici_siniri is not null and p_user_id is not null then
    insert into dorse_private.istek_sayaci as s values (p_islem, v_dakika, 'uye:' || p_user_id, 1)
    on conflict (islem, dakika, anahtar) do update set adet = least(s.adet + 1, v_kullanici_siniri + 1)
    returning adet into v_adet;
    if v_adet > v_kullanici_siniri then return false; end if;
  end if;

  insert into dorse_private.istek_sayaci as s values (p_islem, v_dakika, 'toplam', 1)
  on conflict (islem, dakika, anahtar) do update set adet = least(s.adet + 1, v_toplam + 1)
  returning adet into v_adet;
  if v_adet = 1 then
    delete from dorse_private.istek_sayaci where islem = p_islem and dakika < v_dakika - interval '2 minutes';
  end if;
  return v_adet <= v_toplam;
end;
$$;

revoke execute on function dorse_private.istek_izni(text, inet, uuid)
  from public, anon, authenticated, service_role, dorse_server;
grant execute on function dorse_private.istek_izni(text, inet, uuid) to dorse_server;
