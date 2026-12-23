-- KITAKANIKAH: owner-configured gift payment methods for invitation orders
alter table public.invitation_orders
  add column if not exists gift_bank_name text,
  add column if not exists gift_bank_account_number text,
  add column if not exists gift_bank_owner text,
  add column if not exists gift_ewallet_name text,
  add column if not exists gift_ewallet_number text,
  add column if not exists gift_ewallet_owner text,
  add column if not exists gift_qris_image_url text,
  add column if not exists gift_whatsapp_number text;

create or replace function public.admin_update_invitation_gift(
 p_order_id uuid,p_bank_name text,p_bank_account_number text,p_bank_owner text,
 p_ewallet_name text,p_ewallet_number text,p_ewallet_owner text,p_qris_image_url text,p_whatsapp_number text
) returns boolean language plpgsql security definer set search_path = ''
as $$
declare
 v_bank text:=nullif(btrim(coalesce(p_bank_name,'')),'');
 v_account text:=nullif(btrim(coalesce(p_bank_account_number,'')),'');
 v_bank_owner text:=nullif(btrim(coalesce(p_bank_owner,'')),'');
 v_wallet text:=nullif(btrim(coalesce(p_ewallet_name,'')),'');
 v_wallet_number text:=nullif(btrim(coalesce(p_ewallet_number,'')),'');
 v_wallet_owner text:=nullif(btrim(coalesce(p_ewallet_owner,'')),'');
 v_qris text:=nullif(btrim(coalesce(p_qris_image_url,'')),'');
 v_wa text:=nullif(regexp_replace(coalesce(p_whatsapp_number,''),'[^0-9]','','g'),'');
begin
 if not public.is_kitakanikah_admin() then raise exception 'Akses administrator ditolak'; end if;
 if (v_bank is null)<>(v_account is null) or (v_bank is null)<>(v_bank_owner is null) then raise exception 'Lengkapi nama bank, nomor rekening, dan nama pemilik atau kosongkan semuanya.'; end if;
 if (v_wallet is null)<>(v_wallet_number is null) or (v_wallet is null)<>(v_wallet_owner is null) then raise exception 'Lengkapi layanan e-wallet, nomor, dan nama pemilik atau kosongkan semuanya.'; end if;
 if length(coalesce(v_bank,''))>80 or length(coalesce(v_account,''))>80 or length(coalesce(v_bank_owner,''))>120 or length(coalesce(v_wallet,''))>80 or length(coalesce(v_wallet_number,''))>80 or length(coalesce(v_wallet_owner,''))>120 or length(coalesce(v_qris,''))>3500000 then raise exception 'Ada data pembayaran yang terlalu panjang.'; end if;
 if v_qris is not null and v_qris !~* '^https://[^[:space:]]+$' and v_qris !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$' then raise exception 'QRIS harus berupa gambar PNG, JPG, WebP atau URL HTTPS.'; end if;
 if v_wa is not null and v_wa !~ '^[0-9]{8,16}$' then raise exception 'Nomor WhatsApp harus 8–16 digit.'; end if;
 update public.invitation_orders set gift_bank_name=v_bank,gift_bank_account_number=v_account,gift_bank_owner=v_bank_owner,gift_ewallet_name=v_wallet,gift_ewallet_number=v_wallet_number,gift_ewallet_owner=v_wallet_owner,gift_qris_image_url=v_qris,gift_whatsapp_number=v_wa,updated_at=now() where id=p_order_id;
 return found;
end;
$$;
revoke all on function public.admin_update_invitation_gift(uuid,text,text,text,text,text,text,text,text) from public,anon;
grant execute on function public.admin_update_invitation_gift(uuid,text,text,text,text,text,text,text,text) to authenticated;

create or replace function public.get_public_invitation(p_token uuid)
returns jsonb language sql security definer set search_path = ''
as $$
 select jsonb_build_object(
  'product_type',o.product_type,'design_name',o.design_name,
  'design_preview_url',(select d.preview_url from public.design_catalog d join public.service_catalog s on s.id=d.category_id where d.name=o.design_name and s.name=o.product_type order by d.sort_order limit 1),
  'event_title',o.event_title,'event_date',o.event_date,'event_time',o.event_time,'venue',o.venue,'invitation_text',o.invitation_text,
  'recipient_name',coalesce(r.recipient_name,o.recipient_name),'family_name',r.family_name,
  'music_url',case when o.music_status='approved' then o.approved_music_url else null end,
  'music_title',case when o.music_status='approved' then o.approved_music_title else null end,
  'bank_name',o.gift_bank_name,'bank_account_number',o.gift_bank_account_number,'bank_owner',o.gift_bank_owner,
  'ewallet_name',o.gift_ewallet_name,'ewallet_number',o.gift_ewallet_number,'ewallet_owner',o.gift_ewallet_owner,
  'qris_image_url',o.gift_qris_image_url,'whatsapp_number',o.gift_whatsapp_number
 )
 from public.invitation_orders o left join public.invitation_recipients r on r.order_id=o.id and r.recipient_token=p_token and r.revoked_at is null
 where (r.id is not null or o.public_token=p_token) and o.status='approved' limit 1;
$$;
