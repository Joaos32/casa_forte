export type CountryImageKey =
  | "buenos-aires"
  | "cancun"
  | "gramado"
  | "lisbon"
  | "orlando"
  | "paris"
  | "rio"
  | "rome"
  | "santiago";

type CountryImageGroup = {
  imageKey: CountryImageKey;
  countries: string[];
};

type CountryImageEntry = {
  country: string;
  aliases?: string[];
  imageKey: CountryImageKey;
};

const COUNTRY_IMAGE_QUERIES: Record<string, string> = {
  Alemanha: "Germany Berlin landmark",
  Argentina: "Argentina Buenos Aires travel",
  Australia: "Australia Sydney travel",
  Brasil: "Brazil Rio de Janeiro travel",
  Canada: "Canada mountains travel",
  Catar: "Qatar Doha skyline",
  Chile: "Chile Santiago Andes",
  China: "China Beijing travel",
  "Coreia do Sul": "South Korea Seoul travel",
  Egito: "Egypt pyramids travel",
  Espanha: "Spain Barcelona Madrid travel",
  "Estados Unidos": "United States New York travel",
  Franca: "France Paris travel",
  Grecia: "Greece Athens Santorini travel",
  India: "India Taj Mahal travel",
  Italia: "Italy Rome travel",
  Japao: "Japan Tokyo travel",
  Marrocos: "Morocco Marrakech travel",
  Mexico: "Mexico Cancun travel",
  Noruega: "Norway fjords travel",
  Portugal: "Portugal Lisbon travel",
  "Reino Unido": "United Kingdom London travel",
  Suica: "Switzerland Alps travel",
  Tailandia: "Thailand Bangkok travel",
  Turquia: "Turkey Istanbul travel",
  Uruguai: "Uruguay Montevideo travel",
};

const COUNTRY_IMAGE_GROUPS: CountryImageGroup[] = [
  {
    imageKey: "santiago",
    countries: [
      "Afeganistao",
      "Africa do Sul",
      "Argelia",
      "Armenia",
      "Azerbaijao",
      "Bangladesh",
      "Benim",
      "Botsuana",
      "Burkina Fasso",
      "Burundi",
      "Butao",
      "Camaroes",
      "Canada",
      "Catar",
      "Cazaquistao",
      "Chade",
      "Chile",
      "Djibuti",
      "Egito",
      "Eritreia",
      "Etiopia",
      "Gambia",
      "Gana",
      "Guine",
      "Guine-Bissau",
      "Guine Equatorial",
      "Iemen",
      "India",
      "Ira",
      "Iraque",
      "Jordania",
      "Kiribati",
      "Quirguistao",
      "Laos",
      "Lesoto",
      "Liberia",
      "Libia",
      "Madagascar",
      "Malaui",
      "Mali",
      "Mauritania",
      "Mongolia",
      "Namibia",
      "Nepal",
      "Niger",
      "Nigeria",
      "Paquistao",
      "Quenia",
      "Republica Centro-Africana",
      "Republica Democratica do Congo",
      "Ruanda",
      "Senegal",
      "Serra Leoa",
      "Somalia",
      "Sudao",
      "Sudao do Sul",
      "Tadjiquistao",
      "Tanzania",
      "Togo",
      "Tunisia",
      "Turcomenistao",
      "Uganda",
      "Uzbequistao",
      "Zambia",
      "Zimbabue",
    ],
  },
  {
    imageKey: "cancun",
    countries: [
      "Antigua e Barbuda",
      "Bahamas",
      "Barbados",
      "Belize",
      "Brunei",
      "Cabo Verde",
      "Comores",
      "Costa Rica",
      "Cuba",
      "Dominica",
      "Fiji",
      "Filipinas",
      "Granada",
      "Haiti",
      "Honduras",
      "Ilhas Marshall",
      "Ilhas Salomao",
      "Jamaica",
      "Maldivas",
      "Mauricio",
      "Micronesia",
      "Nauru",
      "Palau",
      "Panama",
      "Papua-Nova Guine",
      "Republica Dominicana",
      "Samoa",
      "Santa Lucia",
      "Sao Cristovao e Nevis",
      "Sao Tome e Principe",
      "Sao Vicente e Granadinas",
      "Seicheles",
      "Sri Lanka",
      "Tonga",
      "Trinidad e Tobago",
      "Tuvalu",
      "Vanuatu",
    ],
  },
  {
    imageKey: "lisbon",
    countries: [
      "Andorra",
      "Belgica",
      "Dinamarca",
      "Espanha",
      "Irlanda",
      "Islandia",
      "Liechtenstein",
      "Luxemburgo",
      "Malta",
      "Monaco",
      "Paises Baixos",
      "Portugal",
      "Reino Unido",
      "San Marino",
      "Vaticano",
    ],
  },
  {
    imageKey: "paris",
    countries: [
      "Alemanha",
      "Austria",
      "Belarus",
      "Bulgaria",
      "Croacia",
      "Eslovaquia",
      "Eslovenia",
      "Estonia",
      "Finlandia",
      "Franca",
      "Hungria",
      "Letonia",
      "Lituania",
      "Moldavia",
      "Noruega",
      "Polonia",
      "Republica Tcheca",
      "Romenia",
      "Russia",
      "Servia",
      "Suecia",
      "Suica",
      "Ucrania",
    ],
  },
  {
    imageKey: "rome",
    countries: [
      "Albania",
      "Arabia Saudita",
      "Barein",
      "Bosnia e Herzegovina",
      "Catar",
      "Chipre",
      "Emirados Arabes Unidos",
      "Georgia",
      "Grecia",
      "Israel",
      "Italia",
      "Kosovo",
      "Kuwait",
      "Libano",
      "Macedonia do Norte",
      "Marrocos",
      "Montenegro",
      "Oma",
      "Siria",
      "Turquia",
    ],
  },
  {
    imageKey: "orlando",
    countries: [
      "Australia",
      "Canada",
      "Coreia do Sul",
      "Estados Unidos",
      "Japao",
      "Nova Zelandia",
      "Singapura",
      "Taiwan",
    ],
  },
  {
    imageKey: "buenos-aires",
    countries: [
      "Argentina",
      "Bolivia",
      "Colombia",
      "Equador",
      "El Salvador",
      "Guatemala",
      "Guiana",
      "Mexico",
      "Nicaragua",
      "Paraguai",
      "Peru",
      "Suriname",
      "Uruguai",
      "Venezuela",
    ],
  },
  {
    imageKey: "rio",
    countries: [
      "Angola",
      "Brasil",
      "Camboja",
      "Congo",
      "Costa do Marfim",
      "Gabao",
      "Mocambique",
      "Timor-Leste",
      "Vietna",
    ],
  },
  {
    imageKey: "gramado",
    countries: [
      "Coreia do Norte",
      "China",
      "Essuatini",
      "Malasia",
      "Mianmar",
      "Tailandia",
    ],
  },
];

const COUNTRY_ALIASES: Record<string, string[]> = {
  "Africa do Sul": ["South Africa"],
  Alemanha: ["Germany", "Deutschland"],
  "Arabia Saudita": ["Saudi Arabia"],
  Australia: ["Austrália"],
  Austria: ["Áustria"],
  Belgica: ["Bélgica"],
  Brasil: ["Brazil"],
  "Burkina Fasso": ["Burkina Faso"],
  "Camaroes": ["Camarões"],
  Canada: ["Canadá"],
  Catar: ["Qatar"],
  Chile: ["Chile"],
  China: ["China"],
  "Coreia do Norte": ["North Korea"],
  "Coreia do Sul": ["South Korea", "Korea"],
  "Costa do Marfim": ["Cote d Ivoire", "Ivory Coast"],
  "Emirados Arabes Unidos": ["UAE", "United Arab Emirates", "Emirados Árabes Unidos"],
  "Estados Unidos": ["EUA", "USA", "United States", "Estados Unidos da America"],
  "Essuatini": ["Suazilandia", "Swaziland", "Eswatini"],
  Franca: ["França", "France"],
  "Gra-Bretanha": ["Reino Unido"],
  Guiana: ["Guyana"],
  "Guine-Bissau": ["Guiné-Bissau"],
  "Guine Equatorial": ["Guiné Equatorial"],
  India: ["Índia"],
  Japao: ["Japão", "Japan"],
  "Macedonia do Norte": ["North Macedonia"],
  Mexico: ["México"],
  Mocambique: ["Moçambique"],
  "Paises Baixos": ["Holanda", "Netherlands", "Netherland", "Países Baixos"],
  "Papua-Nova Guine": ["Papua Nova Guine", "Papua New Guinea"],
  "Republica Centro-Africana": ["Central African Republic"],
  "Republica Democratica do Congo": ["DR Congo", "Democratic Republic of the Congo"],
  "Republica Dominicana": ["Dominican Republic"],
  "Republica Tcheca": ["Czech Republic", "Czechia"],
  Russia: ["Rússia"],
  "Sao Cristovao e Nevis": ["Sao Cristovao", "Saint Kitts and Nevis"],
  "Sao Tome e Principe": ["São Tomé e Príncipe", "Sao Tome"],
  "Sao Vicente e Granadinas": ["São Vicente e Granadinas", "Saint Vincent"],
  Seicheles: ["Seychelles"],
  Suica: ["Suíça", "Switzerland"],
  Taiwan: ["Taiwan"],
  Vietna: ["Vietnã", "Vietnam"],
};

export const COUNTRY_IMAGE_ENTRIES: CountryImageEntry[] = COUNTRY_IMAGE_GROUPS.flatMap(
  ({ imageKey, countries }) =>
    countries.map((country) => ({
      country,
      aliases: COUNTRY_ALIASES[country] ?? [],
      imageKey,
    }))
);

const normalizeCountryText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();

const candidateMatches = (value: string, candidate: string) => {
  const normalizedValue = normalizeCountryText(value);
  const normalizedCandidate = normalizeCountryText(candidate);

  if (!normalizedValue || !normalizedCandidate) return false;

  return (
    normalizedValue === normalizedCandidate ||
    normalizedValue.includes(normalizedCandidate) ||
    (normalizedValue.length >= 4 && normalizedCandidate.includes(normalizedValue))
  );
};

export const resolveCountryImageKey = (
  values: string[],
  fallback?: CountryImageKey
): CountryImageKey | undefined => {
  const usefulValues = values.filter((value) => value.trim().length > 0);
  const sortedEntries = [...COUNTRY_IMAGE_ENTRIES].sort((a, b) => {
    const longestA = Math.max(a.country.length, ...(a.aliases ?? []).map((alias) => alias.length));
    const longestB = Math.max(b.country.length, ...(b.aliases ?? []).map((alias) => alias.length));
    return longestB - longestA;
  });

  for (const entry of sortedEntries) {
    const candidates = [entry.country, ...(entry.aliases ?? [])];

    if (usefulValues.some((value) => candidates.some((candidate) => candidateMatches(value, candidate)))) {
      return entry.imageKey;
    }
  }

  return fallback;
};

export const resolveCountryImageQuery = (values: string[]) => {
  const usefulValues = values.filter((value) => value.trim().length > 0);
  const sortedEntries = [...COUNTRY_IMAGE_ENTRIES].sort((a, b) => {
    const longestA = Math.max(a.country.length, ...(a.aliases ?? []).map((alias) => alias.length));
    const longestB = Math.max(b.country.length, ...(b.aliases ?? []).map((alias) => alias.length));
    return longestB - longestA;
  });

  for (const entry of sortedEntries) {
    const candidates = [entry.country, ...(entry.aliases ?? [])];

    if (usefulValues.some((value) => candidates.some((candidate) => candidateMatches(value, candidate)))) {
      return COUNTRY_IMAGE_QUERIES[entry.country] ?? `${entry.country} travel landmark`;
    }
  }

  return undefined;
};
