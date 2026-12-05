-- CONTROL · Arreglo del código de invitación (correr una vez en el SQL Editor)
create or replace function public.gen_invite_code()
returns text language sql volatile as $$
  select upper(substr(translate(md5(random()::text || clock_timestamp()::text), '01', ''), 1, 6));
$$;
