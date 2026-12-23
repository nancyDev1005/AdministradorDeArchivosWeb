// Cálculos de aprovechamiento a partir de los datos ya guardados
const DAY = 86400000;

const toTime = value => Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`);
const average = values => values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null;

export function getPrinterMetrics(changes, maintenance, today) {
    const sorted = [...changes].sort((a, b) =>
        toTime(a.fecha_cambio) - toTime(b.fecha_cambio)
        || Number(a.contador_impresiones) - Number(b.contador_impresiones)
    );

    // Cada intervalo lo imprimió el tóner colocado en el cambio anterior
    const intervals = [];
    for (let i = 1; i < sorted.length; i++) {
        const previous = sorted[i - 1];
        const current = sorted[i];
        const pages = Number(current.contador_impresiones) - Number(previous.contador_impresiones);
        const days = (toTime(current.fecha_cambio) - toTime(previous.fecha_cambio)) / DAY;

        // Se omiten fechas repetidas y contadores que retroceden
        if (days > 0 && pages > 0) {
            intervals.push({
                pages,
                days,
                start: toTime(previous.fecha_cambio),
                end: toTime(current.fecha_cambio),
                toner: previous.toneres?.modelo ?? "Sin modelo"
            });
        }
    }

    const totalPages = intervals.reduce((total, item) => total + item.pages, 0);
    const totalDays = intervals.reduce((total, item) => total + item.days, 0);
    const tonerDays = average(intervals.map(item => item.days));
    const last = sorted.at(-1);

    let nextChange = null;
    if (last && tonerDays) {
        nextChange = new Date(toTime(last.fecha_cambio) + Math.round(tonerDays) * DAY)
            .toISOString().slice(0, 10);
    }

    const correctives = maintenance
        .filter(item => item.tipo === "Correctivo")
        .map(item => toTime(item.fecha))
        .sort((a, b) => a - b);
    const failureGaps = correctives.slice(1).map((time, i) => (time - correctives[i]) / DAY);

    // Páginas y fallas dentro de los mismos intervalos
    const failuresInPeriod = correctives.filter(time =>
        intervals.some(item => time > item.start && time <= item.end)
    ).length;

    const maintenanceDates = maintenance.map(item => toTime(item.fecha));

    const byToner = new Map();
    intervals.forEach(item => {
        byToner.set(item.toner, [...(byToner.get(item.toner) || []), item.pages]);
    });
    const bestToner = [...byToner]
        .map(([model, pages]) => ({ model, pages: average(pages) }))
        .sort((a, b) => b.pages - a.pages)[0] ?? null;

    return {
        pagesPerMonth: totalDays ? totalPages / totalDays * 30 : null,
        pagesPerToner: average(intervals.map(item => item.pages)),
        tonerDays,
        nextChange,
        lastTonerId: last?.id_toner ?? null,
        tonersThisYear: sorted.filter(item =>
            String(item.fecha_cambio).startsWith(today.slice(0, 4))
        ).length,
        correctives: correctives.length,
        correctivePercent: maintenance.length
            ? correctives.length / maintenance.length * 100
            : null,
        daysSinceMaintenance: maintenanceDates.length
            ? Math.round((toTime(today) - Math.max(...maintenanceDates)) / DAY)
            : null,
        daysBetweenFailures: average(failureGaps),
        pagesBetweenFailures: failuresInPeriod ? totalPages / failuresInPeriod : null,
        bestToner
    };
}
