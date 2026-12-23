-- KITAKANIKAH: public order + locked invitation links
-- Run once in Supabase Dashboard > SQL Editor.
create table if not exists public.invitation_orders (
  id uuid primary key default gen_random_uuid(),
  public_token uuid not null unique default gen_random_uuid(),
  purchaser_name text not null,
  purchaser_whatsapp text not null,
  product_type text not null,
  design_name text not null,
  event_title text,
  event_date date,
  venue text,
  invitation_text text not null,
  extra_notes text,
  recipient_name text not null default 'Nama Penerima',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.invitation_orders enable row level security;
revoke all on table public.invitation_orders from anon, authenticated;
grant usage on schema public to anon, authenticated;

create or replace function public.submit_invitation_order(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r public.invitation_orders;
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
  insert into public.invitation_orders(
    purchaser_name,purchaser_whatsapp,product_type,design_name,event_title,event_date,venue,invitation_text,extra_notes
  ) values (
    p_order->>'purchaser_name',p_order->>'purchaser_whatsapp',p_order->>'product_type',p_order->>'design_name',
    nullif(p_order->>'event_title',''),nullif(p_order->>'event_date','')::date,nullif(p_order->>'venue',''),
    p_order->>'invitation_text',nullif(p_order->>'extra_notes','')
  ) returning * into r;
  return jsonb_build_object('id',r.id,'public_token',r.public_token,'status',r.status);
end;
$$;

create or replace function public.get_public_invitation(p_token uuid)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'product_type',product_type,'design_name',design_name,'event_title',event_title,
    'event_date',event_date,'venue',venue,'invitation_text',invitation_text,
    'recipient_name',recipient_name
  )
  from public.invitation_orders
  where public_token=p_token and status='approved'
  limit 1;
$$;

create or replace function public.set_public_recipient_name(p_token uuid,p_recipient_name text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_recipient_name is null or length(trim(p_recipient_name)) not between 1 and 160 then
    raise exception 'Nama penerima harus 1–160 karakter.';
  end if;
  update public.invitation_orders
  set recipient_name=trim(p_recipient_name),updated_at=now()
  where public_token=p_token and status='approved';
  return found;
end;
$$;

revoke all on function public.submit_invitation_order(jsonb) from public;
revoke all on function public.get_public_invitation(uuid) from public;
revoke all on function public.set_public_recipient_name(uuid,text) from public;
grant execute on function public.submit_invitation_order(jsonb) to anon, authenticated;
grant execute on function public.get_public_invitation(uuid) to anon, authenticated;
grant execute on function public.set_public_recipient_name(uuid,text) to anon, authenticated;
