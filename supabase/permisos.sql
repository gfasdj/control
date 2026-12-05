-- =====================================================================
--  CONTROL · Permisos de acceso a las tablas (correr una vez)
--  Supabase > SQL Editor > New query > pegar > Run
--  Las reglas RLS siguen protegiendo qué filas ve cada usuario.
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.households, public.household_members, public.records to authenticated;
grant execute on function public.create_household(text), public.join_household(text), public.regen_invite_code(uuid),
  public.is_member(uuid), public.is_admin(uuid), public.shares_household(uuid), public.can_access_file(text, boolean) to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;
