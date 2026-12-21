do $$
begin
    if exists (
        select 1
        from pg_class as c
        join pg_namespace as n
            on n.oid = c.relnamespace
        where n.nspname = 'public'
            and c.relname = 'ticket_form_options'
            and c.relkind = 'v'
    ) then
        null;
    elsif to_regclass('public.ticket_form_options') is not null then
        raise exception 'public.ticket_form_options already exists and is not a view';
    else
        execute $view$
            create view public.ticket_form_options as
            select
                e.id_empleado,
                e.nombre_empleado,
                c.id_correo,
                c.correo_electronico,
                c.empleado
            from public.empleados as e
            join public.correos as c
                on c.empleado = e.id_empleado
        $view$;
    end if;
end
$$;

alter table public.tickets
    add column if not exists tema_ayuda text;

alter table public.tickets
    add column if not exists cerrado_en timestamptz,
    add column if not exists comentario_cierre text;

alter table public.tickets
    drop constraint if exists tickets_estado_check;

alter table public.tickets
    add constraint tickets_estado_check
    check (estado in ('nuevo', 'en revisión', 'cerrado')) not valid;

alter table public.tickets
    drop constraint if exists tickets_detalle_check;

alter table public.tickets
    add constraint tickets_detalle_check
    check (
        detalle is not null
        and char_length(btrim(detalle)) between 1 and 5000
    ) not valid;

create or replace function public.limitar_tickets()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
    if (
        select count(*)
        from public.tickets
        where "correo_empleadoT" = new."correo_empleadoT"
            and creado_en > now() - interval '1 hour'
    ) >= 3
    or (
        select count(*)
        from public.tickets
        where creado_en > now() - interval '1 hour'
    ) >= 30 then
        raise exception 'limite_tickets';
    end if;
    return new;
end
$function$;

grant usage on schema public to anon, authenticated;
grant select on public.ticket_form_options to anon;
grant insert (detalle, estado, tema_ayuda, "nombre_empleadoT", "correo_empleadoT")
    on public.tickets to anon;
grant select on public.tickets to authenticated;
grant update (estado, cerrado_en, comentario_cierre)
    on public.tickets to authenticated;

do $$
declare
    ticket_sequence text;
begin
    ticket_sequence := pg_get_serial_sequence('public.tickets', 'id');
    if ticket_sequence is not null then
        execute format(
            'grant usage on sequence %s to anon',
            ticket_sequence::regclass
        );
    end if;
end
$$;

alter table public.tickets enable row level security;

do $$
begin
    if exists (
        select 1
        from pg_policies
        where schemaname = 'public'
            and tablename = 'tickets'
            and policyname = 'tickets_public_insert'
    ) then
        execute $policy$
            alter policy tickets_public_insert
                on public.tickets
                with check (
                    btrim(detalle) <> ''
                    and estado = 'nuevo'
                    and tema_ayuda in (
                        'Asignación de Nuevo Equipo',
                        'Conexión Anydesk a Equipos',
                        'Edición de Archivos PDF',
                        'Falla de Aire Acondicionado',
                        'Falla de Computadora',
                        'Falla de Correo Electrónico',
                        'Falla de Impresora',
                        'Falla de RED',
                        'Falla de Scanner',
                        'Falla General No Detectado',
                        'Falta Tinta de Impresora',
                        'Firmas de Correo Electrónico',
                        'Impresión de SOBRES',
                        'Impresiones COLOR',
                        'Licencia de Office 365',
                        'No break / Regulador',
                        'Otro problema',
                        'Reloj Checador',
                        'Sistema DIA',
                        'Sistema SAYLO Detalles',
                        'Sistema Softlink Detalles',
                        'Sistemas CASA Detalles',
                        'Solicitud Teclado / Mouse',
                        'Toner de Impresora',
                        'ZOOM - Reuniones'
                    )
                    and exists (
                        select 1
                        from public.ticket_form_options as form_option
                        where form_option.id_empleado = "nombre_empleadoT"
                            and form_option.id_correo = "correo_empleadoT"
                    )
                )
        $policy$;
    else
        execute $policy$
            create policy tickets_public_insert
                on public.tickets
                for insert
                to anon
                with check (
                    btrim(detalle) <> ''
                    and estado = 'nuevo'
                    and tema_ayuda in (
                        'Asignación de Nuevo Equipo',
                        'Conexión Anydesk a Equipos',
                        'Edición de Archivos PDF',
                        'Falla de Aire Acondicionado',
                        'Falla de Computadora',
                        'Falla de Correo Electrónico',
                        'Falla de Impresora',
                        'Falla de RED',
                        'Falla de Scanner',
                        'Falla General No Detectado',
                        'Falta Tinta de Impresora',
                        'Firmas de Correo Electrónico',
                        'Impresión de SOBRES',
                        'Impresiones COLOR',
                        'Licencia de Office 365',
                        'No break / Regulador',
                        'Otro problema',
                        'Reloj Checador',
                        'Sistema DIA',
                        'Sistema SAYLO Detalles',
                        'Sistema Softlink Detalles',
                        'Sistemas CASA Detalles',
                        'Solicitud Teclado / Mouse',
                        'Toner de Impresora',
                        'ZOOM - Reuniones'
                    )
                    and exists (
                        select 1
                        from public.ticket_form_options as form_option
                        where form_option.id_empleado = "nombre_empleadoT"
                            and form_option.id_correo = "correo_empleadoT"
                    )
                )
        $policy$;
    end if;

    if not exists (
        select 1
        from pg_policies
        where schemaname = 'public'
            and tablename = 'tickets'
            and policyname = 'tickets_authenticated_select'
    ) then
        execute $policy$
            create policy tickets_authenticated_select
                on public.tickets
                for select
                to authenticated
                using (true)
        $policy$;
    end if;

    if not exists (
        select 1
        from pg_policies
        where schemaname = 'public'
            and tablename = 'tickets'
            and policyname = 'tickets_authenticated_update'
    ) then
        execute $policy$
            create policy tickets_authenticated_update
                on public.tickets
                for update
                to authenticated
                using (true)
                with check (estado in ('nuevo', 'en revisión', 'cerrado'))
        $policy$;
    end if;
end
$$;

notify pgrst, 'reload schema';
