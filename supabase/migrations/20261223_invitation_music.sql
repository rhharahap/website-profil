-- KITAKANIKAH: customer music preferences and admin-approved invitation soundtrack
alter table public.invitation_orders
  add column if not exists music_choice_type text not null default 'none'
    check (music_choice_type in ('none','catalog','custom')),
  add column if not exists music_catalog_id uuid,
  add column if not exists custom_music_url text,
  add column if not exists music_rights_confirmed boolean not null default false,
  add column if not exists music_status text not null default 'none'
    check (music_status in ('none','pending_review','approved','rejected')),
  add column if not exists approved_music_url text,
  add column if not exists approved_music_title text;

create table if not exists public.music_catalog (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 120),
  description text not null default '',
  preview_kind text not null default 'synth' check (preview_kind in ('synth','audio')),
  preview_audio_url text,
  active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint music_preview_url_https check (preview_audio_url is null or preview_audio_url ~ '^https://')
);
alter table public.music_catalog enable row level security;
revoke all on public.music_catalog from anon, authenticated;
grant select on public.music_catalog to anon, authenticated;
drop policy if exists "Public can view active music catalog" on public.music_catalog;
create policy "Public can view active music catalog" on public.music_catalog
  for select to anon, authenticated using (active = true);

insert into public.music_catalog(title,description,preview_kind,sort_order)
select 'Jingle Bells (instrumental demo)','Pratinjau melodi instrumental sintetis. Audio final akan dipasangkan setelah pemeriksaan.','synth',10
where not exists (select 1 from public.music_catalog where title='Jingle Bells (instrumental demo)');

create or replace function public.submit_invitation_order(p_order jsonb)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp
as $$
declare r public.invitation_orders; v_choice text := coalesce(p_order->>'music_choice_type','none');
        v_music_id uuid; v_custom_url text; v_rights boolean := coalesce((p_order->>'music_rights_confirmed')::boolean,false);
begin
 if coalesce(length(p_order->>'purchaser_name'),0) not between 1 and 120
    or coalesce(length(p_order->>'purchaser_whatsapp'),0) not between 8 and 24
    or coalesce(length(p_order->>'product_type'),0) not between 1 and 100
    or coalesce(length(p_order->>'design_name'),0) not between 1 and 100
    or coalesce(length(p_order->>'invitation_text'),0) not between 1 and 8000
    or coalesce(length(p_order->>'extra_notes'),0) > 3000
    or coalesce(length(p_order->>'venue'),0) > 500
    or coalesce(length(p_order->>'event_title'),0) > 180
 then raise exception 'Data pesanan tidak valid.'; end if;
 if coalesce(p_order->>'website','') <> '' then raise exception 'Permintaan tidak valid.'; end if;
 if not exists (
  select 1 from public.service_catalog c join public.design_catalog d on d.category_id=c.id
  where c.name=p_order->>'product_type' and c.active=true and d.name=p_order->>'design_name' and d.active=true
 ) then raise exception 'Desain tidak tersedia untuk kategori layanan yang dipilih. Silakan muat ulang katalog.'; end if;
 if v_choice not in ('none','catalog','custom') then raise exception 'Pilihan musik tidak valid.'; end if;
 if v_choice <> 'none' and not v_rights then raise exception 'Konfirmasi hak penggunaan musik wajib disetujui.'; end if;
 if v_choice='catalog' then
   begin v_music_id := nullif(p_order->>'music_catalog_id','')::uuid;
   exception when others then raise exception 'Pilihan katalog musik tidak valid.'; end;
   if v_music_id is null or not exists(select 1 from public.music_catalog where id=v_music_id and active) then
     raise exception 'Musik katalog tidak tersedia.';
   end if;
 elsif v_choice='custom' then
   v_custom_url := nullif(trim(p_order->>'custom_music_url'),'');
   if v_custom_url is null or length(v_custom_url)>500 or v_custom_url !~ '^https://[^[:space:]]+$' then
     raise exception 'Masukkan tautan HTTPS lagu yang valid.';
   end if;
 end if;
 insert into public.invitation_orders(
  purchaser_name,purchaser_whatsapp,product_type,design_name,event_title,event_date,venue,invitation_text,extra_notes,
  music_choice_type,music_catalog_id,custom_music_url,music_rights_confirmed,music_status
 ) values (
  p_order->>'purchaser_name',p_order->>'purchaser_whatsapp',p_order->>'product_type',p_order->>'design_name',
  nullif(p_order->>'event_title',''),nullif(p_order->>'event_date','')::date,nullif(p_order->>'venue',''),
  p_order->>'invitation_text',nullif(p_order->>'extra_notes',''),v_choice,v_music_id,v_custom_url,v_rights,
  case when v_choice='none' then 'none' else 'pending_review' end
 ) returning * into r;
 return jsonb_build_object('id',r.id,'public_token',r.public_token,'status',r.status);
end $$;

create or replace function public.admin_set_order_music(
 p_order_id uuid, p_music_status text, p_audio_url text default null, p_audio_title text default null
) returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_url text := nullif(trim(p_audio_url),''); v_title text := nullif(trim(p_audio_title),'');
begin
 if not public.is_kitakanikah_admin() then raise exception 'Akses administrator ditolak'; end if;
 if p_music_status not in ('approved','rejected','pending_review','none') then raise exception 'Status musik tidak valid'; end if;
 if p_music_status='approved' then
   if v_url is null or length(v_url)>1000 or v_url !~ '^https://[^[:space:]]+$' then
     raise exception 'Audio yang disetujui harus berupa URL HTTPS yang valid.';
   end if;
   if v_title is null or length(v_title)>160 then raise exception 'Judul audio wajib diisi (maksimal 160 karakter).'; end if;
 end if;
 update public.invitation_orders
 set music_status=p_music_status,
     approved_music_url=case when p_music_status='approved' then v_url else null end,
     approved_music_title=case when p_music_status='approved' then v_title else null end,
     updated_at=now()
 where id=p_order_id;
 return found;
end $$;
revoke all on function public.admin_set_order_music(uuid,text,text,text) from public;
grant execute on function public.admin_set_order_music(uuid,text,text,text) to authenticated;

create or replace function public.get_public_invitation(p_token uuid)
returns jsonb language sql security definer
set search_path = public, pg_temp
as $$
 select jsonb_build_object(
  'product_type',product_type,'design_name',design_name,'event_title',event_title,
  'event_date',event_date,'venue',venue,'invitation_text',invitation_text,
  'recipient_name',recipient_name,
  'music_url',case when music_status='approved' then approved_music_url else null end,
  'music_title',case when music_status='approved' then approved_music_title else null end
 )
 from public.invitation_orders where public_token=p_token and status='approved' limit 1;
$$;
