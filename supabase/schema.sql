-- =====================================================================
--  CONTROL · Esquema de base de datos para Supabase
--  Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run
--  Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Perfiles (nombre, avatar, color de cada usuario) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'Usuario',
  avatar text,              -- "emoji:🦊" | "preset:3" | ruta de foto en storage
  color text default '#2dd4a7',
  settings jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------- Hogares (finanzas compartidas) ----------
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid references public.households on delete cascade,
  user_id uuid references auth.users on delete cascade,
  role text not null default 'miembro',      -- 'admin' | 'miembro'
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- ---------- Registros (gastos, ingresos, categorías, vehículos, bienes, inversiones, vencimientos, metas) ----------
create table if not exists public.records (
  id uuid primary key,
  household_id uuid not null references public.households on delete cascade,
  owner_id uuid not null references auth.users on delete cascade,
  kind text not null,
  private boolean not null default false,   -- true = solo lo ve quien lo cargó
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists records_household_idx on public.records (household_id, kind);

-- ---------- Funciones auxiliares ----------
create or replace function public.is_member(hh uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from household_members where household_id = hh and user_id = auth.uid());
$$;

create or replace function public.is_admin(hh uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from household_members where household_id = hh and user_id = auth.uid() and role = 'admin');
$$;

create or replace function public.shares_household(other uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from household_members a join household_members b on a.household_id = b.household_id
    where a.user_id = auth.uid() and b.user_id = other);
$$;

create or replace function public.gen_invite_code()
returns text language sql volatile as $$
  select upper(substr(translate(md5(random()::text || clock_timestamp()::text), '01', ''), 1, 6));
$$;

-- Crear hogar (quien lo crea queda como admin)
create or replace function public.create_household(hh_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  insert into households (name, invite_code, created_by) values (hh_name, gen_invite_code(), auth.uid())
  returning id into new_id;
  insert into household_members (household_id, user_id, role) values (new_id, auth.uid(), 'admin');
  return new_id;
end; $$;

-- Unirse a un hogar con el código de invitación
create or replace function public.join_household(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare hh uuid;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select id into hh from households where invite_code = upper(trim(code));
  if hh is null then raise exception 'Código inválido'; end if;
  insert into household_members (household_id, user_id) values (hh, auth.uid()) on conflict do nothing;
  return hh;
end; $$;

-- Nuevo código de invitación (solo admin)
create or replace function public.regen_invite_code(hh uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from household_members where household_id = hh and user_id = auth.uid() and role = 'admin')
    then raise exception 'Solo el administrador puede hacerlo'; end if;
  c := gen_invite_code();
  update households set invite_code = c where id = hh;
  return c;
end; $$;

-- Perfil automático al registrarse
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, avatar, color)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
          new.raw_user_meta_data->>'avatar',
          coalesce(new.raw_user_meta_data->>'color', '#2dd4a7'))
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Permisos de acceso (los proyectos nuevos de Supabase no los dan solos) ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.households, public.household_members, public.records to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- ---------- Seguridad por filas (RLS) ----------
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.records enable row level security;

drop policy if exists "perfil propio o del hogar" on public.profiles;
create policy "perfil propio o del hogar" on public.profiles for select
  using (id = auth.uid() or public.shares_household(id));
drop policy if exists "crear perfil propio" on public.profiles;
create policy "crear perfil propio" on public.profiles for insert with check (id = auth.uid());
drop policy if exists "editar perfil propio" on public.profiles;
create policy "editar perfil propio" on public.profiles for update using (id = auth.uid());

drop policy if exists "ver mis hogares" on public.households;
create policy "ver mis hogares" on public.households for select using (public.is_member(id));
drop policy if exists "admin edita hogar" on public.households;
create policy "admin edita hogar" on public.households for update using (public.is_admin(id));
drop policy if exists "admin borra hogar" on public.households;
create policy "admin borra hogar" on public.households for delete using (public.is_admin(id));

drop policy if exists "ver miembros" on public.household_members;
create policy "ver miembros" on public.household_members for select using (public.is_member(household_id));
drop policy if exists "salir o echar" on public.household_members;
create policy "salir o echar" on public.household_members for delete using (
  user_id = auth.uid() or public.is_admin(household_id));

drop policy if exists "ver registros" on public.records;
create policy "ver registros" on public.records for select
  using (public.is_member(household_id) and (not private or owner_id = auth.uid()));
drop policy if exists "crear registros" on public.records;
create policy "crear registros" on public.records for insert
  with check (public.is_member(household_id) and owner_id = auth.uid());
drop policy if exists "editar registros" on public.records;
create policy "editar registros" on public.records for update
  using (public.is_member(household_id) and (not private or owner_id = auth.uid()));
drop policy if exists "borrar registros" on public.records;
create policy "borrar registros" on public.records for delete
  using (public.is_member(household_id) and (not private or owner_id = auth.uid()));

-- ---------- Tiempo real (para que los cambios lleguen al otro celular al instante) ----------
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when others then null; end $$;

-- ---------- Archivos: fotos, facturas y avatares ----------
insert into storage.buckets (id, name, public) values ('adjuntos', 'adjuntos', false)
  on conflict (id) do nothing;

-- Ruta de archivos: <household_id>/<record_id>/<archivo>  ·  avatares: avatars/<user_id>/<archivo>
create or replace function public.can_access_file(path text, writing boolean)
returns boolean language plpgsql security definer stable set search_path = public as $$
declare parts text[] := string_to_array(path, '/'); target uuid;
begin
  if parts[1] = 'avatars' then
    begin target := parts[2]::uuid; exception when others then return false; end;
    if target = auth.uid() then return true; end if;
    return (not writing) and public.shares_household(target);
  end if;
  begin target := parts[1]::uuid; exception when others then return false; end;
  return public.is_member(target);
end; $$;

drop policy if exists "adjuntos leer" on storage.objects;
create policy "adjuntos leer" on storage.objects for select
  using (bucket_id = 'adjuntos' and public.can_access_file(name, false));
drop policy if exists "adjuntos subir" on storage.objects;
create policy "adjuntos subir" on storage.objects for insert
  with check (bucket_id = 'adjuntos' and public.can_access_file(name, true));
drop policy if exists "adjuntos borrar" on storage.objects;
create policy "adjuntos borrar" on storage.objects for delete
  using (bucket_id = 'adjuntos' and public.can_access_file(name, true));

grant execute on function public.create_household(text), public.join_household(text), public.regen_invite_code(uuid),
  public.is_member(uuid), public.is_admin(uuid), public.shares_household(uuid), public.can_access_file(text, boolean) to authenticated;
