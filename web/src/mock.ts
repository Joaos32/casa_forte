import type { Trip, TravelDocument, Client } from "./types";
import buenosAiresImage from "./assets/destinations/buenos-aires.jpg";
import cancunImage from "./assets/destinations/cancun.jpg";
import gramadoImage from "./assets/destinations/gramado.jpg";
import lisbonImage from "./assets/destinations/lisbon.jpg";
import orlandoImage from "./assets/destinations/orlando.jpg";
import parisImage from "./assets/destinations/paris.jpg";
import rioImage from "./assets/destinations/rio-de-janeiro.jpg";
import romeImage from "./assets/destinations/rome.jpg";
import santiagoImage from "./assets/destinations/santiago.jpg";

export const MOCK_TRIPS: Trip[] = [
  {
    tripId: "t1",
    title: "Experiência Lisboa Premium",
    destination: "Lisboa - Portugal",
    imageKey: "lisbon",
    airline: "TAP Air Portugal",
    flightNumber: "TP012",
    boardingDate: "2026-07-10",
    boardingTime: "21:45",
    seat: "12A",
    boardingGate: "08",
    flightStatus: "Confirmado",
    hotelName: "Avenida Palace Lisboa",
    roomNumber: "804",
    floor: "8",
    checkInDate: "2026-07-10",
    checkOutDate: "2026-07-20",
    startDate: "2026-07-10",
    endDate: "2026-07-20",
    status: "CONFIRMED",
    clientId: "c1",
    clientName: "Maria Silva",
  },
  {
    tripId: "t2",
    title: "Fim de semana premium no Rio",
    destination: "Rio de Janeiro - Brasil",
    imageKey: "rio",
    startDate: "2026-06-27",
    endDate: "2026-07-02",
    status: "IN_PROGRESS",
    clientId: "c1",
    clientName: "Maria Silva",
  },
  {
    tripId: "t3",
    title: "Serra Gaúcha em família",
    destination: "Gramado - Brasil",
    imageKey: "gramado",
    startDate: "2026-07-25",
    endDate: "2026-07-29",
    status: "CONFIRMED",
    clientId: "c2",
    clientName: "João Pereira",
  },
  {
    tripId: "t4",
    title: "Buenos Aires cultural",
    destination: "Buenos Aires - Argentina",
    imageKey: "buenos-aires",
    startDate: "2026-08-14",
    endDate: "2026-08-18",
    status: "CONFIRMED",
    clientId: "c2",
    clientName: "João Pereira",
  },
  {
    tripId: "t5",
    title: "Itália romântica",
    destination: "Roma - Itália",
    imageKey: "rome",
    startDate: "2026-09-03",
    endDate: "2026-09-12",
    status: "DRAFT",
    clientId: "c3",
    clientName: "Ana Ferreira",
  },
  {
    tripId: "t6",
    title: "Paris essencial",
    destination: "Paris - França",
    imageKey: "paris",
    startDate: "2026-11-05",
    endDate: "2026-11-14",
    status: "BLOCKED",
    clientId: "c3",
    clientName: "Ana Ferreira",
  },
  {
    tripId: "t7",
    title: "Réveillon no Caribe",
    destination: "Cancún - México",
    imageKey: "cancun",
    startDate: "2026-12-26",
    endDate: "2027-01-04",
    status: "CONFIRMED",
    clientId: "c1",
    clientName: "Maria Silva",
  },
  {
    tripId: "t8",
    title: "Férias em Orlando",
    destination: "Orlando - Estados Unidos",
    imageKey: "orlando",
    startDate: "2027-01-15",
    endDate: "2027-01-27",
    status: "DRAFT",
    clientId: "c4",
    clientName: "Carlos Souza",
  },
];

export const MOCK_DOCUMENTS: TravelDocument[] = [
  {
    documentId: "d1",
    tripId: "t1",
    fileName: "bilhete-voo-lisboa.pdf",
    documentType: "FLIGHT",
    sizeBytes: 624000,
    status: "AVAILABLE",
    createdAt: "2026-06-08T10:00:00Z",
  },
  {
    documentId: "d2",
    tripId: "t1",
    fileName: "voucher-hotel-lisboa.pdf",
    documentType: "HOTEL",
    sizeBytes: 840000,
    status: "AVAILABLE",
    createdAt: "2026-06-08T10:04:00Z",
  },
  {
    documentId: "d3",
    tripId: "t1",
    fileName: "transfer-aeroporto-hotel.pdf",
    documentType: "TRANSFER",
    sizeBytes: 412000,
    status: "AVAILABLE",
    createdAt: "2026-06-08T10:08:00Z",
  },
  {
    documentId: "d4",
    tripId: "t1",
    fileName: "apolice-seguro-viagem.pdf",
    documentType: "INSURANCE",
    sizeBytes: 512000,
    status: "AVAILABLE",
    createdAt: "2026-06-08T10:12:00Z",
  },
  {
    documentId: "d5",
    tripId: "t1",
    fileName: "roteiro-completo.pdf",
    documentType: "ITINERARY",
    sizeBytes: 208000,
    status: "PENDING_UPLOAD",
    createdAt: "2026-06-08T10:16:00Z",
  },
];

export const MOCK_CLIENTS: Client[] = [
  {
    clientId: "c1",
    name: "Maria Silva",
    email: "maria.silva@email.com",
    phone: "(81) 99999-1234",
    tripsCount: 3,
    lastTripDate: "2026-07-10",
  },
  {
    clientId: "c2",
    name: "João Pereira",
    email: "joao.pereira@email.com",
    phone: "(81) 98888-5678",
    tripsCount: 2,
    lastTripDate: "2026-08-14",
  },
  {
    clientId: "c3",
    name: "Ana Ferreira",
    email: "ana.ferreira@email.com",
    phone: "(11) 97777-9012",
    tripsCount: 2,
    lastTripDate: "2026-09-03",
  },
  {
    clientId: "c4",
    name: "Carlos Souza",
    email: "carlos.souza@email.com",
    phone: "(21) 96666-3456",
    tripsCount: 1,
    lastTripDate: "2027-01-15",
  },
];

export const formatDate = (value?: string, fallback = "-") => {
  if (!value) return fallback;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
};

export const formatPeriod = (trip: Trip) =>
  `${formatDate(trip.startDate)} a ${formatDate(trip.endDate)}`;

export const getDurationDays = (trip: Trip) => {
  if (!trip.startDate || !trip.endDate) return 0;
  const start = new Date(`${trip.startDate}T00:00:00`);
  const end = new Date(`${trip.endDate}T00:00:00`);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
};

export const getStatusLabel = (status: Trip["status"]) => {
  const map: Record<Trip["status"], string> = {
    BLOCKED: "Pendente",
    CANCELLED: "Cancelada",
    COMPLETED: "Concluída",
    CONFIRMED: "Confirmada",
    DRAFT: "Planejamento",
    IN_PROGRESS: "Em viagem",
  };
  return map[status];
};

export const getStatusColors = (status: Trip["status"]) => {
  const map: Record<Trip["status"], string> = {
    CONFIRMED: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/12",
    IN_PROGRESS: "bg-sea/10 text-sea ring-1 ring-sea/15",
    DRAFT: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/12",
    BLOCKED: "bg-coral/10 text-coral ring-1 ring-coral/15",
    CANCELLED: "bg-red-50 text-red-700 ring-1 ring-red-600/12",
    COMPLETED: "bg-stone-100 text-stone-600 ring-1 ring-stone-500/10",
  };
  return map[status];
};

export const isClientVisibleTrip = (trip: Trip) => trip.status !== "CANCELLED";

export const formatFileSize = (bytes: number) => {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${bytes} B`;
};

export const getDocumentLabel = (type: string) => {
  const map: Record<string, string> = {
    FLIGHT: "Bilhete aéreo",
    HOTEL: "Voucher do hotel",
    TRANSFER: "Voucher de transfer",
    INSURANCE: "Apólice de seguro",
    ITINERARY: "Roteiro completo",
    CRUISE: "Voucher cruzeiro",
    TICKET: "Ingresso / Ticket",
    OTHER: "Outro documento",
  };
  return map[type] ?? type;
};

export const getDestinationGradient = (imageKey: string) => {
  const gradients: Record<string, string> = {
    lisbon: "from-amber-900 via-orange-800 to-amber-700",
    rio: "from-emerald-900 via-teal-800 to-cyan-700",
    gramado: "from-green-900 via-green-800 to-emerald-700",
    "buenos-aires": "from-sky-900 via-blue-800 to-indigo-700",
    rome: "from-orange-900 via-red-800 to-rose-700",
    paris: "from-slate-800 via-gray-700 to-zinc-600",
    cancun: "from-cyan-800 via-teal-700 to-emerald-600",
    orlando: "from-purple-900 via-violet-800 to-purple-700",
    gramado2: "from-stone-900 via-stone-800 to-stone-700",
  };
  return gradients[imageKey] ?? "from-burgundy via-wine to-burgundy";
};

export const getDestinationImage = (imageKey: string) => {
  const images: Record<string, string> = {
    "buenos-aires": buenosAiresImage,
    cancun: cancunImage,
    gramado: gramadoImage,
    lisbon: lisbonImage,
    orlando: orlandoImage,
    paris: parisImage,
    rio: rioImage,
    "rio-de-janeiro": rioImage,
    rome: romeImage,
    santiago: santiagoImage,
  };

  return images[imageKey] ?? lisbonImage;
};

export const getDestinationAccent = (imageKey: string) => {
  const accents: Record<string, string> = {
    "buenos-aires": "bg-sky-500",
    cancun: "bg-cyan-500",
    gramado: "bg-emerald-600",
    lisbon: "bg-amber-500",
    orlando: "bg-violet-500",
    paris: "bg-stone-500",
    rio: "bg-sea",
    "rio-de-janeiro": "bg-sea",
    rome: "bg-coral",
    santiago: "bg-pine",
  };

  return accents[imageKey] ?? "bg-burgundy";
};

export const getTripProgress = (trip: Trip, now = new Date("2026-06-28T12:00:00")) => {
  const start = new Date(`${trip.startDate}T00:00:00`);
  const end = new Date(`${trip.endDate}T23:59:59`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 0;
  }

  if (now <= start) {
    return 0;
  }

  if (now >= end) {
    return 100;
  }

  const total = end.getTime() - start.getTime();
  const elapsed = now.getTime() - start.getTime();
  return Math.round((elapsed / total) * 100);
};

export const getTripCountdownLabel = (trip: Trip, now = new Date("2026-06-28T12:00:00")) => {
  const start = new Date(`${trip.startDate}T00:00:00`);
  const end = new Date(`${trip.endDate}T23:59:59`);

  if (trip.status === "IN_PROGRESS" && now <= end) {
    return "Em andamento";
  }

  if (trip.status === "COMPLETED") {
    return "Viagem concluída";
  }

  const daysUntilStart = Math.ceil((start.getTime() - now.getTime()) / 86400000);

  if (daysUntilStart > 1) {
    return `Faltam ${daysUntilStart} dias`;
  }

  if (daysUntilStart === 1) {
    return "Embarque amanhã";
  }

  if (daysUntilStart === 0) {
    return "Embarque hoje";
  }

  return getStatusLabel(trip.status);
};
