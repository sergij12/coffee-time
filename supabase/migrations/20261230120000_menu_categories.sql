-- =====================================================================
-- Coffee Time: категорії меню, наявність, хіти, скасовані замовлення
-- Дата: 2026-12-30. Застосовувати після 20261229120000_security_hardening.sql.
--
-- ЩО РОБИТЬ:
--   * Нічого не видаляє: ні таблиць, ні рядків, ні стовпців.
--   * drinks.type тепер приймає категорії: hot, iced, dessert, bakery, other
--     (таблиця лишається drinks, щоб не ламати сайт і адмінку).
--   * Нові стовпці drinks.available (є в наявності) і drinks.featured (хіт).
--   * Новий статус замовлення cancelled («скасовано»).
--   * create_order_v2 не приймає позиції, яких немає в наявності.
--   * Промокоди зберігаються великими літерами (так їх шукає check_coupon).
--   * Якщо в меню ще немає десертів і випічки, додає 5 позицій.
-- Повторний запуск безпечний.
-- =====================================================================

begin;

-- ---------- 1. Категорії ----------
do $$
declare c record;
begin
  -- старе обмеження type in ('hot', 'iced') шукаємо за змістом, бо назва могла бути іншою
  for c in
    select conname from pg_constraint
    where conrelid = 'public.drinks'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ~ '^CHECK \(\(type = ANY'
  loop
    execute format('alter table public.drinks drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.drinks drop constraint if exists drinks_type_values;
alter table public.drinks add constraint drinks_type_values
  check (type in ('hot', 'iced', 'dessert', 'bakery', 'other'));

-- ---------- 2. Наявність і хіти ----------
alter table public.drinks add column if not exists available boolean not null default true;
alter table public.drinks add column if not exists featured boolean not null default false;

-- ---------- 3. Статус «скасовано» ----------
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ~ '^CHECK \(\(status = ANY'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.orders drop constraint if exists orders_status_values;
alter table public.orders add constraint orders_status_values
  check (status in ('new', 'preparing', 'ready', 'delivering', 'completed', 'cancelled'));

-- ---------- 4. Промокоди великими літерами ----------
update public.coupons set code = upper(trim(code)) where code <> upper(trim(code));
alter table public.coupons drop constraint if exists coupons_code_upper;
alter table public.coupons add constraint coupons_code_upper
  check (code = upper(trim(code)) and char_length(code) between 3 and 32);

-- ---------- 5. Замовлення лише з позицій, що є в наявності ----------
create or replace function public.create_order_v2(
  p_customer_name text,
  p_phone text,
  p_address text,
  p_notes text,
  p_items jsonb,
  p_coupon text,
  p_payment_method text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_drink public.drinks;
  v_qty integer;
  v_subtotal numeric(10, 2) := 0;
  v_lines jsonb := '[]'::jsonb;
  v_coupon public.coupons;
  v_discount numeric(10, 2) := 0;
  v_total numeric(10, 2);
  v_order public.orders;
begin
  if char_length(trim(coalesce(p_customer_name, ''))) not between 2 and 60 then
    raise exception 'Invalid name';
  end if;
  if trim(coalesce(p_phone, '')) !~ '^\+?[0-9 ()-]{10,20}$' then
    raise exception 'Invalid phone';
  end if;
  if char_length(trim(coalesce(p_address, ''))) not between 5 and 200 then
    raise exception 'Invalid address';
  end if;
  if p_notes is not null and char_length(p_notes) > 500 then
    raise exception 'Notes too long';
  end if;
  if p_payment_method not in ('cash', 'card') then
    raise exception 'Invalid payment method';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'Cart is empty or too large';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce(v_item ->> 'id', '') !~ '^[0-9]{1,18}$' or coalesce(v_item ->> 'quantity', '') !~ '^[0-9]{1,3}$' then
      raise exception 'Invalid cart item';
    end if;
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty < 1 or v_qty > 20 then
      raise exception 'Invalid quantity';
    end if;
    select * into v_drink from public.drinks d where d.id = (v_item ->> 'id')::bigint;
    if not found then
      raise exception 'Unknown drink';
    end if;
    if not v_drink.available then
      raise exception 'Item unavailable: %', v_drink.title;
    end if;
    v_subtotal := v_subtotal + v_drink.price * v_qty;
    v_lines := v_lines || jsonb_build_object('id', v_drink.id, 'title', v_drink.title, 'price', v_drink.price, 'quantity', v_qty, 'type', v_drink.type);
  end loop;

  if p_coupon is not null and char_length(trim(p_coupon)) > 0 then
    select * into v_coupon from public.coupons c
    where c.code = upper(trim(p_coupon)) and c.active and (c.expires_at is null or c.expires_at > now());
    if not found then
      raise exception 'Coupon is not valid';
    end if;
    v_discount := case
      when v_coupon.discount_type = 'percent' then round(v_subtotal * v_coupon.discount_value / 100, 2)
      else v_coupon.discount_value
    end;
  end if;

  v_total := greatest(v_subtotal - least(v_discount, v_subtotal), 0);

  insert into public.orders (customer_name, phone, address, notes, items, total, payment_method, payment_status)
  values (
    trim(p_customer_name),
    trim(p_phone),
    trim(p_address),
    nullif(trim(coalesce(p_notes, '')), ''),
    v_lines,
    v_total,
    p_payment_method,
    case when p_payment_method = 'card' then 'pending' else 'unpaid' end
  )
  returning * into v_order;

  return jsonb_build_object(
    'id', v_order.id,
    'status', v_order.status,
    'total', v_order.total,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'public_token', v_order.public_token,
    'created_at', v_order.created_at
  );
end;
$$;

revoke all on function public.create_order_v2(text, text, text, text, jsonb, text, text) from public;
grant execute on function public.create_order_v2(text, text, text, text, jsonb, text, text) to anon, authenticated;

-- ---------- 6. Десерти й випічка (лише якщо їх ще немає) ----------
insert into public.drinks (title, description, ingredients, image, price, type, rating, featured)
select v.title, v.description, v.ingredients, v.image, v.price, v.type, v.rating, v.featured
from (values
  ('Чізкейк Нью-Йорк', 'Щільний вершковий чізкейк на пісочній основі з ягідним соусом.', array['вершковий сир', 'пісочна основа', 'ягоди'], 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=800&h=640&fit=crop&auto=format&q=70', 95, 'dessert', 4.9, true),
  ('Тірамісу', 'Савоярді, просочені нашим еспресо, і крем маскарпоне з какао.', array['маскарпоне', 'еспресо', 'какао'], 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800&h=640&fit=crop&auto=format&q=70', 110, 'dessert', 4.8, false),
  ('Брауні', 'Шоколадний брауні з вологою серединкою. Найкраще з еспресо.', array['бельгійський шоколад', 'горіхи'], 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800&h=640&fit=crop&auto=format&q=70', 70, 'dessert', 4.7, false),
  ('Круасан', 'Масляний круасан, який ми випікаємо щоранку.', array['вершкове масло', 'листкове тісто'], 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=800&h=640&fit=crop&auto=format&q=70', 55, 'bakery', 4.8, false),
  ('Синабон', 'Булочка з корицею і вершковою глазур’ю, тепла з печі.', array['кориця', 'вершкова глазур'], 'https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=800&h=640&fit=crop&auto=format&q=70', 65, 'bakery', 4.7, false)
) as v(title, description, ingredients, image, price, type, rating, featured)
where not exists (select 1 from public.drinks where type in ('dessert', 'bakery'));

commit;

-- =====================================================================
-- ВІДКАТ (вручну, якщо потрібно):
--   update public.drinks set available = true;   -- повернути все в продаж
--   Нові категорії і статус cancelled старий сайт просто не показує.
-- =====================================================================
