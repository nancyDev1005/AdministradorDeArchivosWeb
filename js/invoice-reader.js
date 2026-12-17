const PDF_JS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDF_WORKER_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const TESSERACT_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const TESSERACT_WORKER_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js";
const TESSERACT_CORE_URL = "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1";
const SPANISH_LANGUAGE_URL = "https://tessdata.projectnaptha.com/4.0.0";
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 10;

const scriptPromises = new Map();

function loadScript(url, globalName) {
    if (window[globalName]) return Promise.resolve(window[globalName]);
    if (scriptPromises.has(url)) return scriptPromises.get(url);

    const promise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = url;
        script.async = true;
        script.onload = () => {
            if (window[globalName]) {
                resolve(window[globalName]);
            } else {
                reject(new Error("No se pudo inicializar el lector de facturas."));
            }
        };
        script.onerror = () => reject(
            new Error("No se pudo cargar el lector de facturas. Revisa tu conexión e inténtalo nuevamente.")
        );
        document.head.appendChild(script);
    });

    scriptPromises.set(url, promise);
    promise.catch(() => scriptPromises.delete(url));
    return promise;
}

function normalizeText(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase();
}

function parseInvoiceFolio(text) {
    const normalized = normalizeText(text);
    const patterns = [
        /(?:SERIE\s*(?:Y|&)\s*FOLIO|FOLIO\s*(?:DE\s*)?(?:FACTURA|COMPROBANTE)|(?:NO|NUMERO|NUM)\.?\s*(?:DE\s*)?(?:FACTURA|COMPROBANTE)|FACTURA\s*(?:NO|NUMERO|NUM|#))\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]*)/i,
        /(?:FOLIO(?!\s+FISCAL)|FACTURA)\s*[:#]\s*([A-Z0-9][A-Z0-9/-]*)/i
    ];

    for (const pattern of patterns) {
        const match = normalized.match(pattern);
        if (match) return match[1];
    }
    return normalized.match(
        /FOLIO\s+FISCAL\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{15,})/i
    )?.[1] ?? "";
}

function toInputDate(value) {
    let year;
    let month;
    let day;
    const normalized = normalizeText(value).trim();
    const textualDate = normalized.match(/^(\d{1,2})\s+DE\s+([A-Z]+)\s+DE\s+(\d{4})$/);
    if (textualDate) {
        const monthNumbers = {
            ENERO: 1,
            FEBRERO: 2,
            MARZO: 3,
            ABRIL: 4,
            MAYO: 5,
            JUNIO: 6,
            JULIO: 7,
            AGOSTO: 8,
            SEPTIEMBRE: 9,
            SETIEMBRE: 9,
            OCTUBRE: 10,
            NOVIEMBRE: 11,
            DICIEMBRE: 12
        };
        day = Number(textualDate[1]);
        month = monthNumbers[textualDate[2]];
        year = Number(textualDate[3]);
    } else {
        const parts = normalized.split(/[/. -]/).filter(Boolean);
        if (parts.length !== 3) return "";
        if (parts[0].length === 4) {
            [year, month, day] = parts.map(Number);
        } else {
            [day, month, year] = parts.map(Number);
            if (year < 100) year += year < 50 ? 2000 : 1900;
        }
    }

    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return "";
    }
    return [
        String(year).padStart(4, "0"),
        String(month).padStart(2, "0"),
        String(day).padStart(2, "0")
    ].join("-");
}

function parseIssueDate(text) {
    const normalized = normalizeText(text);
    const match = normalized.match(
        /FECHA(?:\s+Y\s+HORA)?(?:\s+DE)?(?:\s+(?:EMISION|EXPEDICION|COMPRA|FACTURA|DOCUMENTO))?\s*[:#-]?\s*(?:\d{5}\s+)?(\d{1,4}[/. -]\d{1,2}[/. -]\d{2,4}|\d{1,2}\s+DE\s+[A-Z]+\s+DE\s+\d{4})/i
    );
    return match ? toInputDate(match[1]) : "";
}

export function parseInvoiceText(text) {
    return {
        invoiceFolio: parseInvoiceFolio(text),
        issueDate: parseIssueDate(text)
    };
}

async function createOcrWorker() {
    const tesseract = await loadScript(TESSERACT_URL, "Tesseract");
    return tesseract.createWorker("spa", 1, {
        workerPath: TESSERACT_WORKER_URL,
        corePath: TESSERACT_CORE_URL,
        langPath: SPANISH_LANGUAGE_URL
    });
}

async function recognizeImage(image) {
    const worker = await createOcrWorker();
    try {
        const result = await worker.recognize(image);
        return result.data.text;
    } finally {
        await worker.terminate();
    }
}

async function extractPdfText(file) {
    const pdfjs = await loadScript(PDF_JS_URL, "pdfjsLib");
    pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;

    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
    const pages = [];

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push(content.items.map(item => item.str).join(" "));
    }

    const text = pages.join("\n");
    const parsedText = parseInvoiceText(text);
    if (parsedText.invoiceFolio && parsedText.issueDate) return text;

    const worker = await createOcrWorker();
    try {
        for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
            const page = await pdf.getPage(pageNumber);
            const viewport = page.getViewport({ scale: 1 });
            const scale = Math.min(2, 1600 / viewport.width);
            const scaledViewport = page.getViewport({ scale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.ceil(scaledViewport.width);
            canvas.height = Math.ceil(scaledViewport.height);
            const context = canvas.getContext("2d");
            if (!context) throw new Error("No se pudo preparar la página para leerla.");

            await page.render({ canvasContext: context, viewport: scaledViewport }).promise;
            const result = await worker.recognize(canvas);
            pages.push(result.data.text);

            const combined = parseInvoiceText(pages.join("\n"));
            if (combined.invoiceFolio && combined.issueDate) break;
        }
    } finally {
        await worker.terminate();
    }
    return pages.join("\n");
}

function validateFile(file) {
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const isImage = ["image/jpeg", "image/png"].includes(file.type) ||
        /\.(jpe?g|png)$/i.test(file.name);

    if (!isPdf && !isImage) {
        throw new Error("Selecciona una factura en formato PDF, JPG o PNG.");
    }
    if (file.size > MAX_FILE_SIZE) {
        throw new Error("El archivo supera el límite de 20 MB.");
    }
    return isPdf;
}

export async function extractInvoiceData(file) {
    const isPdf = validateFile(file);
    const text = isPdf
        ? await extractPdfText(file)
        : await recognizeImage(file);
    return parseInvoiceText(text);
}
