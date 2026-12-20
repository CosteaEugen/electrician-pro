-- ELECTRICIAN PRO – Supabase schema (apply in SQL editor). Sync client arrives in Stage 4.
-- All ids are client-generated UUIDs => upserts cannot create duplicates when syncing.
create extension if not exists "pgcrypto";

create table public.user_settings (
  user_id uuid primary key references auth.users on delete cascade,
  lang text not null default 'ro' check (lang in ('ro','fr')),
  theme text not null default 'dark' check (theme in ('dark','light')),
  reminders jsonb not null default '{"evening_materials":"18:00","evening_tools":"20:00","morning":"07:00","end_of_day":"16:30","friday_review":"15:00"}',
  updated_at timestamptz not null default now()
);

create table public.time_entries (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  work_date date not null,
  chantier text not null default '',
  green_arrival time, green_departure time,
  chantier_arrival time, chantier_departure time, end_of_day time,
  break_min integer not null default 0 check (break_min >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.time_entries (user_id, work_date);

create table public.preparations (            -- "Tomorrow preparation" (one per day)
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  for_date date not null, chantier text not null default '', notes text not null default '',
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (user_id, for_date)
);

create table public.materials (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  preparation_id uuid references public.preparations on delete cascade,
  name text not null,
  quantity integer check (quantity is null or quantity > 0),          -- optional, pieces OR packages only
  quantity_unit text check (quantity_unit in ('pcs','package')),      -- no metres/kg by design
  prepared boolean not null default false,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  check ((quantity is null) = (quantity_unit is null))
);

create table public.tools (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  preparation_id uuid references public.preparations on delete cascade,
  name text not null, prepared boolean not null default false,
  updated_at timestamptz not null default now(), deleted_at timestamptz
);

create table public.prep_documents (          -- documents to bring
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  preparation_id uuid references public.preparations on delete cascade,
  name text not null, prepared boolean not null default false,
  updated_at timestamptz not null default now(), deleted_at timestamptz
);

create table public.saved_lists (             -- frequently used material / tool lists
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  kind text not null check (kind in ('materials','tools')),
  name text not null, items jsonb not null default '[]',
  updated_at timestamptz not null default now(), deleted_at timestamptz
);

create table public.documents (               -- user files (storage bucket "documents")
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  title text not null, storage_path text not null, created_at timestamptz not null default now()
);

create table public.tech_docs (               -- manufacturer documentation index (Stage 5)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  manufacturer text not null, model text not null, generation text,
  title text not null, revision text, source_url text, storage_path text,
  created_at timestamptz not null default now()
);

-- Row Level Security: every row is visible/editable only by its owner.
do $$
declare t text;
begin
  foreach t in array array['time_entries','preparations','materials','tools','prep_documents','saved_lists','documents','tech_docs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner all" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
alter table public.user_settings enable row level security;
create policy "owner all" on public.user_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
