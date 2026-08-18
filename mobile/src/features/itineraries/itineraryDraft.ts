import type { Trip } from "@features/trips/types";
import type { CreateItineraryInput, ItineraryActivityType } from "./types";

export type ItineraryDestinationOption = {
  countryCode: string;
  country: string;
  cities: string[];
};

export type ItineraryActivityChoice = {
  key: string;
  label: string;
  type: ItineraryActivityType;
};

export type ItineraryDraft = {
  country: string;
  city: string;
  requestedStartDate: string;
  requestedEndDate: string;
  selectedActivityKeys: string[];
  notes: string;
};

const isoCountryCodes = [
  "AF", "AX", "AL", "DZ", "AS", "AD", "AO", "AI", "AQ", "AG", "AR", "AM", "AW", "AU", "AT", "AZ",
  "BS", "BH", "BD", "BB", "BY", "BE", "BZ", "BJ", "BM", "BT", "BO", "BQ", "BA", "BW", "BV", "BR",
  "IO", "BN", "BG", "BF", "BI", "CV", "KH", "CM", "CA", "KY", "CF", "TD", "CL", "CN", "CX", "CC",
  "CO", "KM", "CG", "CD", "CK", "CR", "CI", "HR", "CU", "CW", "CY", "CZ", "DK", "DJ", "DM", "DO",
  "EC", "EG", "SV", "GQ", "ER", "EE", "SZ", "ET", "FK", "FO", "FJ", "FI", "FR", "GF", "PF", "TF",
  "GA", "GM", "GE", "DE", "GH", "GI", "GR", "GL", "GD", "GP", "GU", "GT", "GG", "GN", "GW", "GY",
  "HT", "HM", "VA", "HN", "HK", "HU", "IS", "IN", "ID", "IR", "IQ", "IE", "IM", "IL", "IT", "JM",
  "JP", "JE", "JO", "KZ", "KE", "KI", "KP", "KR", "KW", "KG", "LA", "LV", "LB", "LS", "LR", "LY",
  "LI", "LT", "LU", "MO", "MG", "MW", "MY", "MV", "ML", "MT", "MH", "MQ", "MR", "MU", "YT", "MX",
  "FM", "MD", "MC", "MN", "ME", "MS", "MA", "MZ", "MM", "NA", "NR", "NP", "NL", "NC", "NZ", "NI",
  "NE", "NG", "NU", "NF", "MK", "MP", "NO", "OM", "PK", "PW", "PS", "PA", "PG", "PY", "PE", "PH",
  "PN", "PL", "PT", "PR", "QA", "RE", "RO", "RU", "RW", "BL", "SH", "KN", "LC", "MF", "PM", "VC",
  "WS", "SM", "ST", "SA", "SN", "RS", "SC", "SL", "SG", "SX", "SK", "SI", "SB", "SO", "ZA", "GS",
  "SS", "ES", "LK", "SD", "SR", "SJ", "SE", "CH", "SY", "TW", "TJ", "TZ", "TH", "TL", "TG", "TK",
  "TO", "TT", "TN", "TR", "TM", "TC", "TV", "UG", "UA", "AE", "GB", "US", "UM", "UY", "UZ", "VU",
  "VE", "VN", "VG", "VI", "WF", "EH", "YE", "ZM", "ZW"
];

const countryNameFallbacks: Record<string, string> = {
  AD: "Andorra",
  AE: "Emirados Arabes Unidos",
  AF: "Afeganistao",
  AG: "Antigua e Barbuda",
  AI: "Anguila",
  AL: "Albania",
  AM: "Armenia",
  AO: "Angola",
  AQ: "Antartida",
  AR: "Argentina",
  AS: "Samoa Americana",
  AT: "Austria",
  AU: "Australia",
  AW: "Aruba",
  AX: "Ilhas Aland",
  AZ: "Azerbaijao",
  BA: "Bosnia e Herzegovina",
  BB: "Barbados",
  BD: "Bangladesh",
  BE: "Belgica",
  BF: "Burkina Faso",
  BG: "Bulgaria",
  BH: "Bahrein",
  BI: "Burundi",
  BJ: "Benin",
  BL: "Sao Bartolomeu",
  BM: "Bermudas",
  BN: "Brunei",
  BO: "Bolivia",
  BQ: "Caribe Neerlandes",
  BR: "Brasil",
  BS: "Bahamas",
  BT: "Butao",
  BV: "Ilha Bouvet",
  BW: "Botsuana",
  BY: "Belarus",
  BZ: "Belize",
  CA: "Canada",
  CC: "Ilhas Cocos",
  CD: "Congo - Kinshasa",
  CF: "Republica Centro-Africana",
  CG: "Congo - Brazzaville",
  CH: "Suica",
  CI: "Costa do Marfim",
  CK: "Ilhas Cook",
  CL: "Chile",
  CM: "Camaroes",
  CN: "China",
  CO: "Colombia",
  CR: "Costa Rica",
  CU: "Cuba",
  CV: "Cabo Verde",
  CW: "Curacao",
  CX: "Ilha Christmas",
  CY: "Chipre",
  CZ: "Tchequia",
  DE: "Alemanha",
  DJ: "Djibuti",
  DK: "Dinamarca",
  DM: "Dominica",
  DO: "Republica Dominicana",
  DZ: "Argelia",
  EC: "Equador",
  EE: "Estonia",
  EG: "Egito",
  EH: "Saara Ocidental",
  ER: "Eritreia",
  ES: "Espanha",
  ET: "Etiopia",
  FI: "Finlandia",
  FJ: "Fiji",
  FK: "Ilhas Malvinas",
  FM: "Micronesia",
  FO: "Ilhas Faroe",
  FR: "Franca",
  GA: "Gabao",
  GB: "Reino Unido",
  GD: "Granada",
  GE: "Georgia",
  GF: "Guiana Francesa",
  GG: "Guernsey",
  GH: "Gana",
  GI: "Gibraltar",
  GL: "Groenlandia",
  GM: "Gambia",
  GN: "Guine",
  GP: "Guadalupe",
  GQ: "Guine Equatorial",
  GR: "Grecia",
  GS: "Ilhas Georgia do Sul e Sandwich do Sul",
  GT: "Guatemala",
  GU: "Guam",
  GW: "Guine-Bissau",
  GY: "Guiana",
  HK: "Hong Kong",
  HM: "Ilha Heard e Ilhas McDonald",
  HN: "Honduras",
  HR: "Croacia",
  HT: "Haiti",
  HU: "Hungria",
  ID: "Indonesia",
  IE: "Irlanda",
  IL: "Israel",
  IM: "Ilha de Man",
  IN: "India",
  IO: "Territorio Britanico do Oceano Indico",
  IQ: "Iraque",
  IR: "Ira",
  IS: "Islandia",
  IT: "Italia",
  JE: "Jersey",
  JM: "Jamaica",
  JO: "Jordania",
  JP: "Japao",
  KE: "Quenia",
  KG: "Quirguistao",
  KH: "Camboja",
  KI: "Kiribati",
  KM: "Comores",
  KN: "Sao Cristovao e Nevis",
  KP: "Coreia do Norte",
  KR: "Coreia do Sul",
  KW: "Kuwait",
  KY: "Ilhas Cayman",
  KZ: "Cazaquistao",
  LA: "Laos",
  LB: "Libano",
  LC: "Santa Lucia",
  LI: "Liechtenstein",
  LK: "Sri Lanka",
  LR: "Liberia",
  LS: "Lesoto",
  LT: "Lituania",
  LU: "Luxemburgo",
  LV: "Letonia",
  LY: "Libia",
  MA: "Marrocos",
  MC: "Monaco",
  MD: "Moldavia",
  ME: "Montenegro",
  MF: "Sao Martinho",
  MG: "Madagascar",
  MH: "Ilhas Marshall",
  MK: "Macedonia do Norte",
  ML: "Mali",
  MM: "Myanmar",
  MN: "Mongolia",
  MO: "Macau",
  MP: "Ilhas Marianas do Norte",
  MQ: "Martinica",
  MR: "Mauritania",
  MS: "Montserrat",
  MT: "Malta",
  MU: "Mauricio",
  MV: "Maldivas",
  MW: "Malawi",
  MX: "Mexico",
  MY: "Malasia",
  MZ: "Mocambique",
  NA: "Namibia",
  NC: "Nova Caledonia",
  NE: "Niger",
  NF: "Ilha Norfolk",
  NG: "Nigeria",
  NI: "Nicaragua",
  NL: "Paises Baixos",
  NO: "Noruega",
  NP: "Nepal",
  NR: "Nauru",
  NU: "Niue",
  NZ: "Nova Zelandia",
  OM: "Oma",
  PA: "Panama",
  PE: "Peru",
  PF: "Polinesia Francesa",
  PG: "Papua-Nova Guine",
  PH: "Filipinas",
  PK: "Paquistao",
  PL: "Polonia",
  PM: "Saint Pierre e Miquelon",
  PN: "Ilhas Pitcairn",
  PR: "Porto Rico",
  PS: "Palestina",
  PT: "Portugal",
  PW: "Palau",
  PY: "Paraguai",
  QA: "Catar",
  RE: "Reuniao",
  RO: "Romenia",
  RS: "Servia",
  RU: "Russia",
  RW: "Ruanda",
  SA: "Arabia Saudita",
  SB: "Ilhas Salomao",
  SC: "Seicheles",
  SD: "Sudao",
  SE: "Suecia",
  SG: "Singapura",
  SH: "Santa Helena",
  SI: "Eslovenia",
  SJ: "Svalbard e Jan Mayen",
  SK: "Eslovaquia",
  SL: "Serra Leoa",
  SM: "San Marino",
  SN: "Senegal",
  SO: "Somalia",
  SR: "Suriname",
  SS: "Sudao do Sul",
  ST: "Sao Tome e Principe",
  SV: "El Salvador",
  SX: "Sint Maarten",
  SY: "Siria",
  SZ: "Essuatini",
  TC: "Ilhas Turcas e Caicos",
  TD: "Chade",
  TF: "Terras Austrais Francesas",
  TG: "Togo",
  TH: "Tailandia",
  TJ: "Tajiquistao",
  TK: "Toquelau",
  TL: "Timor-Leste",
  TM: "Turcomenistao",
  TN: "Tunisia",
  TO: "Tonga",
  TR: "Turquia",
  TT: "Trinidad e Tobago",
  TV: "Tuvalu",
  TW: "Taiwan",
  TZ: "Tanzania",
  UA: "Ucrania",
  UG: "Uganda",
  UM: "Ilhas Menores Distantes dos Estados Unidos",
  US: "Estados Unidos",
  UY: "Uruguai",
  UZ: "Uzbequistao",
  VA: "Vaticano",
  VC: "Sao Vicente e Granadinas",
  VE: "Venezuela",
  VG: "Ilhas Virgens Britanicas",
  VI: "Ilhas Virgens Americanas",
  VN: "Vietna",
  VU: "Vanuatu",
  WF: "Wallis e Futuna",
  WS: "Samoa",
  YE: "Iemen",
  YT: "Mayotte",
  ZA: "Africa do Sul",
  ZM: "Zambia",
  ZW: "Zimbabue"
};

const citySuggestionsByCountryCode: Record<string, string[]> = {
  AR: ["Buenos Aires", "Mendoza", "Bariloche", "El Calafate", "Ushuaia", "Cordoba", "Salta", "Puerto Iguazu"],
  AU: ["Sydney", "Melbourne", "Brisbane", "Gold Coast", "Cairns", "Perth", "Adelaide"],
  BR: ["Rio de Janeiro", "Sao Paulo", "Gramado", "Foz do Iguacu", "Salvador", "Recife", "Fortaleza", "Natal", "Maceio", "Florianopolis", "Brasilia", "Belo Horizonte", "Bonito", "Manaus"],
  CA: ["Toronto", "Vancouver", "Montreal", "Quebec", "Ottawa", "Calgary", "Banff", "Niagara Falls"],
  CH: ["Zurique", "Genebra", "Lucerna", "Interlaken", "Zermatt", "Berna", "Lausanne"],
  CL: ["Santiago", "Valparaiso", "Atacama", "Puerto Varas", "Torres del Paine", "Vina del Mar", "Ilha de Pascoa"],
  CO: ["Bogota", "Cartagena", "Medellin", "San Andres", "Santa Marta", "Cali"],
  CR: ["San Jose", "La Fortuna", "Manuel Antonio", "Tamarindo", "Monteverde"],
  CU: ["Havana", "Varadero", "Trinidad", "Cayo Coco"],
  DE: ["Berlim", "Munique", "Frankfurt", "Hamburgo", "Colonia", "Heidelberg", "Dresden", "Nuremberg"],
  DO: ["Punta Cana", "Santo Domingo", "La Romana", "Samana"],
  EG: ["Cairo", "Luxor", "Aswan", "Alexandria", "Hurghada", "Sharm El Sheikh"],
  ES: ["Madrid", "Barcelona", "Sevilha", "Valencia", "Granada", "Malaga", "Mallorca", "Ibiza", "San Sebastian"],
  FR: ["Paris", "Nice", "Lyon", "Bordeaux", "Marselha", "Cannes", "Strasbourg", "Vale do Loire"],
  GB: ["Londres", "Edimburgo", "Manchester", "Liverpool", "Bath", "Oxford", "Cambridge", "Belfast"],
  GR: ["Atenas", "Santorini", "Mykonos", "Creta", "Rodes", "Meteora", "Corfu"],
  ID: ["Bali", "Jakarta", "Lombok", "Yogyakarta", "Ubud", "Ilhas Gili"],
  IT: ["Roma", "Veneza", "Florenca", "Milao", "Napoles", "Costa Amalfitana", "Sicilia", "Toscana", "Verona", "Bolonha"],
  JP: ["Toquio", "Quioto", "Osaka", "Hiroshima", "Nara", "Sapporo", "Hakone", "Okinawa"],
  KR: ["Seul", "Busan", "Jeju", "Gyeongju", "Incheon"],
  MA: ["Marrakech", "Casablanca", "Fez", "Rabat", "Chefchaouen", "Deserto do Saara"],
  MV: ["Male", "Atol Baa", "Atol Ari", "Atol Lhaviyani"],
  MX: ["Cancun", "Cidade do Mexico", "Tulum", "Playa del Carmen", "Cozumel", "Los Cabos", "Guadalajara", "Oaxaca"],
  NL: ["Amsterdam", "Rotterdam", "Haia", "Utrecht", "Maastricht", "Eindhoven"],
  NZ: ["Auckland", "Queenstown", "Wellington", "Rotorua", "Christchurch", "Milford Sound"],
  PE: ["Lima", "Cusco", "Machu Picchu", "Arequipa", "Vale Sagrado", "Puno", "Paracas"],
  PT: ["Lisboa", "Porto", "Algarve", "Sintra", "Coimbra", "Braga", "Evora", "Madeira", "Acores"],
  TH: ["Bangkok", "Phuket", "Chiang Mai", "Krabi", "Koh Samui", "Ayutthaya"],
  TR: ["Istambul", "Capadocia", "Antalya", "Izmir", "Bodrum", "Pamukkale"],
  US: ["Orlando", "Miami", "Nova York", "Los Angeles", "Las Vegas", "San Francisco", "Chicago", "Washington", "Boston", "Honolulu", "Seattle"],
  UY: ["Montevideo", "Punta del Este", "Colonia del Sacramento", "Jose Ignacio", "Carmelo"],
  ZA: ["Cape Town", "Johannesburg", "Kruger", "Durban", "Stellenbosch", "Garden Route"]
};

const regionDisplayNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["pt-BR"], { type: "region" })
    : null;

const getCountryName = (countryCode: string) =>
  countryNameFallbacks[countryCode] ?? regionDisplayNames?.of(countryCode) ?? countryCode;

const normalizeDestinationText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export const itineraryDestinationOptions: ItineraryDestinationOption[] = isoCountryCodes
  .map((countryCode) => ({
    countryCode,
    country: getCountryName(countryCode),
    cities: citySuggestionsByCountryCode[countryCode] ?? []
  }))
  .sort((first, second) =>
    normalizeDestinationText(first.country).localeCompare(normalizeDestinationText(second.country))
  );

export const itineraryActivityChoices: ItineraryActivityChoice[] = [
  { key: "tour-city", label: "City tour", type: "TOUR" },
  { key: "museum", label: "Museus e cultura", type: "TOUR" },
  { key: "restaurant", label: "Restaurantes", type: "RESTAURANT" },
  { key: "shopping", label: "Compras", type: "FREE_TIME" },
  { key: "beach", label: "Praias", type: "FREE_TIME" },
  { key: "parks", label: "Parques e atracoes", type: "TOUR" },
  { key: "nightlife", label: "Vida noturna", type: "FREE_TIME" },
  { key: "transfer", label: "Transfer privativo", type: "TRANSFER" },
  { key: "flight", label: "Voos", type: "FLIGHT" },
  { key: "hotel", label: "Hotel", type: "HOTEL" }
];

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const getTripName = (trip: Pick<Trip, "destination" | "title">) =>
  trip.destination ?? trip.title ?? "Viagem";

const getDateTimestamp = (value: string) => {
  if (!datePattern.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

const formatDateForMessage = (value: string) => {
  const timestamp = getDateTimestamp(value);

  if (timestamp === null) {
    return value;
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(timestamp));
};

export const buildItineraryTitle = (draft: Pick<ItineraryDraft, "country" | "city">) =>
  `Roteiro ${draft.city} - ${draft.country}`;

export const getSelectedActivityChoices = (draft: Pick<ItineraryDraft, "selectedActivityKeys">) =>
  itineraryActivityChoices.filter((choice) => draft.selectedActivityKeys.includes(choice.key));

export const validateItineraryDraft = (draft: ItineraryDraft) => {
  if (!draft.country) {
    return "Selecione o pais do roteiro.";
  }

  if (!draft.city) {
    return "Selecione a cidade do roteiro.";
  }

  const startTimestamp = getDateTimestamp(draft.requestedStartDate);
  const endTimestamp = getDateTimestamp(draft.requestedEndDate);

  if (startTimestamp === null || endTimestamp === null) {
    return "Selecione o dia de inicio e o dia final da viagem.";
  }

  if (endTimestamp < startTimestamp) {
    return "O dia final da viagem deve ser depois do inicio.";
  }

  if (getSelectedActivityChoices(draft).length === 0) {
    return "Selecione pelo menos uma atividade.";
  }

  return null;
};

export const buildCreateItineraryInput = (
  tripId: string,
  draft: ItineraryDraft
): CreateItineraryInput => {
  const selectedActivities = getSelectedActivityChoices(draft);
  const notes = draft.notes.trim();

  return {
    tripId,
    title: buildItineraryTitle(draft),
    days: [
      {
        date: draft.requestedStartDate,
        summary: [
          `Periodo solicitado: ${draft.requestedStartDate} a ${draft.requestedEndDate}`,
          notes ? `Observacoes: ${notes}` : undefined
        ]
          .filter(Boolean)
          .join(". "),
        activities: selectedActivities.map((activity) => ({
          title: activity.label,
          type: activity.type,
          location: { name: `${draft.city}, ${draft.country}` }
        }))
      }
    ]
  };
};

export const buildQuoteRequestMessage = (trip: Trip, draft: ItineraryDraft) => {
  const selectedActivities = getSelectedActivityChoices(draft);
  const lines = [
    "Ola, gostaria de solicitar uma cotacao para este roteiro.",
    `Viagem de referencia: ${getTripName(trip)}`,
    `Destino desejado: ${draft.city}, ${draft.country}`,
    `Periodo desejado: ${formatDateForMessage(draft.requestedStartDate)} a ${formatDateForMessage(
      draft.requestedEndDate
    )}`,
    "",
    "Atividades selecionadas:",
    ...selectedActivities.map((activity) => `- ${activity.label}`)
  ];

  const notes = draft.notes.trim();

  if (notes) {
    lines.push("");
    lines.push(`Observacoes: ${notes}`);
  }

  return lines.join("\n");
};
