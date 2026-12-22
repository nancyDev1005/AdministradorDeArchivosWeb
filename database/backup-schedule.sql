create table if not exists public.cronograma_respaldos_equipos (
    id_equipo text primary key,
    dispositivo text not null,
    ip text not null,
    creado_en timestamptz not null default now()
);

create table if not exists public.cronograma_respaldos_meses (
    equipo_id text not null references public.cronograma_respaldos_equipos (id_equipo) on delete cascade,
    anio integer not null check (anio between 2000 and 9999),
    mes integer not null check (mes between 1 and 12),
    completado_en timestamptz not null default now(),
    primary key (equipo_id, anio, mes)
);

alter table public.cronograma_respaldos_equipos enable row level security;
alter table public.cronograma_respaldos_meses enable row level security;

grant select, insert, update, delete on public.cronograma_respaldos_equipos to authenticated;
grant select, insert, update, delete on public.cronograma_respaldos_meses to authenticated;

create table if not exists public.impresoras (
    id_impresora text primary key,
    codigo text not null,
    responsable text not null,
    nombre text not null,
    ip text not null,
    area text not null,
    creado_en timestamptz not null default now()
);

create table if not exists public.mantenimiento_impresoras_meses (
    impresora_id text not null references public.impresoras (id_impresora) on delete cascade,
    anio integer not null check (anio between 2000 and 9999),
    mes integer not null check (mes between 1 and 12),
    mantenido_en timestamptz not null default now(),
    primary key (impresora_id, anio, mes)
);

alter table public.impresoras enable row level security;
alter table public.mantenimiento_impresoras_meses enable row level security;

grant select, insert, update, delete on public.impresoras to authenticated;
grant select, insert, update, delete on public.mantenimiento_impresoras_meses to authenticated;

create table if not exists public.mantenimiento_equipos_computo_meses (
    equipo_id text not null,
    anio integer not null check (anio between 2000 and 9999),
    mes integer not null check (mes between 1 and 12),
    programado_en timestamptz not null default now(),
    aplicado_en timestamptz,
    primary key (equipo_id, anio, mes)
);

alter table public.mantenimiento_equipos_computo_meses
    add column if not exists aplicado_en timestamptz;
alter table public.mantenimiento_equipos_computo_meses enable row level security;
grant select, insert, update, delete on public.mantenimiento_equipos_computo_meses to authenticated;

create table if not exists public.cronograma_actividades (
    id uuid primary key default gen_random_uuid(),
    actividad text not null check (char_length(btrim(actividad)) between 1 and 160),
    fecha date not null,
    creado_en timestamptz not null default now()
);

create table if not exists public.cronograma_actividades_catalogo (
    id uuid primary key default gen_random_uuid(),
    actividad text not null check (char_length(btrim(actividad)) between 1 and 160),
    color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
    creado_en timestamptz not null default now()
);

create table if not exists public.cronograma_actividades_fechas (
    actividad_id uuid not null references public.cronograma_actividades_catalogo (id) on delete cascade,
    fecha date not null,
    primary key (actividad_id, fecha)
);

alter table public.cronograma_actividades
    add column if not exists migrada_a_catalogo boolean not null default false;

insert into public.cronograma_actividades_catalogo (id, actividad, color, creado_en)
select id, actividad, '#7c3aed', creado_en
from public.cronograma_actividades
where not migrada_a_catalogo
on conflict (id) do nothing;

insert into public.cronograma_actividades_fechas (actividad_id, fecha)
select id, fecha
from public.cronograma_actividades
where not migrada_a_catalogo
on conflict (actividad_id, fecha) do nothing;

update public.cronograma_actividades
set migrada_a_catalogo = true
where not migrada_a_catalogo;

alter table public.cronograma_actividades enable row level security;
alter table public.cronograma_actividades_catalogo enable row level security;
alter table public.cronograma_actividades_fechas enable row level security;
grant select, insert, delete on public.cronograma_actividades to authenticated;
grant select, insert, delete on public.cronograma_actividades_catalogo to authenticated;
grant select, insert, delete on public.cronograma_actividades_fechas to authenticated;

do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'cronograma_respaldos_equipos'
            and policyname = 'Usuarios autenticados administran equipos de respaldo'
    ) then
        execute 'create policy "Usuarios autenticados administran equipos de respaldo"
            on public.cronograma_respaldos_equipos
            for all to authenticated using (true) with check (true)';
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'cronograma_respaldos_meses'
            and policyname = 'Usuarios autenticados administran meses de respaldo'
    ) then
        execute 'create policy "Usuarios autenticados administran meses de respaldo"
            on public.cronograma_respaldos_meses
            for all to authenticated using (true) with check (true)';
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'impresoras'
            and policyname = 'Usuarios autenticados administran impresoras'
    ) then
        execute 'create policy "Usuarios autenticados administran impresoras"
            on public.impresoras
            for all to authenticated using (true) with check (true)';
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'mantenimiento_impresoras_meses'
            and policyname = 'Usuarios autenticados administran meses de mantenimiento de impresoras'
    ) then
        execute 'create policy "Usuarios autenticados administran meses de mantenimiento de impresoras"
            on public.mantenimiento_impresoras_meses
            for all to authenticated using (true) with check (true)';
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'mantenimiento_equipos_computo_meses'
            and policyname = 'Usuarios autenticados administran programación de equipos de cómputo'
    ) then
        execute 'create policy "Usuarios autenticados administran programación de equipos de cómputo"
            on public.mantenimiento_equipos_computo_meses
            for all to authenticated using (true) with check (true)';
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'cronograma_actividades'
            and policyname = 'Usuarios autenticados administran actividades del cronograma'
    ) then
        execute 'create policy "Usuarios autenticados administran actividades del cronograma"
            on public.cronograma_actividades
            for all to authenticated using (true) with check (true)';
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'cronograma_actividades_catalogo'
            and policyname = 'Usuarios autenticados administran catálogo de actividades'
    ) then
        execute 'create policy "Usuarios autenticados administran catálogo de actividades"
            on public.cronograma_actividades_catalogo
            for all to authenticated using (true) with check (true)';
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
            and tablename = 'cronograma_actividades_fechas'
            and policyname = 'Usuarios autenticados administran fechas de actividades'
    ) then
        execute 'create policy "Usuarios autenticados administran fechas de actividades"
            on public.cronograma_actividades_fechas
            for all to authenticated using (true) with check (true)';
    end if;
end
$$;
