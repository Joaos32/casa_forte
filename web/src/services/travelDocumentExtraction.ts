import type {
  ExtractableTravelDocumentType,
  TripTravelDetails,
} from "../types";

const maxPagesToProcess = 20;
const maxCanvasPixels = 2_500_000;
const minOcrConfidence = 50;
const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");
const ocrBaseUrl = `${baseUrl}/ocr`;

export type ExtractionProgress = {
  stage: "reading" | "ocr";
  page: number;
  totalPages: number;
  percent?: number;
};

export type TravelDocumentExtraction = {
  fields: TripTravelDetails;
  usedOcr: boolean;
  pagesProcessed: number;
};

const normalizeText = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\u00a0/g, " ")
  .replace(/[\t ]+/g, " ")
  .replace(/\n[ \t]+/g, "\n");

const captureLine = (text: string, labels: string[]) => {
  for (const label of labels) {
    const match = text.match(new RegExp(`(?:^|[\\n\\r])[ \\t]*(?:${label})[ \\t]*(?:[:#-][ \\t]*|[ \\t]{2,})([^\\n\\r]{2,100})`, "im"));
    const value = match?.[1]?.trim().replace(/[|•]+$/g, "").trim();
    if (value) return value;
  }
  return undefined;
};

const captureInline = (text: string, pattern: RegExp) => text.match(pattern)?.[1]?.trim();

const cleanValue = (value?: string, maxLength = 180) => {
  const cleaned = value?.replace(/\s+/g, " ").replace(/^[\s:;|#-]+|[\s|]+$/g, "").trim();
  return cleaned && cleaned.length <= maxLength ? cleaned : undefined;
};

const cleanReservationCode = (value?: string, maxLength = 40) => {
  const cleaned = value?.replace(/[^A-Z0-9-]/gi, "").trim().toUpperCase();
  return cleaned && cleaned.length >= 4 && cleaned.length <= maxLength ? cleaned : undefined;
};

const datePattern = /(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{1,2}\s*[A-Z]{3,9}(?:\s*\d{4})?)/i;
const monthNumbers: Record<string, string> = {
  JAN: "01", JANEIRO: "01", JANUARY: "01",
  FEV: "02", FEB: "02", FEVEREIRO: "02", FEBRUARY: "02",
  MAR: "03", MARCO: "03", MARCH: "03",
  ABR: "04", APR: "04", ABRIL: "04", APRIL: "04",
  MAI: "05", MAY: "05", MAIO: "05",
  JUN: "06", JUNHO: "06", JUNE: "06",
  JUL: "07", JULHO: "07", JULY: "07",
  AGO: "08", AUG: "08", AGOSTO: "08", AUGUST: "08",
  SET: "09", SEP: "09", SETEMBRO: "09", SEPTEMBER: "09",
  OUT: "10", OCT: "10", OUTUBRO: "10", OCTOBER: "10",
  NOV: "11", NOVEMBRO: "11", NOVEMBER: "11",
  DEZ: "12", DEC: "12", DEZEMBRO: "12", DECEMBER: "12",
};

const toIsoDate = (value?: string, fallbackYear?: number) => {
  const found = value?.match(datePattern)?.[1];
  if (!found) return undefined;

  let year = 0;
  let month = 0;
  let day = 0;
  const iso = found.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const numeric = found.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  const written = found.match(/^(\d{1,2})\s*([A-Z]{3,9})\s*(\d{4})?$/i);

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]);
    year = Number(numeric[3]);
    if (year < 100) year += year < 50 ? 2000 : 1900;
  } else if (written) {
    day = Number(written[1]);
    month = Number(monthNumbers[written[2].toUpperCase()]);
    year = Number(written[3] ?? fallbackYear ?? 0);
  }

  const valid = Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day)
    && year >= 1900 && month >= 1 && month <= 12 && day >= 1
    && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
  return valid
    ? `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`
    : undefined;
};

const toIsoTime = (value?: string) => {
  const found = value?.match(/(?:^|\D)([01]?\d|2[0-3])[:.h]([0-5]\d)(?:\D|$)/i);
  return found ? `${found[1].padStart(2, "0")}:${found[2]}` : undefined;
};

const captureLabeledValue = (source: string, labels: string[], maxLength = 180) => {
  const direct = captureLine(source, labels);
  const heading = /^(?:prazo|status|sistema|criacao|contatos|agencia|detalhe da reserva|dados do hotel|informacao para o hotel|passageiros|voos|assentos|numero|data emissao|conjugados)\b/i;
  if (direct && !heading.test(direct.trim())) return cleanValue(direct, maxLength);

  const lines = normalizeText(source).split(/[\r\n]+/).map((line) => line.trim()).filter(Boolean);
  for (let index = 0; index < lines.length; index += 1) {
    for (const label of labels) {
      const match = lines[index].match(new RegExp(`^(?:${label})\\s*(?:[:#-]\\s*)?(.{1,${maxLength}})$`, "i"));
      if (match?.[1]?.trim()) {
        const value = match[1].trim();
        if (!heading.test(value) && !labels.some((nextLabel) => new RegExp(`^(?:${nextLabel})\\b`, "i").test(value))) {
          return cleanValue(value, maxLength);
        }
      }

      if (new RegExp(`^(?:${label})\\s*[:#-]?\\s*$`, "i").test(lines[index])) {
        const nextLine = lines[index + 1];
        if (nextLine && !heading.test(nextLine) && !labels.some((nextLabel) => new RegExp(`^(?:${nextLabel})\\b`, "i").test(nextLine))) {
          return cleanValue(nextLine, maxLength);
        }
      }
    }
  }

  if (labels.some((label) => /LOCALIZADOR|BOOKING REFERENCE|RESERVATION CODE|PNR/i.test(label))) {
    for (let index = 0; index < lines.length - 1; index += 1) {
      if (!/\bLOCALIZADOR\b/i.test(lines[index]) || !/\bPRAZO\b/i.test(lines[index]) || !/\bSTATUS\b/i.test(lines[index])) continue;
      const code = lines[index + 1].match(/^([A-Z0-9]{5,8})(?=\s|$)/i)?.[1];
      if (code && !/^(?:STATUS|SISTEMA|AGENCIA|PRAZO|PASSAGEIRO)$/i.test(code)) return code;
    }
  }

  return undefined;
};

const captureDateValue = (source: string, labels: string[]) => {
  for (const label of labels) {
    const value = captureLabeledValue(source, [label]);
    if (toIsoDate(value)) return value;
  }
  return undefined;
};

const captureTimeValue = (source: string, labels: string[]) => {
  for (const label of labels) {
    const value = captureLabeledValue(source, [label]);
    if (toIsoTime(value)) return value;
  }
  return undefined;
};

const capturePhoneAfterLabel = (source: string, labels: string[]) => {
  const text = normalizeText(source);
  for (const label of labels) {
    const match = text.match(new RegExp(`(?:^|[\\r\\n])\\s*(?:${label})(?:\\s+24\\s*HORAS?)?\\s*[:#-]?\\s*(\\+?\\d[\\d ()-]{6,24})`, "im"));
    const phone = match?.[1]?.trim();
    const digitCount = phone?.replace(/\D/g, "").length ?? 0;
    if (phone && digitCount >= 8 && digitCount <= 18) return cleanValue(phone, 60);
  }
  return undefined;
};

const getFlightYear = (tripStartDate?: string) => {
  const year = Number(tripStartDate?.slice(0, 4));
  return Number.isInteger(year) && year >= 1900 && year <= 2200 ? year : undefined;
};

const parseFlightSegments = (text: string, fallbackYear?: number) => {
  const monthPattern = Object.keys(monthNumbers).sort((left, right) => right.length - left.length).join("|");
  const routePattern = new RegExp(`\\b([A-Z]{3})\\s+([A-Z]{3})\\s+(\\d{1,2})\\s*(${monthPattern})(?:\\s*(\\d{4}))?\\b`, "gi");
  const flightCodePattern = /\b(G3|LA|AD|TP|AV|AR|IB|AF|KL|UX|AA|UA|DL|BA|AC|EK|QR|TK)\s*(\d{2,4}[A-Z]?)\b/gi;
  const carrierNames: Record<string, string> = {
    G3: "GOL", LA: "LATAM", AD: "Azul", TP: "TAP Air Portugal", AV: "Avianca",
    AR: "Aerolineas Argentinas", IB: "Iberia", AF: "Air France", KL: "KLM",
    UX: "Air Europa", AA: "American Airlines", UA: "United Airlines", DL: "Delta",
    BA: "British Airways", AC: "Air Canada", EK: "Emirates", QR: "Qatar Airways", TK: "Turkish Airlines",
  };
  const segments: NonNullable<TripTravelDetails["flightSegments"]> = [];

  for (const line of text.split(/[\r\n]+/)) {
    const routes = [...line.matchAll(routePattern)];
    const flightCodes = [...line.matchAll(flightCodePattern)];
    flightCodePattern.lastIndex = 0;
    for (const [index, route] of routes.entries()) {
      const lineStart = route.index ?? 0;
      const lineEnd = routes[index + 1]?.index ?? line.length;
      const routeText = line.slice(lineStart, lineEnd);
      const codeMatch = routeText.match(/\b(G3|LA|AD|TP|AV|AR|IB|AF|KL|UX|AA|UA|DL|BA|AC|EK|QR|TK)\s*(\d{2,4}[A-Z]?)\b/i)
        ?? (flightCodes.length === routes.length ? flightCodes[index] : undefined);
      const code = codeMatch?.[1]?.toUpperCase();
      const flightNumberValue = codeMatch ? cleanValue(`${code} ${codeMatch[2]}`, 20) : undefined;
      const departureDate = toIsoDate(`${route[3]} ${route[4]} ${route[5] ?? ""}`, fallbackYear);
      const routeTimes = [...routeText.matchAll(/(?:^|\D)([01]?\d|2[0-3])[:.h]([0-5]\d)(?:\D|$)/gi)]
        .map((time) => `${time[1].padStart(2, "0")}:${time[2]}`);
      const departureTerminal = captureInline(
        routeText,
        /(?:DEPARTURE TERMINAL|TERMINAL DE EMBARQUE|TERMINAL DE SAIDA)\s*[:#-]?\s*([A-Z0-9-]{1,12})/i,
      );
      const arrivalTerminal = captureInline(
        routeText,
        /(?:ARRIVAL TERMINAL|TERMINAL DE CHEGADA)\s*[:#-]?\s*([A-Z0-9-]{1,12})/i,
      );
      const segment = {
        ...(carrierNames[code ?? ""] ? { airline: carrierNames[code ?? ""] } : {}),
        ...(flightNumberValue ? { flightNumber: flightNumberValue } : {}),
        origin: route[1].toUpperCase(),
        destination: route[2].toUpperCase(),
        ...(departureDate ? { departureDate } : {}),
        ...(routeTimes[0] ? { departureTime: routeTimes[0] } : {}),
        ...(routeTimes[1] ? { arrivalTime: routeTimes[1] } : {}),
        ...(departureTerminal ? { departureTerminal } : {}),
        ...(arrivalTerminal ? { arrivalTerminal } : {}),
      };
      const key = [segment.flightNumber, segment.origin, segment.destination, segment.departureDate].join("|");
      if (!segments.some((existing) => [existing.flightNumber, existing.origin, existing.destination, existing.departureDate].join("|") === key)) {
        segments.push(segment);
      }
    }
  }

  const terminals = [...new Set([...text.matchAll(/\bTERMINAL\s*[:#-]\s*([A-Z0-9-]{1,12})/gi)]
    .map((match) => match[1].toUpperCase()))];
  if (terminals.length === segments.length) {
    segments.forEach((segment, index) => {
      if (!segment.departureTerminal) segment.departureTerminal = terminals[index];
    });
  }

  return segments.slice(0, 10);
};

const parseBaggageAllowance = (text: string, type: "carry" | "checked") => {
  const label = type === "carry"
    ? "(?:BAGAGEM DE MAO|CARRY[- ]?ON BAGGAGE)"
    : "(?:BAGAGEM DESPACHADA|CHECKED BAGGAGE)";
  const lines = normalizeText(text).split(/[\r\n]+/);
  for (const line of lines) {
    if (!new RegExp(label, "i").test(line)) continue;
    const allowance = line.match(/\b(\d{1,2}\s*(?:KG|QUILOS?|PC|PECAS?|VOLUMES?))\b/i)
      ?? line.match(/\b(INCLUI|NAO INCLUI|PERMITIDA|NAO PERMITIDA)\b/i);
    if (allowance) return cleanValue(allowance[1], 80);
  }
  return undefined;
};

const parseFlightDetails = (source: string, tripStartDate?: string): TripTravelDetails => {
  const text = normalizeText(source);
  const fields: TripTravelDetails = {};
  const flightNumber = captureInline(
    text,
    /(?:FLIGHT(?:\s*(?:NO\.?|NUMBER|N[Oº]))?|NUMERO DO VOO|VOO)\s*[:#-]?\s*([A-Z]{2,3}\s?\d{1,4}[A-Z]?)/i,
  );
  const seat = captureInline(text, /(?:SEAT|ASSENTO)\s*[:#-]?\s*(\d{1,2}[A-F])/i);
  const gate = captureInline(text, /(?:BOARDING GATE|GATE|PORTAO DE EMBARQUE|PORTAO)\s*[:#-]?\s*([A-Z0-9-]{1,8})/i);
  const airline = captureLine(text, ["AIRLINE", "CARRIER", "COMPANHIA AEREA", "AEROLINEA"])
    ?? captureInline(text, /\b(GOL|LATAM|AZUL|TAP(?: AIR PORTUGAL)?|AVIANCA|IBERIA|AIR FRANCE|KLM|AIR EUROPA|AMERICAN AIRLINES|UNITED AIRLINES|DELTA|BRITISH AIRWAYS|AIR CANADA|EMIRATES|QATAR AIRWAYS|TURKISH AIRLINES)\b/i);
  const airport = captureLine(text, ["DEPARTURE AIRPORT", "BOARDING AIRPORT", "AEROPORTO DE EMBARQUE", "AEROPORTO"]);
  const boardingDate = captureLine(text, ["BOARDING DATE", "FLIGHT DATE", "DATA DE EMBARQUE", "DATA DO VOO"]);
  const boardingTime = captureLine(text, ["BOARDING TIME", "BOARDING", "HORA DE EMBARQUE", "EMBARQUE"]);
  const flightStatus = captureLine(text, ["FLIGHT STATUS", "STATUS DO VOO"]);
  const flightLocator = captureLabeledValue(text, ["LOCALIZADOR", "CODIGO DE RESERVA", "BOOKING REFERENCE", "PNR"], 40);
  const flightSegments = parseFlightSegments(text, getFlightYear(tripStartDate));
  const carryOnBaggage = parseBaggageAllowance(text, "carry");
  const checkedBaggage = parseBaggageAllowance(text, "checked");

  const flightNumberValue = cleanValue(flightNumber, 20) ?? flightSegments[0]?.flightNumber;
  const seatValue = cleanValue(seat, 12);
  const gateValue = cleanValue(gate, 12);
  const airlineValue = cleanValue(airline) ?? flightSegments[0]?.airline;
  const airportValue = cleanValue(airport);
  const boardingDateValue = toIsoDate(boardingDate) ?? flightSegments[0]?.departureDate;
  const boardingTimeValue = toIsoTime(boardingTime) ?? flightSegments[0]?.departureTime;
  const flightStatusValue = cleanValue(flightStatus);
  const flightLocatorValue = cleanReservationCode(flightLocator, 20);
  if (flightNumberValue) fields.flightNumber = flightNumberValue;
  if (seatValue) fields.seat = seatValue;
  if (gateValue) fields.boardingGate = gateValue;
  if (airlineValue) fields.airline = airlineValue;
  if (airportValue) fields.airportName = airportValue;
  if (boardingDateValue) fields.boardingDate = boardingDateValue;
  if (boardingTimeValue) fields.boardingTime = boardingTimeValue;
  if (flightStatusValue) fields.flightStatus = flightStatusValue;
  if (flightLocatorValue && !/^(?:prazo|status|sistema|criacao|contatos|agencia)\b/i.test(flightLocatorValue)) fields.flightLocator = flightLocatorValue;
  if (flightSegments.length > 0) fields.flightSegments = flightSegments;
  if (carryOnBaggage) fields.carryOnBaggage = carryOnBaggage;
  if (checkedBaggage) fields.checkedBaggage = checkedBaggage;

  return fields;
};

const parseHotelDetails = (source: string): TripTravelDetails => {
  const text = normalizeText(source);
  const fields: TripTravelDetails = {};
  const hotelName = captureLabeledValue(text, ["HOTEL NAME", "NOME DO HOTEL", "HOTEL", "PROPERTY"]);
  const hotelAddress = captureLabeledValue(text, ["HOTEL ADDRESS", "PROPERTY ADDRESS", "ENDERECO DO HOTEL", "ENDERECO", "MORADA"]);
  const hotelPhone = capturePhoneAfterLabel(text, ["HOTEL PHONE", "HOTEL CONTACT", "TELEFONE DE EMERGENCIAS?", "TELEFONE DO HOTEL", "CONTACTO DO HOTEL"]);
  const reservationCode = captureLabeledValue(text, ["HOTEL RESERVATION CODE", "CODIGO DE RESERVA", "CODIGO DA RESERVA", "BOOKING REFERENCE", "RESERVATION CODE", "LOCALIZADOR"], 40);
  const roomType = captureLabeledValue(text, ["ROOM TYPE", "TIPO DE QUARTO", "TIPO QUARTO", "ACOMODACAO"], 80);
  const roomCount = captureInline(text, /(?:N[Oº°]?\s*QUARTOS?|ROOMS?)\s*[:#-]?\s*(\d{1,2})/i);
  const checkIn = captureDateValue(text, ["CHECK[- ]?IN DATE", "DATA DE CHECK[- ]?IN", "ARRIVAL DATE", "DATA DE ENTRADA", "ENTRADA"]);
  const checkOut = captureDateValue(text, ["CHECK[- ]?OUT DATE", "DATA DE CHECK[- ]?OUT", "DEPARTURE DATE", "DATA DE SAIDA", "SAIDA"]);
  const checkInTime = captureTimeValue(text, ["CHECK[- ]?IN TIME", "HORARIO DE CHECK[- ]?IN", "HORARIO DE ENTRADA", "HORA DE ENTRADA", "ENTRADA"]);
  const checkOutTime = captureTimeValue(text, ["CHECK[- ]?OUT TIME", "HORARIO DE CHECK[- ]?OUT", "HORARIO DE SAIDA", "HORA DE SAIDA", "CHECKOUT"]);

  const hotelNameValue = cleanValue(hotelName);
  const hotelAddressValue = cleanValue(hotelAddress);
  const hotelPhoneValue = cleanValue(hotelPhone, 50);
  const reservationValue = cleanReservationCode(reservationCode, 40);
  const roomTypeValue = cleanValue(roomType, 80);
  const roomCountValue = cleanValue(roomCount, 2);
  const checkInValue = toIsoDate(checkIn);
  const checkInTimeValue = toIsoTime(checkInTime);
  const checkOutValue = toIsoDate(checkOut);
  const checkOutTimeValue = toIsoTime(checkOutTime);
  if (hotelNameValue) fields.hotelName = hotelNameValue;
  if (hotelAddressValue) fields.hotelAddress = hotelAddressValue;
  if (hotelPhoneValue) fields.hotelPhone = hotelPhoneValue;
  if (reservationValue) fields.hotelReservationCode = reservationValue;
  if (roomTypeValue) fields.hotelRoomType = roomTypeValue;
  if (roomCountValue) fields.hotelRoomCount = roomCountValue;
  if (checkInValue) fields.checkInDate = checkInValue;
  if (checkInTimeValue) fields.checkInTime = checkInTimeValue;
  if (checkOutValue) fields.checkOutDate = checkOutValue;
  if (checkOutTimeValue) fields.checkOutTime = checkOutTimeValue;
  return fields;
};

const parseInsuranceDetails = (source: string): TripTravelDetails => {
  const text = normalizeText(source);
  const fields: TripTravelDetails = {};
  const provider = captureLabeledValue(text, ["INSURER", "INSURANCE PROVIDER", "SEGURADORA", "COMPANHIA DE SEGURO"], 120)
    ?? captureInline(text, /\b(ASSIST CARD|UNIVERSAL ASSISTANCE|TRAVEL ACE|CORIS|GTA|AFFINITY|ALLIANZ(?: TRAVEL)?|APRIL|CHUBB|SURA|MAPFRE|PORTO SEGURO)\b/i);
  const plan = captureLabeledValue(text, ["INSURANCE PLAN", "PLANO DE SEGURO", "PLANO", "PRODUTO"], 120);
  const validity = captureLabeledValue(text, ["COVERAGE PERIOD", "INSURANCE PERIOD", "PERIODO DE COBERTURA", "PERIODO DE VIGENCIA", "VIGENCIA", "VALIDADE DO SEGURO"], 180);
  const validityDates = validity?.match(new RegExp(datePattern.source, "gi")) ?? [];
  const emergencyPhone = capturePhoneAfterLabel(text, ["EMERGENCY PHONE", "EMERGENCY CONTACT", "TELEFONE DE EMERGENCIA", "CONTATO DE EMERGENCIA", "CENTRAL DE ASSISTENCIA", "ASSISTENCIA 24 HORAS"]);
  const coverageLines = text.split(/[\r\n]+/)
    .map((line) => cleanValue(line, 180))
    .filter((line): line is string => Boolean(line))
    .filter((line) => /(?:cobertura|coverage|despesas medicas|medical expenses|hospital|bagagem|baggage|cancelamento|cancellation|repatriacao|repatriation|acidente pessoal|personal accident)/i.test(line))
    .filter((line) => /\d/.test(line) && /(?:R\$|USD|EUR|US\$|\$|€|ate|up to|limite|limit)/i.test(line))
    .slice(0, 4);
  const providerValue = cleanValue(provider, 120);
  const planValue = cleanValue(plan, 120);
  const emergencyPhoneValue = cleanValue(emergencyPhone, 60);
  const coverageSummary = cleanValue(coverageLines.join(" • "), 500);
  if (providerValue) fields.insuranceProvider = providerValue;
  if (planValue) fields.insurancePlan = planValue;
  if (validityDates[0]) fields.insuranceStartDate = toIsoDate(validityDates[0]);
  if (validityDates[1]) fields.insuranceEndDate = toIsoDate(validityDates[1]);
  if (emergencyPhoneValue) fields.insuranceEmergencyPhone = emergencyPhoneValue;
  if (coverageSummary) fields.insuranceCoverageSummary = coverageSummary;
  return fields;
};

const parseTransferDetails = (source: string): TripTravelDetails => {
  const text = normalizeText(source);
  const fields: TripTravelDetails = {};
  const provider = captureLine(text, ["TRANSFER PROVIDER", "PROVIDER", "OPERATOR", "EMPRESA", "PRESTADOR", "FORNECEDOR"]);
  const dateValue = captureLine(text, ["TRANSFER DATE", "PICKUP DATE", "DATA DO TRANSFER", "DATA DA COLETA"]);
  const timeValue = captureLine(text, ["PICKUP TIME", "TRANSFER TIME", "HORARIO DO TRANSFER", "HORA DO TRANSFER"]);
  const pickup = captureLine(text, ["PICKUP LOCATION", "PICKUP", "PONTO DE ENCONTRO", "LOCAL DE EMBARQUE", "ORIGEM"]);
  const dropoff = captureLine(text, ["DROPOFF LOCATION", "DROPOFF", "DESTINATION", "LOCAL DE DESEMBARQUE", "DESTINO"]);
  const contact = captureLine(text, ["CONTACT", "PHONE", "TELEFONE", "MOTORISTA", "DRIVER"]);
  const reference = captureLine(text, ["BOOKING REFERENCE", "BOOKING REF", "CONFIRMATION CODE", "CODIGO DA RESERVA", "LOCALIZADOR"]);

  const providerValue = cleanValue(provider);
  const transferDate = toIsoDate(dateValue);
  const transferTime = toIsoTime(timeValue);
  const pickupValue = cleanValue(pickup);
  const dropoffValue = cleanValue(dropoff);
  const contactValue = cleanValue(contact);
  const referenceValue = cleanValue(reference, 80);
  if (providerValue) fields.transferProvider = providerValue;
  if (transferDate) fields.transferDate = transferDate;
  if (transferTime) fields.transferTime = transferTime;
  if (pickupValue) fields.transferPickupLocation = pickupValue;
  if (dropoffValue) fields.transferDropoffLocation = dropoffValue;
  if (contactValue) fields.transferContact = contactValue;
  if (referenceValue) fields.transferReference = referenceValue;
  return fields;
};

const parseDetails = (
  type: ExtractableTravelDocumentType,
  source: string,
  tripStartDate?: string,
) => {
  if (type === "FLIGHT") return parseFlightDetails(source, tripStartDate);
  if (type === "HOTEL") return parseHotelDetails(source);
  if (type === "INSURANCE") return parseInsuranceDetails(source);
  return parseTransferDetails(source);
};

const getPageText = async (page: import("pdfjs-dist").PDFPageProxy) => {
  const content = await page.getTextContent();
  return content.items.map((item) => {
    if (!("str" in item)) return "";
    return `${item.str}${item.hasEOL ? "\n" : " "}`;
  }).join("");
};

const renderPage = async (page: import("pdfjs-dist").PDFPageProxy) => {
  const baseViewport = page.getViewport({ scale: 1.5 });
  const scale = Math.min(1.5, Math.sqrt(maxCanvasPixels / (baseViewport.width * baseViewport.height)));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Não foi possível preparar o processamento OCR neste navegador.");

  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return canvas;
};

export const extractTravelDocumentDetails = async (
  file: File,
  documentType: ExtractableTravelDocumentType,
  onProgress?: (progress: ExtractionProgress) => void,
  context?: { tripStartDate?: string },
): Promise<TravelDocumentExtraction> => {
  if (file.size <= 0 || file.size > 25 * 1024 * 1024) {
    throw new Error("O PDF precisa ter até 25 MiB para leitura automática.");
  }

  const [pdfjs, pdfWorker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker.default;

  const loadingTask = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    maxImageSize: 20_000_000,
  });
  const pdf = await loadingTask.promise;
  if (pdf.numPages > maxPagesToProcess) {
    await loadingTask.destroy();
    throw new Error(`O PDF tem mais de ${maxPagesToProcess} páginas. Para protegê-lo de leituras muito demoradas, envie um arquivo menor.`);
  }

  const pageTexts: Array<{ page: number; text: string; needsOcr: boolean }> = [];
  let worker: Awaited<ReturnType<typeof import("tesseract.js").createWorker>> | undefined;
  let usedOcr = false;

  const getOcrWorker = async () => {
    if (worker) return worker;
    const { createWorker } = await import("tesseract.js");
    worker = await createWorker("por+eng", 1, {
      workerPath: `${ocrBaseUrl}/worker.min.js`,
      corePath: `${ocrBaseUrl}/core`,
      langPath: `${ocrBaseUrl}/lang`,
      workerBlobURL: false,
      gzip: true,
      logger: (progress) => {
        const pageNumber = Number(progress.jobId?.match(/page-(\d+)/)?.[1] ?? 0);
        onProgress?.({
          stage: "ocr",
          page: pageNumber,
          totalPages: pdf.numPages,
          percent: typeof progress.progress === "number" ? Math.round(progress.progress * 100) : undefined,
        });
      },
    });
    return worker;
  };

  const ocrPage = async (pageNumber: number) => {
    const page = await pdf.getPage(pageNumber);
    const canvas = await renderPage(page);
    try {
      const ocr = await getOcrWorker();
      const result = await ocr.recognize(canvas, {}, {}, `page-${pageNumber}`);
      return result.data.confidence >= minOcrConfidence ? result.data.text : "";
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }
  };

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      onProgress?.({ stage: "reading", page: pageNumber, totalPages: pdf.numPages });
      const page = await pdf.getPage(pageNumber);
      const text = await getPageText(page);
      page.cleanup();
      const needsOcr = text.replace(/\s/g, "").length < 40;
      pageTexts.push({ page: pageNumber, text, needsOcr });
      if (needsOcr) {
        pageTexts[pageTexts.length - 1].text = await ocrPage(pageNumber);
        pageTexts[pageTexts.length - 1].needsOcr = false;
        usedOcr = true;
      }
    }

    let source = pageTexts.map((item) => item.text).join("\n");
    let fields = parseDetails(documentType, source, context?.tripStartDate);
    if (Object.keys(fields).length < 2 && pageTexts.some((item) => !item.needsOcr)) {
      const digitalPages = pageTexts.filter((item) => item.text.replace(/\s/g, "").length >= 40);
      if (digitalPages.length > 0 && !usedOcr) {
        for (const item of digitalPages) {
          item.text = await ocrPage(item.page);
          usedOcr = true;
        }
        source = pageTexts.map((item) => item.text).join("\n");
        fields = { ...parseDetails(documentType, source, context?.tripStartDate), ...fields };
      }
    }

    return { fields, usedOcr, pagesProcessed: pdf.numPages };
  } finally {
    await worker?.terminate();
    await loadingTask.destroy();
  }
};
