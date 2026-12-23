-- Keep the database-side soundtrack URL validation aligned with the Worker.
-- Use [.] so the regular expression matches a literal dot under PostgreSQL ARE rules.

create or replace function public.admin_set_order_music(
 p_order_id uuid, p_music_status text, p_audio_url text default null, p_audio_title text default null
) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_url text := nullif(trim(p_audio_url),''); v_title text := nullif(trim(p_audio_title),'');
begin
 if not public.is_kitakanikah_admin() then raise exception 'Akses administrator ditolak'; end if;
 if p_music_status not in ('approved','rejected','pending_review','none') then raise exception 'Status musik tidak valid'; end if;
 if p_music_status='approved' then
  if v_url is null or length(v_url)>1000 or v_url !~* '^https://[^[:space:]]+[.](mp3|m4a|ogg|wav)([?].*)?$' then
   raise exception 'Gunakan URL HTTPS langsung ke file audio MP3, M4A, OGG, atau WAV.';
  end if;
  if v_title is null or length(v_title)>160 then raise exception 'Judul audio wajib diisi (maksimal 160 karakter).'; end if;
 end if;
 update public.invitation_orders set music_status=p_music_status,
  approved_music_url=case when p_music_status='approved' then v_url else null end,
  approved_music_title=case when p_music_status='approved' then v_title else null end,
  updated_at=now() where id=p_order_id;
 return found;
end;
$$;

create or replace function public.admin_upsert_music_catalog(
 p_id uuid, p_title text, p_description text, p_preview_kind text,
 p_preview_audio_url text, p_sort_order integer, p_active boolean
) returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_id uuid; v_url text := nullif(btrim(coalesce(p_preview_audio_url,'')),'');
begin
 if not public.is_kitakanikah_admin() then raise exception 'Akses administrator ditolak'; end if;
 if p_title is null or length(btrim(p_title)) not between 1 and 120 then raise exception 'Judul musik wajib diisi (maksimal 120 karakter)'; end if;
 if p_description is not null and length(p_description)>500 then raise exception 'Deskripsi terlalu panjang'; end if;
 if p_preview_kind not in ('synth','audio') then raise exception 'Jenis pratinjau tidak valid'; end if;
 if p_preview_kind='audio' then
  if v_url is null or length(v_url)>1000 or v_url !~* '^https://[^[:space:]]+[.](mp3|m4a|ogg|wav)([?][^[:space:]]*)?$' then
   raise exception 'Pratinjau audio harus berupa URL HTTPS langsung ke MP3, M4A, OGG, atau WAV';
  end if;
 else v_url := null;
 end if;
 if p_id is null then
  insert into public.music_catalog(title,description,preview_kind,preview_audio_url,sort_order,active)
  values (btrim(p_title),nullif(btrim(coalesce(p_description,'')),''),p_preview_kind,v_url,coalesce(p_sort_order,100),coalesce(p_active,true))
  returning id into v_id;
 else
  update public.music_catalog set title=btrim(p_title),description=nullif(btrim(coalesce(p_description,'')),''),preview_kind=p_preview_kind,
   preview_audio_url=v_url,sort_order=coalesce(p_sort_order,100),active=coalesce(p_active,true),updated_at=now()
  where id=p_id returning id into v_id;
  if v_id is null then raise exception 'Musik katalog tidak ditemukan'; end if;
 end if;
 return v_id;
end;
$$;

revoke all on function public.admin_set_order_music(uuid,text,text,text) from public, anon;
grant execute on function public.admin_set_order_music(uuid,text,text,text) to authenticated;
revoke all on function public.admin_upsert_music_catalog(uuid,text,text,text,text,integer,boolean) from public, anon;
grant execute on function public.admin_upsert_music_catalog(uuid,text,text,text,text,integer,boolean) to authenticated;
