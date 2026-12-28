
begin;

alter table public.cronograma_respaldos_meses
    add column if not exists semana smallint not null default 1
    check (semana between 1 and 4);

-- Quita la restricción anterior que solo permitía un registro por equipo, año y mes
do $$
declare
    r record;
begin
    for r in
        select i.indexrelid::regclass as indice, c.conname
        from pg_index i
        left join pg_constraint c
            on c.conindid = i.indexrelid and c.conrelid = i.indrelid
        where i.indrelid = 'public.cronograma_respaldos_meses'::regclass
          and i.indisunique
          and (select array_agg(a.attname::text order by a.attname::text)
               from pg_attribute a
               where a.attrelid = i.indrelid and a.attnum = any(i.indkey))
              = array['anio', 'equipo_id', 'mes']
    loop
        if r.conname is not null then
            execute format('alter table public.cronograma_respaldos_meses drop constraint %I', r.conname);
        else
            execute format('drop index %s', r.indice);
        end if;
    end loop;
end $$;

create unique index if not exists cronograma_respaldos_semana_unica
    on public.cronograma_respaldos_meses (equipo_id, anio, mes, semana);

commit;

notify pgrst, 'reload schema';