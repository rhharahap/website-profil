-- Permit the configured owner account to list orders and create customer recipient-management links.
create or replace function public.admin_list_invitation_orders()
returns setof public.invitation_orders
language plpgsql stable security definer set search_path = 'public','pg_temp'
as $$
begin
 if not (public.is_kitakanikah_admin() or public.is_kitakanikah_owner()) then
  raise exception 'Akses pemilik/admin ditolak';
 end if;
 return query select * from public.invitation_orders order by created_at desc;
end;
$$;

create or replace function public.admin_ensure_recipient_management(p_order_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_token uuid;
begin
 if not (public.is_kitakanikah_admin() or public.is_kitakanikah_owner()) then
  raise exception 'Akses pemilik/admin ditolak';
 end if;
 update public.invitation_orders
   set recipient_management_token=coalesce(recipient_management_token,gen_random_uuid())
   where id=p_order_id and status='approved'
   returning recipient_management_token into v_token;
 if v_token is null then raise exception 'Pesanan belum disetujui atau tidak ditemukan'; end if;
 return v_token;
end;
$$;
