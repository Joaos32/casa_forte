import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Compass,
  Globe2,
  ListChecks,
  LocateFixed,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  ItineraryActivity,
  ItineraryActivityType,
  ItineraryDay,
  ItineraryPace,
  ItineraryRequest,
  Trip,
} from "../../types";
import { formatDate, formatPeriod, isClientVisibleTrip } from "../../mock";
import { resolveCountryImageKey } from "../../data/countryImageCatalog";
import type { Coordinates } from "../../data/countryCoordinates";
import { resolveCountryCoordinates } from "../../data/countryCoordinates";
import { openConsultantWhatsApp } from "../../utils/browserActions";
import worldRouteMapImage from "../../assets/world-route-map.png";
import { usePortalData } from "../../data/PortalDataContext";

const PACE_OPTIONS: Array<{ value: ItineraryPace; label: string; description: string }> = [
  { value: "LEVE", label: "Leve", description: "Mais pausas" },
  { value: "EQUILIBRADO", label: "Equilibrado", description: "Ritmo ideal" },
  { value: "INTENSO", label: "Intenso", description: "Dia cheio" },
];

const INTEREST_OPTIONS = [
  "Cultura",
  "Gastronomia",
  "Natureza",
  "Compras",
  "Família",
  "Romance",
  "Praia",
  "Bem-estar",
];

const MIN_ITINERARY_DAYS = 1;
const MAX_ITINERARY_DAYS = 30;

type DestinationProfile = {
  city: string;
  country: string;
  aliases?: string[];
  countryAliases?: string[];
  imageKey: string;
  coordinates?: Coordinates;
  subtitle: string;
  arrivalTitle: string;
  firstLookTitle: string;
  welcomeDinnerTitle: string;
  finalMorningTitle: string;
  lastExperienceTitle: string;
  highlights: string[];
  interestSuggestions: Partial<Record<string, string[]>>;
};

const DESTINATION_PROFILES: DestinationProfile[] = [
  {
    city: "Tóquio",
    country: "Japão",
    aliases: ["Tokyo", "Toquio", "Tóquio", "Tokio"],
    countryAliases: ["Japan"],
    imageKey: "santiago",
    coordinates: { lat: 35.6762, lng: 139.6503 },
    subtitle: "Roteiro urbano entre tradição, gastronomia e bairros icônicos de Tóquio.",
    arrivalTitle: "Chegada em Tóquio e deslocamento ao hotel",
    firstLookTitle: "Primeiro contato com Shibuya e Harajuku",
    welcomeDinnerTitle: "Jantar em izakaya ou casa de ramen",
    finalMorningTitle: "Check-out e organização final em Tóquio",
    lastExperienceTitle: "Últimas compras em Ginza ou Shinjuku",
    highlights: ["Shibuya", "Asakusa", "Ginza", "Shinjuku", "Ueno", "Harajuku"],
    interestSuggestions: {
      "Bem-estar": [
        "Pausa em jardim japonês ou onsen urbano",
        "Caminhada tranquila pelo Parque Ueno",
        "Fim de tarde livre para descanso no hotel",
      ],
      Compras: [
        "Compras em Ginza e lojas conceito",
        "Eletrônicos e cultura pop em Akihabara",
        "Moda e boutiques em Omotesando",
      ],
      Cultura: [
        "Templo Senso-ji e ruas históricas de Asakusa",
        "Cerimônia do chá e jardins tradicionais",
        "Museu ou galeria com curadoria japonesa",
      ],
      Família: [
        "Experiência interativa em Odaiba",
        "Passeio leve por parques e lojas temáticas",
        "Dia com atrações acessíveis para toda a família",
      ],
      Gastronomia: [
        "Ramen ou sushi em bairro tradicional",
        "Tour gastronômico por Shinjuku",
        "Degustação em izakaya selecionado",
      ],
      Natureza: [
        "Jardins do Palácio Imperial",
        "Passeio pelo Parque Yoyogi",
        "Mirante com vista para a cidade",
      ],
      Romance: [
        "Jantar com vista para a skyline de Tóquio",
        "Passeio noturno por Ginza",
        "Experiência privativa em restaurante japonês",
      ],
    },
  },
  {
    city: "Berlim",
    country: "Alemanha",
    aliases: ["Berlin"],
    countryAliases: ["Germany", "Deutschland"],
    imageKey: "paris",
    coordinates: { lat: 52.52, lng: 13.405 },
    subtitle: "Roteiro urbano por história, design, gastronomia e bairros criativos de Berlim.",
    arrivalTitle: "Chegada em Berlim e deslocamento ao hotel",
    firstLookTitle: "Primeiro contato com Mitte e Portão de Brandemburgo",
    welcomeDinnerTitle: "Jantar em restaurante alemão contemporâneo",
    finalMorningTitle: "Check-out e organização final em Berlim",
    lastExperienceTitle: "Últimas compras ou café em Prenzlauer Berg",
    highlights: ["Mitte", "Portão de Brandemburgo", "Ilha dos Museus", "Kreuzberg", "Prenzlauer Berg"],
    interestSuggestions: {
      "Bem-estar": [
        "Caminhada tranquila pelo Tiergarten",
        "Pausa em café reservado em Prenzlauer Berg",
        "Fim de tarde livre para descanso no hotel",
      ],
      Compras: [
        "Lojas de design em Mitte",
        "Boutiques e marcas locais em Prenzlauer Berg",
        "Tempo livre na Kurfurstendamm",
      ],
      Cultura: [
        "Ilha dos Museus com ingresso programado",
        "Portão de Brandemburgo e memória histórica",
        "East Side Gallery e arte urbana",
      ],
      Família: [
        "Passeio leve pelo Tiergarten",
        "Experiência interativa em museu selecionado",
        "Rota confortável por pontos clássicos de Berlim",
      ],
      Gastronomia: [
        "Almoço em mercado gastronômico local",
        "Jantar alemão contemporâneo",
        "Degustação por Kreuzberg",
      ],
      Natureza: [
        "Manhã no Tiergarten",
        "Passeio ao ar livre pelas margens do Spree",
        "Mirante com vista para Berlim",
      ],
      Romance: [
        "Jantar reservado em Mitte",
        "Fim de tarde as margens do Spree",
        "Experiência privativa com vista da cidade",
      ],
    },
  },
  {
    city: "Rio de Janeiro",
    country: "Brasil",
    aliases: ["Rio"],
    countryAliases: ["Brazil"],
    imageKey: "rio",
    coordinates: { lat: -22.9068, lng: -43.1729 },
    subtitle: "Dias leves entre praia, paisagens clássicas e sabores cariocas.",
    arrivalTitle: "Chegada ao Rio e deslocamento ao hotel",
    firstLookTitle: "Caminhada leve pela orla",
    welcomeDinnerTitle: "Jantar de boas-vindas em Ipanema",
    finalMorningTitle: "Check-out e organização final no Rio",
    lastExperienceTitle: "Último passeio pela orla ou compras rápidas",
    highlights: ["Cristo Redentor", "Pão de Açúcar", "Jardim Botânico", "Ipanema"],
    interestSuggestions: {},
  },
  {
    city: "Lisboa",
    country: "Portugal",
    aliases: ["Lisbon"],
    imageKey: "lisbon",
    coordinates: { lat: 38.7223, lng: -9.1393 },
    subtitle: "Roteiro charmoso por miradouros, bairros históricos e boa mesa portuguesa.",
    arrivalTitle: "Chegada em Lisboa e traslado ao hotel",
    firstLookTitle: "Primeiro passeio por Baixa e Chiado",
    welcomeDinnerTitle: "Jantar português com reserva especial",
    finalMorningTitle: "Check-out e organização final em Lisboa",
    lastExperienceTitle: "Última caminhada por Belém ou compras locais",
    highlights: ["Alfama", "Belém", "Chiado", "Parque das Nações"],
    interestSuggestions: {},
  },
  {
    city: "Cancún",
    country: "México",
    aliases: ["Cancún"],
    countryAliases: ["México"],
    imageKey: "cancun",
    coordinates: { lat: 21.1619, lng: -86.8515 },
    subtitle: "Praia, mar caribenho e experiências entre ilhas, cenotes e descanso.",
    arrivalTitle: "Chegada em Cancún e traslado ao resort",
    firstLookTitle: "Primeiro passeio pela Zona Hotelera",
    welcomeDinnerTitle: "Jantar frente ao mar",
    finalMorningTitle: "Check-out e organização final em Cancún",
    lastExperienceTitle: "Manhã livre no resort ou compras rápidas",
    highlights: ["Isla Mujeres", "Zona Hotelera", "Tulum", "cenotes"],
    interestSuggestions: {},
  },
  {
    city: "Gramado",
    country: "Brasil",
    imageKey: "gramado",
    coordinates: { lat: -29.373, lng: -50.876 },
    subtitle: "Serra, gastronomia e experiências acolhedoras para curtir com calma.",
    arrivalTitle: "Chegada em Gramado e acomodação no hotel",
    firstLookTitle: "Passeio pelo centro de Gramado",
    welcomeDinnerTitle: "Sequência de fondue ou jantar serrano",
    finalMorningTitle: "Check-out e organização final na serra",
    lastExperienceTitle: "Última volta pelo centro ou lojas locais",
    highlights: ["Lago Negro", "Centro de Gramado", "Vale dos Vinhedos", "Canela"],
    interestSuggestions: {},
  },
  {
    city: "Buenos Aires",
    country: "Argentina",
    aliases: ["Bs As"],
    imageKey: "buenos-aires",
    coordinates: { lat: -34.6037, lng: -58.3816 },
    subtitle: "Cultura portenha, gastronomia e bairros elegantes em ritmo confortável.",
    arrivalTitle: "Chegada em Buenos Aires e traslado ao hotel",
    firstLookTitle: "Primeira caminhada por Recoleta",
    welcomeDinnerTitle: "Jantar portenho com reserva",
    finalMorningTitle: "Check-out e organização final em Buenos Aires",
    lastExperienceTitle: "Último café ou compras em Palermo",
    highlights: ["Recoleta", "Palermo Soho", "Puerto Madero", "San Telmo"],
    interestSuggestions: {},
  },
  {
    city: "Roma",
    country: "Itália",
    aliases: ["Rome"],
    countryAliases: ["Itália", "Italy"],
    imageKey: "rome",
    coordinates: { lat: 41.9028, lng: 12.4964 },
    subtitle: "História, massas e ruas clássicas em uma viagem cheia de memória.",
    arrivalTitle: "Chegada em Roma e traslado ao hotel",
    firstLookTitle: "Passeio leve por Trastevere",
    welcomeDinnerTitle: "Jantar italiano com massa fresca",
    finalMorningTitle: "Check-out e organização final em Roma",
    lastExperienceTitle: "Última caminhada por fontes e praças históricas",
    highlights: ["Coliseu", "Trastevere", "Fontana di Trevi", "Vaticano"],
    interestSuggestions: {},
  },
  {
    city: "Paris",
    country: "França",
    countryAliases: ["França", "France"],
    imageKey: "paris",
    coordinates: { lat: 48.8566, lng: 2.3522 },
    subtitle: "Arte, gastronomia e bairros clássicos em uma experiência parisiense.",
    arrivalTitle: "Chegada em Paris e traslado ao hotel",
    firstLookTitle: "Primeiro passeio por Saint-Germain",
    welcomeDinnerTitle: "Jantar francês com reserva",
    finalMorningTitle: "Check-out e organização final em Paris",
    lastExperienceTitle: "Últimas compras ou café em Montmartre",
    highlights: ["Montmartre", "Museu do Louvre", "Torre Eiffel", "Saint-Germain"],
    interestSuggestions: {},
  },
  {
    city: "Orlando",
    country: "Estados Unidos",
    countryAliases: ["EUA", "USA", "United States", "Estados Unidos da América"],
    imageKey: "orlando",
    coordinates: { lat: 28.5383, lng: -81.3792 },
    subtitle: "Parques, compras e experiências para uma viagem prática e divertida.",
    arrivalTitle: "Chegada em Orlando e retirada do transporte",
    firstLookTitle: "Primeira volta por Disney Springs",
    welcomeDinnerTitle: "Jantar em área de entretenimento",
    finalMorningTitle: "Check-out e organização final em Orlando",
    lastExperienceTitle: "Últimas compras ou passeio leve",
    highlights: ["Disney Springs", "Universal CityWalk", "Lake Buena Vista", "International Drive"],
    interestSuggestions: {},
  },
  {
    city: "Santiago",
    country: "Chile",
    imageKey: "santiago",
    coordinates: { lat: -33.4489, lng: -70.6693 },
    subtitle: "Cordilheira, vinho e vida urbana em uma agenda equilibrada.",
    arrivalTitle: "Chegada em Santiago e traslado ao hotel",
    firstLookTitle: "Primeiro passeio por Lastarria",
    welcomeDinnerTitle: "Jantar chileno com vinhos locais",
    finalMorningTitle: "Check-out e organização final em Santiago",
    lastExperienceTitle: "Última caminhada por Providencia",
    highlights: ["Cerro San Cristobal", "Lastarria", "Valle Nevado", "Providencia"],
    interestSuggestions: {},
  },
];

const DESTINATION_OPTIONS = DESTINATION_PROFILES.map(({ city, country, imageKey }) => ({
  city,
  country,
  imageKey,
}));

const ACTIVITY_TYPE_OPTIONS: Array<{ value: ItineraryActivityType; label: string }> = [
  { value: "TOUR", label: "Passeio" },
  { value: "RESTAURANT", label: "Gastronomia" },
  { value: "TRANSFER", label: "Transfer" },
  { value: "FREE_TIME", label: "Livre" },
  { value: "EXPERIENCE", label: "Experiência" },
];

const ACTIVITY_TYPE_LABELS: Record<ItineraryActivityType, string> = {
  EXPERIENCE: "Experiência",
  FREE_TIME: "Tempo livre",
  RESTAURANT: "Gastronomia",
  TOUR: "Passeio",
  TRANSFER: "Transfer",
};

const TYPE_COLORS: Record<ItineraryActivityType, string> = {
  EXPERIENCE: "bg-sea/10 text-sea",
  FREE_TIME: "bg-champagne/60 text-burgundy",
  RESTAURANT: "bg-coral/10 text-coral",
  TOUR: "bg-pine/10 text-pine",
  TRANSFER: "bg-burgundy/10 text-burgundy",
};

const INTEREST_ACTIVITY_TYPE: Record<string, ItineraryActivityType> = {
  "Bem-estar": "FREE_TIME",
  Compras: "FREE_TIME",
  Cultura: "TOUR",
  Família: "EXPERIENCE",
  Gastronomia: "RESTAURANT",
  Natureza: "TOUR",
  Praia: "FREE_TIME",
  Romance: "EXPERIENCE",
};

const INTEREST_SUGGESTIONS: Record<string, string[]> = {
  "Bem-estar": [
    "Pausa com spa ou piscina no hotel",
    "Caminhada leve com parada para café",
    "Fim de tarde livre para descanso",
  ],
  Compras: [
    "Tempo livre em lojas selecionadas",
    "Passeio por bairro comercial",
    "Visita a marcas locais e souvenirs",
  ],
  Cultura: [
    "Passeio guiado por {highlight}",
    "Visita cultural no centro histórico",
    "Museu ou ponto histórico com entrada reservada",
  ],
  Família: [
    "Atração leve para toda a família",
    "Passeio com estrutura confortável",
    "Experiência interativa em {destination}",
  ],
  Gastronomia: [
    "Almoço em restaurante local recomendado",
    "Jantar com menu regional",
    "Degustação especial em {destination}",
  ],
  Natureza: [
    "Passeio ao ar livre em {highlight}",
    "Mirante e fotos no fim da tarde",
    "Rota panorâmica com parada para descanso",
  ],
  Praia: [
    "Manhã de praia com estrutura reservada",
    "Fim de tarde no litoral",
    "Passeio de barco ou orla em {destination}",
  ],
  Romance: [
    "Jantar reservado para o casal",
    "Experiência privativa em {highlight}",
    "Fim de tarde com vista especial",
  ],
};

const paceLabels: Record<ItineraryPace, string> = {
  EQUILIBRADO: "Equilibrado",
  INTENSO: "Intenso",
  LEVE: "Leve",
};

const pad = (value: number) => String(value).padStart(2, "0");

const toIsoDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const parseLocalDate = (value: string) => new Date(`${value}T00:00:00`);

const getStorageKey = (tripId: string) => `casa-forte-itinerary-${tripId}`;

const getDestinationCity = (destination: string) => destination.split("-")[0]?.trim() || destination;

const parseDestinationParts = (destination: string) => {
  const [city, country] = destination.split("-").map((part) => part.trim());

  return {
    city: city || destination.trim(),
    country: country || "",
  };
};

const normalizeDestinationText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();

const normalizedMatches = (value: string, candidates: Array<string | undefined>) => {
  const normalizedValue = normalizeDestinationText(value);

  if (!normalizedValue) return false;

  return candidates.filter(Boolean).some((candidate) => {
    const normalizedCandidate = normalizeDestinationText(candidate ?? "");

    return (
      normalizedValue === normalizedCandidate ||
      normalizedValue.includes(normalizedCandidate) ||
      (normalizedValue.length >= 3 && normalizedCandidate.includes(normalizedValue))
    );
  });
};

const buildDestinationName = (city: string, country: string, fallback: string) => {
  const cleanCity = city.trim();
  const cleanCountry = country.trim();

  if (!cleanCity) return fallback;
  return cleanCountry ? `${cleanCity} - ${cleanCountry}` : cleanCity;
};

const findDestinationOption = (city: string, country: string) => {
  const profile = findDestinationProfile(city, country);

  if (!profile) return undefined;

  return DESTINATION_OPTIONS.find((option) => {
    return option.city === profile.city && option.country === profile.country;
  });
};

const getDestinationOptionValue = (city: string, country: string) => {
  const option = findDestinationOption(city, country);
  return option ? `${option.city}|${option.country}` : "CUSTOM";
};

const findDestinationProfile = (city: string, country: string) => {
  const normalizedCountry = normalizeDestinationText(country);
  const typedDestination = `${city} ${country}`;

  const matches = DESTINATION_PROFILES.filter((profile) => {
    const cityCandidates = [profile.city, ...(profile.aliases ?? [])];
    const countryCandidates = [profile.country, ...(profile.countryAliases ?? [])];
    const cityMatches =
      normalizedMatches(city, cityCandidates) || normalizedMatches(typedDestination, cityCandidates);
    const countryMatches =
      !normalizedCountry ||
      normalizedMatches(country, countryCandidates) ||
      normalizedMatches(typedDestination, countryCandidates);

    return cityMatches && countryMatches;
  });

  return matches[0];
};

const inferImageKeyForDestination = (city: string, country: string, fallback: string) => {
  const value = `${normalizeDestinationText(city)} ${normalizeDestinationText(country)}`;

  if (
    value.includes("japao") ||
    value.includes("japan") ||
    value.includes("tokyo") ||
    value.includes("toquio") ||
    value.includes("tokio")
  ) {
    return "santiago";
  }

  if (value.includes("portugal") || value.includes("lisboa")) return "lisbon";
  if (value.includes("espanha") || value.includes("spain") || value.includes("madrid")) return "lisbon";
  if (value.includes("barcelona")) return "lisbon";
  if (value.includes("mexico") || value.includes("cancun")) return "cancun";
  if (value.includes("punta cana") || value.includes("república dominicana")) return "cancun";
  if (value.includes("argentina") || value.includes("buenos")) return "buenos-aires";
  if (value.includes("uruguai") || value.includes("uruguay") || value.includes("montevideo")) {
    return "buenos-aires";
  }
  if (value.includes("italia") || value.includes("italy") || value.includes("roma")) return "rome";
  if (value.includes("franca") || value.includes("france") || value.includes("paris")) return "paris";
  if (
    value.includes("alemanha") ||
    value.includes("germany") ||
    value.includes("deutschland") ||
    value.includes("berlin") ||
    value.includes("berlim")
  ) {
    return "paris";
  }
  if (
    value.includes("reino unido") ||
    value.includes("inglaterra") ||
    value.includes("london") ||
    value.includes("londres") ||
    value.includes("amsterdam") ||
    value.includes("holanda") ||
    value.includes("netherlands")
  ) {
    return "paris";
  }
  if (value.includes("chile") || value.includes("santiago")) return "santiago";
  if (
    value.includes("estados unidos") ||
    value.includes("eua") ||
    value.includes("usa") ||
    value.includes("miami") ||
    value.includes("nova york") ||
    value.includes("new york")
  ) {
    return "orlando";
  }

  if (value.includes("brasil") || value.includes("brazil")) {
    if (value.includes("gramado") || value.includes("canela")) return "gramado";
    return "rio";
  }

  const countryImageKey = resolveCountryImageKey([country, city, value], undefined);

  if (countryImageKey) {
    return countryImageKey;
  }

  return fallback || "lisbon";
};

const buildCustomDestinationProfile = (
  trip: Trip,
  city: string,
  country: string
): DestinationProfile => {
  const cleanCity = city.trim();
  const cleanCountry = country.trim();
  const destinationCity = cleanCity || cleanCountry || getDestinationCity(trip.destination);
  const destinationCountry = cleanCity ? cleanCountry : "";
  const destination = cleanCity
    ? buildDestinationName(cleanCity, cleanCountry, trip.destination)
    : cleanCountry || trip.destination;
  const coordinates = resolveCountryCoordinates([
    cleanCity,
    cleanCountry,
    destination,
    trip.destination,
  ]);

  return {
    city: destinationCity,
    country: destinationCountry,
    imageKey: inferImageKeyForDestination(destinationCity, destinationCountry, trip.imageKey),
    coordinates,
    subtitle: `Roteiro personalizado para explorar ${destination} com conforto e ritmo bem planejado.`,
    arrivalTitle: `Chegada em ${destinationCity} e deslocamento ao hotel`,
    firstLookTitle: `Primeiro reconhecimento em ${destinationCity}`,
    welcomeDinnerTitle: `Jantar de boas-vindas em ${destinationCity}`,
    finalMorningTitle: `Check-out e organização final em ${destinationCity}`,
    lastExperienceTitle: `Última experiência em ${destinationCity}`,
    highlights: [
      `centro de ${destinationCity}`,
      "bairro recomendado",
      "ponto panorâmico",
      "área gastronômica",
    ],
    interestSuggestions: {},
  };
};

const getDestinationProfile = (trip: Trip, city: string, country: string) => {
  return findDestinationProfile(city, country) ?? buildCustomDestinationProfile(trip, city, country);
};

const createPlanningTrip = (trip: Trip, city: string, country: string): Trip => {
  const profile = getDestinationProfile(trip, city, country);
  const knownProfile = findDestinationProfile(city, country);
  const destination = knownProfile
    ? `${profile.city} - ${profile.country}`
    : city.trim()
      ? buildDestinationName(city, country, trip.destination)
      : country.trim()
        ? country.trim()
        : trip.destination;

  return {
    ...trip,
    destination,
    imageKey: profile.imageKey,
  };
};

const clampItineraryDays = (value: number) => {
  if (!Number.isFinite(value)) return MIN_ITINERARY_DAYS;
  return Math.min(MAX_ITINERARY_DAYS, Math.max(MIN_ITINERARY_DAYS, Math.round(value)));
};

const getBaseTripDayCount = (trip: Trip) => {
  const start = parseLocalDate(trip.startDate);
  const end = parseLocalDate(trip.endDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return MIN_ITINERARY_DAYS;
  }

  return clampItineraryDays(Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
};

const getTripDates = (trip: Trip, dayCount = getBaseTripDayCount(trip)) => {
  const start = parseLocalDate(trip.startDate);
  const daysToCreate = clampItineraryDays(dayCount);

  if (Number.isNaN(start.getTime())) {
    return Array.from({ length: daysToCreate }, (_, index) =>
      index === 0 ? trip.startDate || "Dia 1" : `Dia ${index + 1}`
    );
  }

  const dates: string[] = [];
  const cursor = new Date(start);

  while (dates.length < daysToCreate) {
    dates.push(toIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
};

const getPaceTimes = (pace: ItineraryPace) => {
  if (pace === "LEVE") return ["10:00", "15:30", "19:30"];
  if (pace === "INTENSO") return ["08:30", "13:30", "18:30"];
  return ["09:30", "14:30", "19:30"];
};

const pickHighlight = (profile: DestinationProfile, seed: number) => {
  const highlights = profile.highlights.length > 0
    ? profile.highlights
    : [profile.city, "centro histórico", "região principal"];

  return highlights[seed % highlights.length];
};

const pickSuggestion = (profile: DestinationProfile, interest: string, seed: number) => {
  const suggestions =
    profile.interestSuggestions[interest] ??
    INTEREST_SUGGESTIONS[interest] ??
    INTEREST_SUGGESTIONS.Cultura;

  return suggestions[seed % suggestions.length]
    .replace("{destination}", profile.city)
    .replace("{highlight}", pickHighlight(profile, seed));
};

const buildActivitiesForDay = (
  trip: Trip,
  dayIndex: number,
  dayCount: number,
  interests: string[],
  pace: ItineraryPace
): ItineraryActivity[] => {
  const destinationParts = parseDestinationParts(trip.destination);
  const profile = getDestinationProfile(trip, destinationParts.city, destinationParts.country);
  const city = profile.city;
  const times = getPaceTimes(pace);
  const selected = interests.length > 0 ? interests : ["Cultura", "Gastronomia"];

  if (dayIndex === 0) {
    return [
      {
        time: times[0],
        title: profile.arrivalTitle,
        type: "TRANSFER",
        location: city,
        notes: "Confirmar horário de chegada e bagagens.",
      },
      {
        time: times[1],
        title: profile.firstLookTitle,
        type: "FREE_TIME",
        location: pickHighlight(profile, dayIndex + 1),
        notes: "Boa opção para sentir o ritmo do destino.",
      },
      {
        time: times[2],
        title: profile.welcomeDinnerTitle,
        type: "RESTAURANT",
        location: city,
        notes: "Reserva sugerida pelo consultor.",
      },
    ];
  }

  if (dayIndex === dayCount - 1) {
    return [
      {
        time: times[0],
        title: profile.finalMorningTitle,
        type: "FREE_TIME",
        location: trip.hotelName ?? city,
        notes: "Conferir documentos, malas e horário de saída.",
      },
      {
        time: times[1],
        title: profile.lastExperienceTitle,
        type: "FREE_TIME",
        location: pickHighlight(profile, dayIndex + 2),
        notes: "Manter agenda flexível antes do retorno.",
      },
      {
        time: times[2],
        title: "Transfer de retorno",
        type: "TRANSFER",
        location: city,
        notes: "Horário ajustado conforme voo ou próxima etapa.",
      },
    ];
  }

  return times.map((time, slotIndex) => {
    const interest = selected[(dayIndex + slotIndex) % selected.length];

    return {
      time,
      title: pickSuggestion(profile, interest, dayIndex + slotIndex),
      type: INTEREST_ACTIVITY_TYPE[interest] ?? "EXPERIENCE",
      location: pickHighlight(profile, dayIndex + slotIndex),
      notes:
        pace === "INTENSO"
          ? "Comprar ingressos e reservar deslocamentos com antecedência."
          : "Manter tempo confortável entre deslocamentos.",
    };
  });
};

const createDraftDays = (
  trip: Trip,
  interests: string[],
  pace: ItineraryPace,
  dayCount: number
): ItineraryDay[] => {
  const dates = getTripDates(trip, dayCount);
  const destinationParts = parseDestinationParts(trip.destination);
  const profile = getDestinationProfile(trip, destinationParts.city, destinationParts.country);

  return dates.map((date, index) => {
    const dayNumber = index + 1;
    const selected = interests.length > 0 ? interests : ["Cultura", "Gastronomia"];

    return {
      date,
      title:
        index === 0
          ? `Chegada em ${profile.city}`
          : index === dates.length - 1
            ? `Despedida de ${profile.city}`
            : `Dia ${dayNumber}: ${pickHighlight(profile, index)} e experiências locais`,
      summary: `Ritmo ${paceLabels[pace].toLowerCase()} em ${profile.city}, com foco em ${selected
        .slice(0, 3)
        .join(", ")}.`,
      activities: buildActivitiesForDay(trip, index, dates.length, selected, pace),
    };
  });
};

const buildConsultantMessage = (itinerary: ItineraryRequest) => {
  const dayLines = itinerary.days
    .slice(0, 7)
    .map((day) => {
      const activities = day.activities
        .map((activity) => `${activity.time} ${activity.title}`)
        .join(" | ");

      return `- ${formatDate(day.date)}: ${activities}`;
    })
    .join("\n");
  const remaining =
    itinerary.days.length > 7
      ? `\n+ ${itinerary.days.length - 7} dia(s) adicionais no portal.`
      : "";

  return [
    `Olá, gostaria de validar este roteiro para ${itinerary.destination}.`,
    `Ritmo: ${paceLabels[itinerary.pace]}.`,
    `Interesses: ${itinerary.interests.join(", ") || "a definir"}.`,
    itinerary.notes ? `Observações: ${itinerary.notes}.` : "",
    "",
    dayLines,
    remaining,
  ]
    .filter(Boolean)
    .join("\n");
};

type RoutePoint = Coordinates & {
  label: string;
};

const DEFAULT_CLIENT_LOCATION: RoutePoint = {
  label: "Origem aproximada",
  lat: -8.0476,
  lng: -34.877,
};

const FALLBACK_DESTINATION: RoutePoint = {
  label: "Destino",
  lat: 20,
  lng: 0,
};

const formatCoordinate = (value: number, axis: "lat" | "lng") => {
  const direction = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "L" : "O";
  return `${Math.abs(value).toFixed(1)} ${direction}`;
};

const calculateDistanceKm = (origin: Coordinates, destination: Coordinates) => {
  const earthRadiusKm = 6371;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const originLat = toRadians(origin.lat);
  const destinationLat = toRadians(destination.lat);
  const latDelta = toRadians(destination.lat - origin.lat);
  const lngDelta = toRadians(destination.lng - origin.lng);
  const haversine =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(originLat) * Math.cos(destinationLat) * Math.sin(lngDelta / 2) ** 2;

  return Math.round(earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine)));
};

const WorldRouteMap = ({
  origin,
  destination,
  locationSource,
  onRefreshLocation,
}: {
  origin: RoutePoint;
  destination: RoutePoint;
  locationSource: "pending" | "device" | "fallback";
  onRefreshLocation: () => void;
}) => {
  const originLabel = locationSource === "device" ? "Origem atual" : "Origem aproximada";
  const distanceLabel = new Intl.NumberFormat("pt-BR").format(
    calculateDistanceKm(origin, destination)
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-pine via-[#155f58] to-[#0f302b]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_42%,rgba(255,255,255,0.18),transparent_34%)]" />
      <div className="absolute bottom-6 right-6 top-24 hidden w-[62%] max-w-[920px] overflow-hidden rounded-[28px] border border-white/60 bg-white/95 shadow-hero backdrop-blur-sm lg:block">
        <div className="absolute left-5 top-5 z-10">
          <p className="text-[10px] font-black uppercase tracking-wide text-muted">Mapa ilustrativo</p>
          <p className="mt-1 text-sm font-black text-ink">Rota da viagem</p>
        </div>
        <div className="absolute bottom-[128px] left-4 right-4 top-14 overflow-hidden rounded-2xl bg-[#F8FCFF]">
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,135,214,0.06)_1px,transparent_1px),linear-gradient(0deg,rgba(8,135,214,0.06)_1px,transparent_1px)] bg-[length:96px_72px]" />
          <img
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-contain p-3"
            src={worldRouteMapImage}
          />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#F8FCFF] to-transparent" />
        </div>

        <div className="absolute bottom-4 left-4 right-4 z-10 rounded-2xl border border-[#D8E6F2] bg-white/96 p-3 text-ink shadow-card backdrop-blur-md">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_minmax(0,1fr)_164px] lg:items-center">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wide text-muted">{originLabel}</p>
              <p className="mt-1 truncate text-sm font-black">{origin.label}</p>
              <p className="mt-1 text-[11px] font-bold text-muted">
                {formatCoordinate(origin.lat, "lat")} / {formatCoordinate(origin.lng, "lng")}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-center text-[10px] font-black uppercase tracking-wide text-muted">
                Distancia estimada
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-full bg-[#0887D6] ring-4 ring-[#0887D6]/10" />
                <span className="h-px min-w-8 flex-1 border-t border-dashed border-[#0887D6]/45" />
                <span className="shrink-0 rounded-full bg-pine px-3 py-1.5 text-[10px] font-black text-white shadow-sm">
                  {distanceLabel} km
                </span>
                <span className="h-px min-w-8 flex-1 border-t border-dashed border-burgundy/45" />
                <span className="h-3 w-3 shrink-0 rounded-full bg-burgundy ring-4 ring-burgundy/10" />
              </div>
            </div>
            <div className="min-w-0 lg:text-right">
              <p className="text-[10px] font-black uppercase tracking-wide text-muted">Destino final</p>
              <p className="mt-1 truncate text-sm font-black">{destination.label}</p>
              <p className="mt-1 text-[11px] font-bold text-muted">
                {formatCoordinate(destination.lat, "lat")} / {formatCoordinate(destination.lng, "lng")}
              </p>
            </div>
            <button
              className="pointer-events-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-pine px-4 text-xs font-extrabold text-white shadow-card transition hover:bg-sea"
              onClick={onRefreshLocation}
            >
              <LocateFixed className="h-4 w-4" />
              Atualizar origem
            </button>
          </div>
        </div>
      </div>

      <div className="absolute bottom-5 left-5 right-5 z-10 rounded-3xl border border-[#D8E6F2] bg-white/95 p-4 text-ink shadow-card backdrop-blur-md lg:hidden">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wide text-muted">{originLabel}</p>
            <p className="mt-1 truncate text-sm font-black">{origin.label}</p>
            <p className="mt-1 text-[11px] font-bold text-muted">
              {formatCoordinate(origin.lat, "lat")} / {formatCoordinate(origin.lng, "lng")}
            </p>
          </div>
          <div className="min-w-0 sm:text-right">
            <p className="text-[10px] font-black uppercase tracking-wide text-muted">Destino final</p>
            <p className="mt-1 truncate text-sm font-black">{destination.label}</p>
            <p className="mt-1 text-[11px] font-bold text-muted">
              {formatCoordinate(destination.lat, "lat")} / {formatCoordinate(destination.lng, "lng")}
            </p>
          </div>
        </div>
        <div className="my-4 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#0887D6]" />
          <span className="h-px flex-1 border-t border-dashed border-[#0887D6]/45" />
          <span className="rounded-full bg-pine px-2 py-1 text-[10px] font-black text-white">
            {distanceLabel} km
          </span>
          <span className="h-px flex-1 border-t border-dashed border-burgundy/45" />
          <span className="h-2.5 w-2.5 rounded-full bg-burgundy ring-2 ring-white" />
        </div>
        <button
          className="pointer-events-auto inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-pine px-4 py-3 text-xs font-extrabold text-white shadow-card transition hover:bg-sea"
          onClick={onRefreshLocation}
        >
          <LocateFixed className="h-4 w-4" />
          Atualizar origem
        </button>
      </div>
    </div>
  );
};

export default function ClientItineraryBuilder() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const { trips } = usePortalData();
  const trip = useMemo(
    () => trips.find((candidate) => candidate.tripId === tripId && isClientVisibleTrip(candidate)),
    [tripId, trips]
  );
  const [destinationCity, setDestinationCity] = useState("");
  const [destinationCountry, setDestinationCountry] = useState("");
  const [travelDayCount, setTravelDayCount] = useState(MIN_ITINERARY_DAYS);
  const [pace, setPace] = useState<ItineraryPace>("EQUILIBRADO");
  const [interests, setInterests] = useState<string[]>(["Cultura", "Gastronomia"]);
  const [notes, setNotes] = useState("");
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [createdItinerary, setCreatedItinerary] = useState<ItineraryRequest | null>(null);
  const [clientLocation, setClientLocation] = useState<RoutePoint>(DEFAULT_CLIENT_LOCATION);
  const [locationSource, setLocationSource] = useState<"pending" | "device" | "fallback">("pending");

  useEffect(() => {
    if (!trip) return;

    const persisted = window.localStorage.getItem(getStorageKey(trip.tripId));

    if (persisted) {
      try {
        const parsed = JSON.parse(persisted) as ItineraryRequest;
        const parsedDestination = parseDestinationParts(parsed.destination);
        const persistedDayCount = (parsed.dayCount ?? parsed.days.length) || getBaseTripDayCount(trip);

        setDestinationCity(parsed.destinationCity || parsedDestination.city);
        setDestinationCountry(parsed.destinationCountry || parsedDestination.country);
        setTravelDayCount(clampItineraryDays(persistedDayCount));
        setPace(parsed.pace);
        setInterests(parsed.interests);
        setNotes(parsed.notes);
        setDays(parsed.days);
        setCreatedItinerary(parsed);
        return;
      } catch {
        window.localStorage.removeItem(getStorageKey(trip.tripId));
      }
    }

    const initialInterests = ["Cultura", "Gastronomia"];
    const initialDestination = parseDestinationParts(trip.destination);
    const initialDayCount = getBaseTripDayCount(trip);
    const initialPlanningTrip = createPlanningTrip(
      trip,
      initialDestination.city,
      initialDestination.country
    );

    setDestinationCity(initialDestination.city);
    setDestinationCountry(initialDestination.country);
    setTravelDayCount(initialDayCount);
    setPace("EQUILIBRADO");
    setInterests(initialInterests);
    setNotes("");
    setDays(createDraftDays(initialPlanningTrip, initialInterests, "EQUILIBRADO", initialDayCount));
    setCreatedItinerary(null);
  }, [trip]);

  const planningTrip = useMemo(() => {
    if (!trip) return null;
    return createPlanningTrip(trip, destinationCity, destinationCountry);
  }, [destinationCity, destinationCountry, trip]);
  const plannedProfile = planningTrip
    ? getDestinationProfile(planningTrip, destinationCity, destinationCountry)
    : null;
  const duration = travelDayCount;
  const plannedDestination = planningTrip?.destination ?? trip?.destination ?? "";
  const heroSubtitle = plannedProfile?.subtitle ?? trip?.title ?? "Roteiro personalizado";
  const destinationCoordinates =
    plannedProfile?.coordinates ??
    resolveCountryCoordinates([destinationCountry, destinationCity, plannedDestination]) ??
    FALLBACK_DESTINATION;
  const destinationRoutePoint: RoutePoint = {
    label: plannedDestination || "Destino final",
    lat: destinationCoordinates.lat,
    lng: destinationCoordinates.lng,
  };
  const destinationOptionValue = getDestinationOptionValue(destinationCity, destinationCountry);
  const destinationCityLabel = destinationCity.trim() || getDestinationCity(plannedDestination);
  const selectedPace = PACE_OPTIONS.find((option) => option.value === pace);

  const requestClientLocation = () => {
    if (!navigator.geolocation) {
      setLocationSource("fallback");
      setClientLocation(DEFAULT_CLIENT_LOCATION);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setClientLocation({
          label: "Localização do aparelho",
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocationSource("device");
      },
      () => {
        setLocationSource("fallback");
        setClientLocation(DEFAULT_CLIENT_LOCATION);
      },
      { enableHighAccuracy: true, maximumAge: 600000, timeout: 8000 }
    );
  };

  useEffect(() => {
    requestClientLocation();
  }, []);

  const toggleInterest = (interest: string) => {
    setInterests((current) =>
      current.includes(interest)
        ? current.filter((item) => item !== interest)
        : [...current, interest]
    );
  };

  const generateItineraryForDestination = (
    city = destinationCity,
    country = destinationCountry,
    dayCount = travelDayCount
  ) => {
    if (!trip) return;

    const draftTrip = createPlanningTrip(trip, city, country);

    setDays(createDraftDays(draftTrip, interests, pace, dayCount));
    setCreatedItinerary(null);
  };

  const regenerateItinerary = () => {
    generateItineraryForDestination();
  };

  const handleTravelDayCountChange = (value: number) => {
    const nextDayCount = clampItineraryDays(value);

    setTravelDayCount(nextDayCount);
    setCreatedItinerary(null);

    if (days.length > 0) {
      generateItineraryForDestination(destinationCity, destinationCountry, nextDayCount);
    }
  };

  const handleDestinationOptionChange = (value: string) => {
    if (value === "CUSTOM") return;

    const [city, country] = value.split("|");

    setDestinationCity(city);
    setDestinationCountry(country);
    generateItineraryForDestination(city, country);
  };

  const handleDestinationCityChange = (value: string) => {
    const profile = findDestinationProfile(value, destinationCountry) ?? findDestinationProfile(value, "");
    const nextCountry = profile ? profile.country : destinationCountry;

    setDestinationCity(value);
    setDestinationCountry(nextCountry);
    setDays([]);
    setCreatedItinerary(null);
  };

  const handleDestinationCountryChange = (value: string) => {
    const profile = findDestinationProfile(destinationCity, value);

    setDestinationCountry(profile ? profile.country : value);
    setDays([]);
    setCreatedItinerary(null);
  };

  const updateDayField = (
    dayIndex: number,
    field: keyof Pick<ItineraryDay, "title" | "summary">,
    value: string
  ) => {
    setDays((current) =>
      current.map((day, index) => (index === dayIndex ? { ...day, [field]: value } : day))
    );
    setCreatedItinerary(null);
  };

  const updateActivityField = <K extends keyof ItineraryActivity>(
    dayIndex: number,
    activityIndex: number,
    field: K,
    value: ItineraryActivity[K]
  ) => {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        return {
          ...day,
          activities: day.activities.map((activity, currentActivityIndex) =>
            currentActivityIndex === activityIndex
              ? { ...activity, [field]: value }
              : activity
          ),
        };
      })
    );
    setCreatedItinerary(null);
  };

  const addActivity = (dayIndex: number) => {
    if (!trip) return;

    setDays((current) =>
      current.map((day, index) =>
        index === dayIndex
          ? {
              ...day,
              activities: [
                ...day.activities,
                {
                  time: "16:00",
                  title: "Nova experiência",
                  type: "EXPERIENCE",
                  location: destinationCityLabel,
                  notes: "Detalhes a confirmar com o consultor.",
                },
              ],
            }
          : day
      )
    );
    setCreatedItinerary(null);
  };

  const removeActivity = (dayIndex: number, activityIndex: number) => {
    setDays((current) =>
      current.map((day, index) =>
        index === dayIndex
          ? {
              ...day,
              activities: day.activities.filter((_, currentActivityIndex) => {
                return currentActivityIndex !== activityIndex;
              }),
            }
          : day
      )
    );
    setCreatedItinerary(null);
  };

  const buildItinerary = (status: ItineraryRequest["status"]) => {
    if (!trip || !planningTrip) return null;

    return {
      itineraryId: createdItinerary?.itineraryId ?? `roteiro-${trip.tripId}-${Date.now()}`,
      tripId: trip.tripId,
      destination: planningTrip.destination,
      destinationCity: destinationCityLabel,
      destinationCountry: destinationCountry.trim(),
      dayCount: travelDayCount,
      pace,
      interests,
      notes,
      days,
      createdAt: new Date().toISOString(),
      status,
    };
  };

  const persistItinerary = (status: ItineraryRequest["status"]) => {
    if (!trip) return null;

    const itinerary = buildItinerary(status);

    if (!itinerary) return null;

    window.localStorage.setItem(getStorageKey(trip.tripId), JSON.stringify(itinerary));
    setCreatedItinerary(itinerary);
    return itinerary;
  };

  const saveItinerary = () => {
    persistItinerary("DRAFT");
  };

  const sendToConsultant = () => {
    const itinerary = persistItinerary("REQUESTED");

    if (!itinerary) return;

    openConsultantWhatsApp(buildConsultantMessage(itinerary));
  };

  if (!trip) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-sm font-bold text-muted">Viagem não encontrada.</p>
        <button className="btn-primary mt-4" onClick={() => navigate("/client/trips")}>
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-5 lg:px-8 lg:py-6 xl:px-10 2xl:px-12">
      <section className="relative mb-5 min-h-[560px] overflow-hidden rounded-3xl shadow-hero md:min-h-[480px] xl:min-h-[500px]">
        <WorldRouteMap
          destination={destinationRoutePoint}
          locationSource={locationSource === "pending" ? "fallback" : locationSource}
          onRefreshLocation={requestClientLocation}
          origin={clientLocation}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/82 via-ink/26 to-transparent" />
        <div className="relative flex min-h-[560px] flex-col justify-between gap-6 p-5 text-white sm:p-6 md:min-h-[480px] xl:min-h-[500px]">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <button
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs font-extrabold text-white backdrop-blur transition hover:bg-white/25"
              onClick={() => navigate(`/client/trips/${trip.tripId}`)}
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar para viagem
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-pine shadow-card transition hover:bg-champagne"
                onClick={saveItinerary}
              >
                <Save className="h-4 w-4" />
                Salvar roteiro
              </button>
              <button
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy px-4 py-2.5 text-sm font-extrabold text-white shadow-card transition hover:bg-wine"
                onClick={sendToConsultant}
              >
                <Send className="h-4 w-4 text-champagne" />
                Enviar ao consultor
              </button>
            </div>
          </div>

          <div className="max-w-3xl pb-52 md:pb-28 lg:max-w-[620px] xl:max-w-2xl">
            <div className="mb-3 flex flex-wrap gap-2">
              <span className="status-badge bg-white/15 text-white ring-1 ring-white/20">
                {formatPeriod(trip)}
              </span>
              <span className="status-badge bg-champagne text-burgundy">
                {duration} {duration === 1 ? "dia" : "dias"}
              </span>
            </div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold text-champagne backdrop-blur">
              <Globe2 className="h-3.5 w-3.5" />
              Rota internacional
            </p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl">
              {plannedDestination}
            </h1>
            <p className="mt-3 max-w-xl text-sm font-bold leading-6 text-white/80">
              {heroSubtitle}
            </p>
          </div>
        </div>
      </section>

      <section className="surface mb-5 p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="icon-tile text-sea">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <p className="label-row">Primeiro passo</p>
              <h2 className="mt-1 text-xl font-black text-ink">Escolha cidade e país</h2>
              <p className="mt-1 text-xs font-bold leading-5 text-muted">
                A sugestão de roteiro será montada para o destino escolhido.
              </p>
            </div>
          </div>
          <span className="status-badge bg-sea/10 text-sea">{plannedDestination}</span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(200px,0.85fr)_minmax(0,1fr)_minmax(0,1fr)_150px_220px]">
          <label className="block">
            <span className="label-row">Sugestões</span>
            <select
              className="mt-1 h-12 w-full rounded-xl border border-line bg-cream px-3 text-sm font-black text-ink outline-none transition focus:border-gold focus:bg-white"
              value={destinationOptionValue}
              onChange={(event) => handleDestinationOptionChange(event.target.value)}
            >
              <option value="CUSTOM">Destino personalizado</option>
              {DESTINATION_OPTIONS.map((option) => (
                <option key={`${option.city}-${option.country}`} value={`${option.city}|${option.country}`}>
                  {option.city} - {option.country}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="label-row">Cidade</span>
            <input
              className="mt-1 h-12 w-full rounded-xl border border-line bg-white px-3 text-sm font-black text-ink outline-none transition focus:border-gold"
              placeholder="Ex: Lisboa"
              value={destinationCity}
              onChange={(event) => handleDestinationCityChange(event.target.value)}
            />
          </label>

          <label className="block">
            <span className="label-row">País</span>
            <input
              className="mt-1 h-12 w-full rounded-xl border border-line bg-white px-3 text-sm font-black text-ink outline-none transition focus:border-gold"
              placeholder="Ex: Portugal"
              value={destinationCountry}
              onChange={(event) => handleDestinationCountryChange(event.target.value)}
            />
          </label>

          <label className="block">
            <span className="label-row">Dias da viagem</span>
            <input
              className="mt-1 h-12 w-full rounded-xl border border-line bg-white px-3 text-sm font-black text-ink outline-none transition focus:border-gold"
              max={MAX_ITINERARY_DAYS}
              min={MIN_ITINERARY_DAYS}
              type="number"
              value={travelDayCount}
              onChange={(event) => handleTravelDayCountChange(event.target.valueAsNumber)}
            />
          </label>

          <button
            className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-pine px-4 text-sm font-extrabold text-white transition hover:bg-sea md:col-span-2 xl:col-span-1 xl:mt-5"
            onClick={regenerateItinerary}
          >
            <Sparkles className="h-4 w-4 text-champagne" />
            Gerar sugestão
          </button>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_390px] 2xl:grid-cols-[minmax(0,1fr)_420px]">
        <main className="min-w-0 space-y-5">
          <section className="surface p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-black text-ink">Dias do roteiro</h2>
                <p className="mt-1 text-xs font-bold text-muted">
                  {days.length} {days.length === 1 ? "dia planejado" : "dias planejados"}
                </p>
              </div>
              <button
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-pine px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-sea"
                onClick={regenerateItinerary}
              >
                <RefreshCw className="h-4 w-4" />
                Gerar sugestão
              </button>
            </div>

            <div className="space-y-4">
              {days.length > 0 ? (
                days.map((day, dayIndex) => (
                <article
                  key={day.date}
                  className="overflow-hidden rounded-2xl border border-line bg-porcelain"
                >
                  <div className="border-b border-line bg-white/75 p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div className="flex min-w-0 flex-1 gap-3">
                        <span className="icon-tile flex-shrink-0 text-sea">
                          <CalendarDays className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="label-row">Dia {dayIndex + 1}</p>
                          <input
                            className="mt-1 w-full rounded-xl border border-transparent bg-transparent px-0 text-lg font-black text-ink outline-none transition focus:border-line focus:bg-white focus:px-3 focus:py-2"
                            value={day.title}
                            onChange={(event) =>
                              updateDayField(dayIndex, "title", event.target.value)
                            }
                          />
                          <p className="mt-1 text-xs font-bold text-muted">
                            {formatDate(day.date)}
                          </p>
                        </div>
                      </div>
                      <span className="status-badge bg-sea/10 text-sea">
                        {selectedPace?.label ?? "Roteiro"}
                      </span>
                    </div>
                    <textarea
                      className="mt-3 min-h-[72px] w-full resize-none rounded-xl border border-line bg-white/80 p-3 text-sm font-semibold leading-6 text-muted outline-none transition focus:border-gold focus:bg-white"
                      value={day.summary}
                      onChange={(event) =>
                        updateDayField(dayIndex, "summary", event.target.value)
                      }
                    />
                  </div>

                  <div className="space-y-3 p-4">
                    {day.activities.map((activity, activityIndex) => (
                      <div
                        key={`${day.date}-${activityIndex}`}
                        className="grid gap-3 rounded-2xl border border-line bg-white/75 p-3 md:grid-cols-[116px_minmax(0,1fr)_170px_44px]"
                      >
                        <label className="block">
                          <span className="label-row">Horário</span>
                          <input
                            className="mt-1 h-11 w-full rounded-xl border border-line bg-cream px-3 text-sm font-black text-ink outline-none transition focus:border-gold focus:bg-white"
                            type="time"
                            value={activity.time}
                            onChange={(event) =>
                              updateActivityField(
                                dayIndex,
                                activityIndex,
                                "time",
                                event.target.value
                              )
                            }
                          />
                        </label>

                        <div className="min-w-0">
                          <span
                            className={`mb-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${
                              TYPE_COLORS[activity.type]
                            }`}
                          >
                            {ACTIVITY_TYPE_LABELS[activity.type]}
                          </span>
                          <input
                            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-black text-ink outline-none transition focus:border-gold"
                            value={activity.title}
                            onChange={(event) =>
                              updateActivityField(
                                dayIndex,
                                activityIndex,
                                "title",
                                event.target.value
                              )
                            }
                          />
                          <div className="mt-2 grid gap-2 lg:grid-cols-2">
                            <label className="block">
                              <span className="label-row">Local</span>
                              <input
                                className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2 text-xs font-bold text-ink outline-none transition focus:border-gold focus:bg-white"
                                value={activity.location}
                                onChange={(event) =>
                                  updateActivityField(
                                    dayIndex,
                                    activityIndex,
                                    "location",
                                    event.target.value
                                  )
                                }
                              />
                            </label>
                            <label className="block">
                              <span className="label-row">Observação</span>
                              <input
                                className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2 text-xs font-bold text-ink outline-none transition focus:border-gold focus:bg-white"
                                value={activity.notes}
                                onChange={(event) =>
                                  updateActivityField(
                                    dayIndex,
                                    activityIndex,
                                    "notes",
                                    event.target.value
                                  )
                                }
                              />
                            </label>
                          </div>
                        </div>

                        <label className="block">
                          <span className="label-row">Tipo</span>
                          <select
                            className="mt-1 h-11 w-full rounded-xl border border-line bg-cream px-3 text-xs font-black text-ink outline-none transition focus:border-gold focus:bg-white"
                            value={activity.type}
                            onChange={(event) =>
                              updateActivityField(
                                dayIndex,
                                activityIndex,
                                "type",
                                event.target.value as ItineraryActivityType
                              )
                            }
                          >
                            {ACTIVITY_TYPE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <button
                          aria-label="Remover atividade"
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-cream text-burgundy transition hover:bg-burgundy hover:text-white disabled:cursor-not-allowed disabled:opacity-40 md:self-end"
                          disabled={day.activities.length <= 1}
                          onClick={() => removeActivity(dayIndex, activityIndex)}
                          title="Remover atividade"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}

                    <button
                      className="inline-flex items-center gap-2 rounded-xl border border-dashed border-gold/70 bg-champagne/35 px-4 py-2.5 text-xs font-extrabold text-burgundy transition hover:bg-champagne"
                      onClick={() => addActivity(dayIndex)}
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar atividade
                    </button>
                  </div>
                </article>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-gold/70 bg-champagne/25 p-8 text-center">
                  <MapPin className="mx-auto h-10 w-10 text-gold" />
                  <p className="mt-4 text-base font-black text-ink">
                    Escolha a cidade para gerar a sugestão.
                  </p>
                  <p className="mt-2 text-sm font-semibold text-muted">
                    O roteiro será preenchido com dias, horários e experiências do destino.
                  </p>
                </div>
              )}
            </div>
          </section>
        </main>

        <aside className="space-y-5 xl:sticky xl:top-5 xl:max-h-[calc(100vh-2.5rem)] supports-[height:100dvh]:xl:max-h-[calc(100dvh-2.5rem)] xl:self-start xl:overflow-y-auto xl:overscroll-contain">
          <section className="surface p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="icon-tile text-sea">
                <Compass className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-ink">Preferências</h2>
                <p className="mt-1 text-xs font-bold text-muted">{plannedDestination}</p>
              </div>
            </div>

            <div>
              <p className="label-row mb-2">Ritmo</p>
              <div className="grid grid-cols-3 gap-2">
                {PACE_OPTIONS.map((option) => {
                  const active = pace === option.value;

                  return (
                    <button
                      key={option.value}
                      className={`min-h-[72px] rounded-2xl border px-2 py-3 text-center transition ${
                        active
                          ? "border-burgundy bg-burgundy text-white shadow-card"
                          : "border-line bg-white/75 text-muted hover:bg-white"
                      }`}
                      onClick={() => {
                        setPace(option.value);
                        setCreatedItinerary(null);
                      }}
                    >
                      <span className="block text-xs font-black">{option.label}</span>
                      <span
                        className={`mt-1 block text-[10px] font-bold ${
                          active ? "text-white/70" : "text-muted"
                        }`}
                      >
                        {option.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <p className="label-row mb-2">Interesses</p>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((interest) => {
                  const active = interests.includes(interest);

                  return (
                    <button
                      key={interest}
                      className={`rounded-full border px-3 py-2 text-xs font-extrabold transition ${
                        active
                          ? "border-pine bg-pine text-white"
                          : "border-line bg-white/75 text-muted hover:bg-white hover:text-ink"
                      }`}
                      onClick={() => {
                        toggleInterest(interest);
                        setCreatedItinerary(null);
                      }}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="mt-5 block">
              <span className="label-row">Observações para o consultor</span>
              <textarea
                className="mt-2 min-h-[112px] w-full resize-none rounded-2xl border border-line bg-white/80 p-3 text-sm font-semibold leading-6 text-ink outline-none transition focus:border-gold focus:bg-white"
                placeholder="Preferências, restrições, aniversário, mobilidade..."
                value={notes}
                onChange={(event) => {
                  setNotes(event.target.value);
                  setCreatedItinerary(null);
                }}
              />
            </label>

            <button
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pine px-4 py-3 text-sm font-extrabold text-white transition hover:bg-sea"
              onClick={regenerateItinerary}
            >
              <RefreshCw className="h-4 w-4" />
              Atualizar sugestão
            </button>
          </section>

          <section className="rounded-3xl bg-pine p-5 text-white shadow-card">
            <ListChecks className="h-6 w-6 text-champagne" />
            <h2 className="mt-4 text-lg font-black">
              {createdItinerary
                ? createdItinerary.status === "REQUESTED"
                  ? "Roteiro enviado"
                  : "Roteiro salvo"
                : "Roteiro em edição"}
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 p-3">
                <Clock3 className="h-4 w-4 text-champagne" />
                <p className="mt-2 text-2xl font-black">{days.length}</p>
                <p className="text-[10px] font-black uppercase tracking-wide text-white/60">
                  dias
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <CheckCircle2 className="h-4 w-4 text-champagne" />
                <p className="mt-2 text-2xl font-black">
                  {days.reduce((total, day) => total + day.activities.length, 0)}
                </p>
                <p className="text-[10px] font-black uppercase tracking-wide text-white/60">
                  atividades
                </p>
              </div>
            </div>
            {createdItinerary ? (
              <p className="mt-4 text-xs font-semibold leading-5 text-white/70">
                Última atualização: {formatDate(createdItinerary.createdAt.slice(0, 10))}
              </p>
            ) : null}
            <button
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-extrabold text-pine transition hover:bg-champagne"
              onClick={sendToConsultant}
            >
              <MessageCircle className="h-4 w-4" />
              Chamar consultor
            </button>
          </section>

          <section className="surface p-4">
            <div className="flex items-start gap-3">
              <span className="icon-tile text-burgundy">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-black text-ink">Destino escolhido</h2>
                <p className="mt-1 text-sm font-bold text-muted">{plannedDestination}</p>
                <p className="mt-2 text-xs font-bold text-muted">{formatPeriod(trip)}</p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
