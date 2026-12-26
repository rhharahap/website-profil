-- Allow both configured owners and admins to update invitation gift payment settings.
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
 if not (public.is_kitakanikah_admin() or public.is_kitakanikah_owner()) then raise exception 'Akses pemilik/admin ditolak'; end if;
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
