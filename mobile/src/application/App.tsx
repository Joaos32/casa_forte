import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  type ImageSourcePropType,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { AuthProvider, useAuth } from "@features/auth/AuthProvider";
import { LoginScreen } from "@features/auth/LoginScreen";
import { syncAppUpdate } from "@services/updates/appUpdates";
import { getDisplayErrorMessage } from "@shared/errors";
import { groupTravelDocuments } from "@features/documents/documentGroups";
import { documentsApi } from "@features/documents/documentsApi";
import type { TravelDocument } from "@features/documents/types";
import {
  buildCreateItineraryInput,
  buildQuoteRequestMessage,
  getSelectedActivityChoices,
  itineraryActivityChoices,
  itineraryDestinationOptions,
  validateItineraryDraft,
  type ItineraryDraft
} from "@features/itineraries/itineraryDraft";
import { itineraryApi } from "@features/itineraries/itineraryApi";
import { getTripDurationDays } from "@features/trips/tripDates";
import { tripsApi } from "@features/trips/tripsApi";
import type { Trip, TripStatus } from "@features/trips/types";
import { buildWhatsAppUrl } from "@features/support/whatsapp";
import { env } from "@config/env";

type AsyncState = {
  isLoading: boolean;
  error?: string;
};

type AppView =
  | "home"
  | "trips"
  | "documents"
  | "profile"
  | "details"
  | "service"
  | "support"
  | "itinerary";

type DetailSection = {
  title: string;
  rows: Array<{ label: string; value: string }>;
};

type ServiceItem = {
  key: string;
  icon: number;
  label: string;
};

const initialAsyncState: AsyncState = {
  isLoading: false
};

const colors = {
  wine: "#330908",
  burgundy: "#4D0C0B",
  gold: "#BBA374",
  beige: "#F5E8CB",
  cream: "#FFF8EC",
  white: "#FFFFFF",
  ink: "#281312",
  muted: "#7A6350",
  line: "rgba(51, 9, 8, 0.14)"
};

const androidStatusBarHeight = Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : 0;
const screenTopPadding = Platform.OS === "android" ? androidStatusBarHeight + 16 : 12;
const bottomSafeOffset = Platform.OS === "android" ? 42 : 12;
const bottomNavHeight = 64;
const dashboardBottomPadding = bottomSafeOffset + bottomNavHeight + 28;

const genericDestinationImage = require("../../assets/login-travel-photo.png");
const destinationImages = {
  "buenos-aires": require("../../assets/destinations/buenos-aires.jpg"),
  cancun: require("../../assets/destinations/cancun.jpg"),
  gramado: require("../../assets/destinations/gramado.jpg"),
  lisbon: require("../../assets/destinations/lisbon.jpg"),
  orlando: require("../../assets/destinations/orlando.jpg"),
  paris: require("../../assets/destinations/paris.jpg"),
  "rio-de-janeiro": require("../../assets/destinations/rio-de-janeiro.jpg"),
  rome: require("../../assets/destinations/rome.jpg"),
  santiago: require("../../assets/destinations/santiago.jpg")
} as const;
const icons = {
  document: require("../../assets/icons/document.png"),
  grid: require("../../assets/icons/grid.png"),
  heart: require("../../assets/icons/heart.png"),
  home: require("../../assets/icons/home.png"),
  hotel: require("../../assets/icons/hotel.png"),
  menu: require("../../assets/icons/menu.png"),
  plane: require("../../assets/icons/plane.png"),
  profile: require("../../assets/icons/profile.png"),
  shield: require("../../assets/icons/shield.png"),
  support: require("../../assets/icons/support.png"),
  transfer: require("../../assets/icons/transfer.png")
};

const fallbackTrip: Trip = {
  tripId: "preview-lisbon",
  title: "Experiencia Lisboa Premium",
  destination: "Lisboa - Portugal",
  destinationImageKey: "lisbon",
  airportName: "Aeroporto Internacional do Recife (REC)",
  airline: "TAP Air Portugal",
  boardingDate: "2026-07-10",
  boardingTime: "21:45",
  flightNumber: "TP012",
  seat: "12A",
  boardingGate: "08",
  flightStatus: "Confirmado",
  roomNumber: "804",
  floor: "8",
  hotelName: "Avenida Palace Lisboa",
  checkInDate: "2026-07-10",
  checkOutDate: "2026-07-20",
  startDate: "2026-07-10",
  endDate: "2026-07-20",
  status: "CONFIRMED",
  clientId: "preview"
};

const demoTrips: Trip[] = [
  fallbackTrip,
  {
    tripId: "preview-rio",
    title: "Fim de semana premium no Rio",
    destination: "Rio de Janeiro - Brasil",
    destinationImageKey: "rio-de-janeiro",
    startDate: "2026-06-06",
    endDate: "2026-06-12",
    status: "IN_PROGRESS",
    clientId: "preview",
    updatedAt: "2026-06-07T10:00:00Z"
  },
  {
    tripId: "preview-gramado",
    title: "Serra Gaucha em familia",
    destination: "Gramado - Brasil",
    destinationImageKey: "gramado",
    startDate: "2026-07-25",
    endDate: "2026-07-29",
    status: "CONFIRMED",
    clientId: "preview",
    updatedAt: "2026-06-06T14:20:00Z"
  },
  {
    tripId: "preview-buenos-aires",
    title: "Buenos Aires cultural",
    destination: "Buenos Aires - Argentina",
    destinationImageKey: "buenos-aires",
    startDate: "2026-08-14",
    endDate: "2026-08-18",
    status: "CONFIRMED",
    clientId: "preview",
    updatedAt: "2026-06-05T18:10:00Z"
  },
  {
    tripId: "preview-rome",
    title: "Italia romantica",
    destination: "Roma - Italia",
    destinationImageKey: "rome",
    startDate: "2026-09-03",
    endDate: "2026-09-12",
    status: "DRAFT",
    clientId: "preview",
    updatedAt: "2026-06-04T09:30:00Z"
  },
  {
    tripId: "preview-santiago",
    title: "Santiago e vinicolas",
    destination: "Santiago - Chile",
    destinationImageKey: "santiago",
    startDate: "2026-10-08",
    endDate: "2026-10-15",
    status: "CONFIRMED",
    clientId: "preview",
    updatedAt: "2026-06-03T11:45:00Z"
  },
  {
    tripId: "preview-paris",
    title: "Paris essencial",
    destination: "Paris - Franca",
    destinationImageKey: "paris",
    startDate: "2026-11-05",
    endDate: "2026-11-14",
    status: "BLOCKED",
    clientId: "preview",
    updatedAt: "2026-06-02T16:00:00Z"
  },
  {
    tripId: "preview-cancun",
    title: "Reveillon no Caribe",
    destination: "Cancun - Mexico",
    destinationImageKey: "cancun",
    startDate: "2026-12-26",
    endDate: "2027-01-04",
    status: "CONFIRMED",
    clientId: "preview",
    updatedAt: "2026-06-01T13:15:00Z"
  },
  {
    tripId: "preview-orlando",
    title: "Ferias em Orlando",
    destination: "Orlando - Estados Unidos",
    destinationImageKey: "orlando",
    startDate: "2027-01-15",
    endDate: "2027-01-27",
    status: "DRAFT",
    clientId: "preview",
    updatedAt: "2026-05-30T20:40:00Z"
  }
];

const demoDocumentsByTrip: Record<string, TravelDocument[]> = {
  [fallbackTrip.tripId]: [
    {
      documentId: "demo-doc-flight",
      tripId: fallbackTrip.tripId,
      fileName: "bilhete-voo-lisboa.pdf",
      documentType: "FLIGHT",
      contentType: "application/pdf",
      sizeBytes: 624000,
      status: "AVAILABLE",
      createdAt: "2026-06-08T10:00:00.000Z",
      updatedAt: "2026-06-08T10:00:00.000Z"
    },
    {
      documentId: "demo-doc-hotel",
      tripId: fallbackTrip.tripId,
      fileName: "voucher-hotel-lisboa.pdf",
      documentType: "HOTEL",
      contentType: "application/pdf",
      sizeBytes: 840000,
      status: "AVAILABLE",
      createdAt: "2026-06-08T10:04:00.000Z",
      updatedAt: "2026-06-08T10:04:00.000Z"
    },
    {
      documentId: "demo-doc-transfer",
      tripId: fallbackTrip.tripId,
      fileName: "transfer-aeroporto-hotel.pdf",
      documentType: "TRANSFER",
      contentType: "application/pdf",
      sizeBytes: 412000,
      status: "AVAILABLE",
      createdAt: "2026-06-08T10:08:00.000Z",
      updatedAt: "2026-06-08T10:08:00.000Z"
    },
    {
      documentId: "demo-doc-cruise",
      tripId: fallbackTrip.tripId,
      fileName: "cruzeiro-douro.pdf",
      documentType: "CRUISE",
      contentType: "application/pdf",
      sizeBytes: 512000,
      status: "AVAILABLE",
      createdAt: "2026-06-08T10:12:00.000Z",
      updatedAt: "2026-06-08T10:12:00.000Z"
    },
    {
      documentId: "demo-doc-extra",
      tripId: fallbackTrip.tripId,
      fileName: "ingresso-museu.pdf",
      documentType: "TICKET",
      contentType: "application/pdf",
      sizeBytes: 208000,
      status: "AVAILABLE",
      createdAt: "2026-06-08T10:16:00.000Z",
      updatedAt: "2026-06-08T10:16:00.000Z"
    }
  ]
};

const serviceItems: ServiceItem[] = [
  { key: "air", icon: icons.plane, label: "Aereo" },
  { key: "hotel", icon: icons.hotel, label: "Hotel" },
  { key: "transfer", icon: icons.transfer, label: "Transfer" },
  { key: "insurance", icon: icons.shield, label: "Seguro" },
  { key: "documents", icon: icons.document, label: "Documentos" },
  { key: "itinerary", icon: icons.heart, label: "Roteiro" },
  { key: "support", icon: icons.support, label: "Atendimento" }
];

const bottomItems: Array<{ view: AppView; icon: number; label: string }> = [
  { view: "home", icon: icons.home, label: "Inicio" },
  { view: "trips", icon: icons.grid, label: "Minhas Viagens" },
  { view: "documents", icon: icons.document, label: "Documentos" },
  { view: "profile", icon: icons.profile, label: "Perfil" }
];

const formatDate = (value?: string, fallback = "10/07") => {
  if (!value) {
    return fallback;
  }

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(date);
};

const formatTripPeriod = (trip: Trip) => {
  const start = formatDate(trip.startDate, "10/07/2026");
  const end = formatDate(trip.endDate, "20/07/2026");
  return `${start} a ${end}`;
};

const pendingInfo = "A confirmar";

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

const getDateParts = (dateValue: string) => {
  if (!dateOnlyPattern.test(dateValue)) {
    return null;
  }

  const [year, month, day] = dateValue.split("-").map(Number);
  return { day, month, year };
};

const getDateValueFromParts = (year: number, month: number, day: number) =>
  `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day
    .toString()
    .padStart(2, "0")}`;

const addDaysToDateValue = (dateValue: string | undefined, daysToAdd: number) => {
  if (!dateValue || !dateOnlyPattern.test(dateValue)) {
    return "";
  }

  const [year, month, day] = dateValue.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + daysToAdd));

  return date.toISOString().slice(0, 10);
};

const formatDateForDisplay = (dateValue: string) => {
  const parts = getDateParts(dateValue);

  if (!parts) {
    return "Selecionar data";
  }

  return `${parts.day.toString().padStart(2, "0")}/${parts.month
    .toString()
    .padStart(2, "0")}/${parts.year}`;
};

const getDestinationFromTrip = (trip: Trip) => {
  const destination = normalizeDestinationText(`${trip.destination ?? ""} ${trip.title ?? ""}`);
  const country =
    itineraryDestinationOptions.find((option) =>
      destination.includes(normalizeDestinationText(option.country))
    ) ?? itineraryDestinationOptions[0];
  const city =
    country.cities.find((candidate) =>
      destination.includes(normalizeDestinationText(candidate))
    ) ?? country.cities[0] ?? "";

  return { country: country.country, city };
};

const createInitialItineraryDraft = (trip: Trip): ItineraryDraft => ({
  ...getDestinationFromTrip(trip),
  requestedStartDate: trip.startDate ?? "",
  requestedEndDate: trip.endDate ?? addDaysToDateValue(trip.startDate, 4),
  selectedActivityKeys: ["tour-city", "restaurant"],
  notes: ""
});

const featuredItineraryCountryCodes = [
  "BR",
  "PT",
  "US",
  "AR",
  "CL",
  "FR",
  "IT",
  "ES",
  "MX",
  "GB",
  "CA",
  "JP"
];

const getStatusLabel = (status: TripStatus) => {
  const labels: Record<TripStatus, string> = {
    BLOCKED: "Pendente",
    CANCELLED: "Cancelada",
    COMPLETED: "Concluida",
    CONFIRMED: "Confirmada",
    DRAFT: "Planejamento",
    IN_PROGRESS: "Em viagem"
  };

  return labels[status];
};

const normalizeDestinationText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const destinationImageRules: Array<{
  key: keyof typeof destinationImages;
  terms: string[];
}> = [
  { key: "lisbon", terms: ["lisboa", "lisbon", "portugal"] },
  { key: "rio-de-janeiro", terms: ["rio de janeiro", "rio -"] },
  { key: "gramado", terms: ["gramado", "serra gaucha"] },
  { key: "buenos-aires", terms: ["buenos aires", "argentina"] },
  { key: "rome", terms: ["roma", "rome", "italia", "italy"] },
  { key: "santiago", terms: ["santiago", "chile"] },
  { key: "paris", terms: ["paris", "franca", "france"] },
  { key: "cancun", terms: ["cancun", "mexico", "caribe"] },
  { key: "orlando", terms: ["orlando", "estados unidos", "florida", "usa"] }
];

const getDestinationImageKey = (trip: Trip): keyof typeof destinationImages | null => {
  const explicitKey = trip.destinationImageKey as keyof typeof destinationImages | undefined;

  if (explicitKey && destinationImages[explicitKey]) {
    return explicitKey;
  }

  const destination = normalizeDestinationText(`${trip.destination ?? ""} ${trip.title ?? ""}`);
  const rule = destinationImageRules.find(({ terms }) =>
    terms.some((term) => destination.includes(term))
  );

  return rule?.key ?? null;
};

const getDestinationImage = (trip: Trip): ImageSourcePropType => {
  if (trip.imageUrl?.startsWith("http")) {
    return { uri: trip.imageUrl };
  }

  const imageKey = getDestinationImageKey(trip);

  return imageKey ? destinationImages[imageKey] : genericDestinationImage;
};

const formatFileSize = (sizeBytes: number) => {
  if (sizeBytes >= 1024 * 1024) {
    return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  if (sizeBytes >= 1024) {
    return `${Math.ceil(sizeBytes / 1024)} KB`;
  }

  return `${sizeBytes} B`;
};

const getDocumentStatusLabel = (status: TravelDocument["status"]) => {
  const labels: Record<TravelDocument["status"], string> = {
    ARCHIVED: "Arquivado",
    AVAILABLE: "Disponivel",
    PENDING_UPLOAD: "Pendente"
  };

  return labels[status];
};

const getServiceSections = (trip: Trip): Record<string, DetailSection> => ({
  air: {
    title: "Aereo",
    rows: [
      { label: "Nome do aeroporto", value: trip.airportName ?? pendingInfo },
      { label: "Companhia", value: trip.airline ?? pendingInfo },
      { label: "Dia do embarque", value: formatDate(trip.boardingDate ?? trip.startDate, pendingInfo) },
      { label: "Hora do embarque", value: trip.boardingTime ?? pendingInfo },
      { label: "Numero do voo", value: trip.flightNumber ?? pendingInfo },
      { label: "Assento", value: trip.seat ?? pendingInfo },
      { label: "Portao de embarque", value: trip.boardingGate ?? pendingInfo },
      { label: "Status", value: trip.flightStatus ?? getStatusLabel(trip.status) }
    ]
  },
  hotel: {
    title: "Hotel",
    rows: [
      { label: "Numero do quarto", value: trip.roomNumber ?? pendingInfo },
      { label: "Andar", value: trip.floor ?? pendingInfo },
      { label: "Nome do hotel", value: trip.hotelName ?? pendingInfo },
      { label: "Dia de entrada", value: formatDate(trip.checkInDate ?? trip.startDate, pendingInfo) },
      { label: "Dia de saida", value: formatDate(trip.checkOutDate ?? trip.endDate, pendingInfo) }
    ]
  },
  transfer: {
    title: "Transfer",
    rows: [
      { label: "Chegada", value: "Motorista aguardando no desembarque" },
      { label: "Retorno", value: "Hotel -> aeroporto confirmado" },
      { label: "Contato", value: "Consultor Casa Forte" }
    ]
  },
  insurance: {
    title: "Seguro",
    rows: [
      { label: "Cobertura", value: "Internacional premium" },
      { label: "Vigencia", value: formatTripPeriod(trip) },
      { label: "Status", value: "Apolice disponivel" }
    ]
  }
});

const openWhatsAppMessage = async (message: string) => {
  const url = buildWhatsAppUrl({
    phoneNumber: env.supportWhatsAppPhone,
    message
  });

  try {
    const canOpen = await Linking.canOpenURL(url);

    if (!canOpen) {
      Alert.alert("Atendimento", "Nao foi possivel abrir o WhatsApp neste dispositivo.");
      return;
    }

    await Linking.openURL(url);
  } catch {
    Alert.alert("Atendimento", "Nao foi possivel abrir o atendimento agora.");
  }
};

const openSupport = async () => {
  await openWhatsAppMessage("Ola, preciso de ajuda com minha viagem Casa Forte Turismo.");
};

const IconButton = ({
  icon,
  onPress,
  accessibilityLabel
}: {
  icon: number;
  onPress: () => void;
  accessibilityLabel: string;
}) => (
  <Pressable
    accessibilityLabel={accessibilityLabel}
    accessibilityRole="button"
    onPress={onPress}
    style={({ pressed }) => [styles.iconButton, pressed ? styles.pressed : undefined]}
  >
    <Image resizeMode="contain" source={icon} style={styles.iconButtonImage} />
  </Pressable>
);

const ServiceCard = ({
  item,
  onPress
}: {
  item: ServiceItem;
  onPress: (item: ServiceItem) => void;
}) => (
  <Pressable
    accessibilityRole="button"
    onPress={() => onPress(item)}
    style={({ pressed }) => [styles.serviceCard, pressed ? styles.pressed : undefined]}
  >
    <Image resizeMode="contain" source={item.icon} style={styles.serviceIconImage} />
    <Text style={styles.serviceLabel}>{item.label}</Text>
  </Pressable>
);

const DestinationTripCard = ({
  trip,
  onOpenDetails
}: {
  trip: Trip;
  onOpenDetails: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    onPress={onOpenDetails}
    style={({ pressed }) => [styles.tripHero, pressed ? styles.pressed : undefined]}
  >
    <ImageBackground
      imageStyle={styles.tripHeroImage}
      resizeMode="cover"
      source={getDestinationImage(trip)}
      style={styles.tripHeroImageWrap}
    >
      <View style={styles.tripHeroShade} />
      <View style={styles.tripHeroInfo}>
        <View>
          <Text style={styles.tripHeroKicker}>Sua proxima viagem</Text>
          <Text style={styles.tripHeroTitle}>{trip.destination ?? "Lisboa - Portugal"}</Text>
          <Text style={styles.tripHeroDate}>{formatTripPeriod(trip)}</Text>
        </View>
        <View style={styles.daysPill}>
          <Text style={styles.daysPillNumber}>{getTripDurationDays(trip)}</Text>
          <Text style={styles.daysPillText}>dias</Text>
        </View>
      </View>
      <View style={styles.statusPill}>
        <Text style={styles.statusPillLabel}>Status da viagem</Text>
        <View style={styles.statusValueWrap}>
          <Text style={styles.statusPillValue}>{getStatusLabel(trip.status)}</Text>
          <Text style={styles.statusCheck}>✓</Text>
        </View>
      </View>
    </ImageBackground>
  </Pressable>
);

const HelpCard = ({ onSupport }: { onSupport: () => void }) => (
  <View style={styles.helpCard}>
    <View style={styles.helpTextBlock}>
      <Text style={styles.helpTitle}>Precisa de ajuda?</Text>
      <Text style={styles.helpSubtitle}>Fale com seu consultor</Text>
      <Pressable accessibilityRole="button" onPress={onSupport} style={styles.helpButton}>
        <Text style={styles.helpButtonText}>Falar com especialista</Text>
      </Pressable>
    </View>
    <Pressable accessibilityRole="button" onPress={onSupport} style={styles.whatsCircle}>
      <Image resizeMode="contain" source={icons.support} style={styles.whatsIconImage} />
    </Pressable>
  </View>
);

const BottomNavigation = ({
  activeView,
  onNavigate
}: {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}) => (
  <View style={styles.bottomNav}>
    {bottomItems.map((item) => {
      const isActive = activeView === item.view;

      return (
        <Pressable
          accessibilityRole="button"
          key={item.label}
          onPress={() => onNavigate(item.view)}
          style={styles.bottomNavItem}
        >
          <Image
            resizeMode="contain"
            source={item.icon}
            style={[styles.bottomIconImage, isActive ? styles.bottomIconImageActive : undefined]}
          />
          <Text style={[styles.bottomLabel, isActive ? styles.bottomLabelActive : undefined]}>
            {item.label}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

const DetailCard = ({ section }: { section: DetailSection }) => (
  <View style={styles.detailCard}>
    <Text style={styles.detailCardTitle}>{section.title}</Text>
    {section.rows.map((row) => (
      <View key={`${section.title}-${row.label}`} style={styles.detailRow}>
        <Text style={styles.detailLabel}>{row.label}</Text>
        <Text style={styles.detailValue}>{row.value}</Text>
      </View>
    ))}
  </View>
);

const DocumentList = ({
  documents,
  activeDownloadId,
  onDownload
}: {
  documents: TravelDocument[];
  activeDownloadId: string | null;
  onDownload: (document: TravelDocument) => void;
}) => {
  const groupedDocuments = groupTravelDocuments(documents);

  const renderDocumentRow = (document: TravelDocument, label?: string) => (
    <Pressable
      accessibilityRole="button"
      key={document.documentId}
      onPress={() => onDownload(document)}
      style={styles.documentRow}
    >
      <View style={styles.documentText}>
        <Text numberOfLines={1} style={styles.detailLabel}>
          {label ?? document.fileName}
        </Text>
        <Text numberOfLines={2} style={styles.detailValue}>
          {document.fileName} - {getDocumentStatusLabel(document.status)} -{" "}
          {formatFileSize(document.sizeBytes)}
        </Text>
      </View>
      <Text style={styles.documentAction}>
        {activeDownloadId === document.documentId ? "..." : "Abrir"}
      </Text>
    </Pressable>
  );

  const renderPendingRow = (label: string) => (
    <View key={label} style={[styles.documentRow, styles.documentRowPending]}>
      <View style={styles.documentText}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>Aguardando anexo do vendedor</Text>
      </View>
      <Text style={styles.documentPendingAction}>Pendente</Text>
    </View>
  );

  return (
    <View style={styles.documentFallback}>
      <Text style={styles.documentSectionTitle}>Documentos da viagem</Text>
      {groupedDocuments.required.flatMap(({ category, documents: categoryDocuments }) =>
        categoryDocuments.length > 0
          ? categoryDocuments.map((document) => renderDocumentRow(document, category.label))
          : renderPendingRow(category.label)
      )}

      {groupedDocuments.otherDocuments.length > 0 ? (
        <>
          <Text style={[styles.documentSectionTitle, styles.documentSectionSpacing]}>
            Outros documentos
          </Text>
          {groupedDocuments.otherDocuments.map((document) => renderDocumentRow(document))}
        </>
      ) : null}
    </View>
  );
};

const ScreenHeader = ({
  title,
  onBack
}: {
  title: string;
  onBack: () => void;
}) => (
  <View style={styles.detailsHeader}>
    <Pressable accessibilityRole="button" onPress={onBack} style={styles.backButton}>
      <Text style={styles.backButtonText}>Voltar</Text>
    </Pressable>
    <Text style={styles.detailsHeaderTitle}>{title}</Text>
  </View>
);

const TripDetailsScreen = ({
  trip,
  documents,
  documentsState,
  activeDownloadId,
  onBack,
  onDownload
}: {
  trip: Trip;
  documents: TravelDocument[];
  documentsState: AsyncState;
  activeDownloadId: string | null;
  onBack: () => void;
  onDownload: (document: TravelDocument) => void;
}) => {
  const sections: DetailSection[] = [
    getServiceSections(trip).air,
    getServiceSections(trip).hotel,
    getServiceSections(trip).transfer,
    {
      title: "Financeiro",
      rows: [
        { label: "Parcelas", value: "4 de 6 pagas" },
        { label: "Pagamentos", value: "Em dia" },
        { label: "Contratos", value: "Disponiveis no app" }
      ]
    }
  ];

  return (
    <ScrollView contentContainerStyle={styles.detailsContent} showsVerticalScrollIndicator={false}>
      <ScreenHeader title="Detalhes da viagem" onBack={onBack} />

      <DestinationTripCard trip={trip} onOpenDetails={() => undefined} />

      {sections.map((section) => (
        <DetailCard key={section.title} section={section} />
      ))}

      <View style={styles.detailCard}>
        <View style={styles.documentHeader}>
          <Text style={styles.detailCardTitle}>Documentos</Text>
          {documentsState.isLoading ? <ActivityIndicator color={colors.burgundy} /> : null}
        </View>
        <DocumentList
          activeDownloadId={activeDownloadId}
          documents={documents}
          onDownload={onDownload}
        />
      </View>
    </ScrollView>
  );
};

const ServiceScreen = ({
  service,
  trip,
  onBack
}: {
  service: ServiceItem;
  trip: Trip;
  onBack: () => void;
}) => {
  const section = getServiceSections(trip)[service.key] ?? {
    title: service.label,
    rows: [
      { label: "Status", value: "Disponivel no app" },
      { label: "Consultor", value: "Casa Forte Turismo" }
    ]
  };

  return (
    <ScrollView contentContainerStyle={styles.detailsContent} showsVerticalScrollIndicator={false}>
      <ScreenHeader title={service.label} onBack={onBack} />
      <DetailCard section={section} />
      <HelpCard onSupport={openSupport} />
    </ScrollView>
  );
};

const monthNames = [
  "Janeiro",
  "Fevereiro",
  "Marco",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro"
];

const weekDayLabels = ["D", "S", "T", "Q", "Q", "S", "S"];

const getCalendarMonthFromValue = (value: string) => {
  const parts = getDateParts(value);

  if (parts) {
    return { month: parts.month, year: parts.year };
  }

  const today = new Date();
  return { month: today.getMonth() + 1, year: today.getFullYear() };
};

const getMonthDays = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

const getMonthStartWeekday = (year: number, month: number) =>
  new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

const CalendarDateField = ({
  label,
  value,
  onChange
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => getCalendarMonthFromValue(value));

  useEffect(() => {
    if (!isOpen) {
      setVisibleMonth(getCalendarMonthFromValue(value));
    }
  }, [isOpen, value]);

  const selectedParts = getDateParts(value);
  const calendarCells = useMemo(() => {
    const startWeekday = getMonthStartWeekday(visibleMonth.year, visibleMonth.month);
    const totalDays = getMonthDays(visibleMonth.year, visibleMonth.month);
    const emptyCells = Array.from({ length: startWeekday }, () => null);
    const dayCells = Array.from({ length: totalDays }, (_, index) => index + 1);

    return [...emptyCells, ...dayCells];
  }, [visibleMonth]);

  const moveMonth = (offset: number) => {
    const date = new Date(Date.UTC(visibleMonth.year, visibleMonth.month - 1 + offset, 1));
    setVisibleMonth({ month: date.getUTCMonth() + 1, year: date.getUTCFullYear() });
  };

  return (
    <View style={styles.formField}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setIsOpen((current) => !current)}
        style={styles.datePickerButton}
      >
        <Text style={styles.datePickerText}>{formatDateForDisplay(value)}</Text>
      </Pressable>

      {isOpen ? (
        <View style={styles.calendarPanel}>
          <View style={styles.calendarHeader}>
            <Pressable accessibilityRole="button" onPress={() => moveMonth(-1)} style={styles.calendarNavButton}>
              <Text style={styles.calendarNavText}>{"<"}</Text>
            </Pressable>
            <Text style={styles.calendarTitle}>
              {monthNames[visibleMonth.month - 1]} {visibleMonth.year}
            </Text>
            <Pressable accessibilityRole="button" onPress={() => moveMonth(1)} style={styles.calendarNavButton}>
              <Text style={styles.calendarNavText}>{">"}</Text>
            </Pressable>
          </View>

          <View style={styles.calendarGrid}>
            {weekDayLabels.map((dayLabel, index) => (
              <Text key={`${dayLabel}-${index}`} style={styles.calendarWeekday}>
                {dayLabel}
              </Text>
            ))}
            {calendarCells.map((day, index) => {
              if (!day) {
                return <View key={`empty-${index}`} style={styles.calendarDayCell} />;
              }

              const isSelected =
                selectedParts?.day === day &&
                selectedParts.month === visibleMonth.month &&
                selectedParts.year === visibleMonth.year;

              return (
                <Pressable
                  accessibilityRole="button"
                  key={`day-${day}`}
                  onPress={() => {
                    onChange(getDateValueFromParts(visibleMonth.year, visibleMonth.month, day));
                    setIsOpen(false);
                  }}
                  style={[
                    styles.calendarDayCell,
                    isSelected ? styles.calendarDayCellActive : undefined
                  ]}
                >
                  <Text
                    style={[
                      styles.calendarDayText,
                      isSelected ? styles.calendarDayTextActive : undefined
                    ]}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
};

const ItineraryBuilderScreen = ({ trip, onBack }: { trip: Trip; onBack: () => void }) => {
  const [draft, setDraft] = useState<ItineraryDraft>(() => createInitialItineraryDraft(trip));
  const [submitState, setSubmitState] = useState<AsyncState>(initialAsyncState);
  const [countrySearch, setCountrySearch] = useState("");

  useEffect(() => {
    setDraft(createInitialItineraryDraft(trip));
    setSubmitState(initialAsyncState);
  }, [trip.tripId]);

  const selectedCountry =
    itineraryDestinationOptions.find((option) => option.country === draft.country) ??
    itineraryDestinationOptions[0];
  const selectedActivities = getSelectedActivityChoices(draft);
  const filteredCountryOptions = useMemo(() => {
    const query = normalizeDestinationText(countrySearch.trim());

    if (!query) {
      const featuredOptions = itineraryDestinationOptions.filter((option) =>
        featuredItineraryCountryCodes.includes(option.countryCode)
      );

      return [
        selectedCountry,
        ...featuredOptions.filter((option) => option.countryCode !== selectedCountry.countryCode)
      ].slice(0, featuredItineraryCountryCodes.length);
    }

    return itineraryDestinationOptions
      .filter(
        (option) =>
          normalizeDestinationText(option.country).includes(query) ||
          option.countryCode.toLowerCase().includes(query)
      )
      .slice(0, 24);
  }, [countrySearch, selectedCountry.countryCode]);
  const filteredCitySuggestions = selectedCountry.cities.filter((city) => {
    const query = normalizeDestinationText(draft.city.trim());

    if (!query) {
      return true;
    }

    return normalizeDestinationText(city).includes(query);
  }).slice(0, 10);

  const selectCountry = (country: string) => {
    const option =
      itineraryDestinationOptions.find((candidate) => candidate.country === country) ??
      itineraryDestinationOptions[0];

    setDraft((current) => ({
      ...current,
      country: option.country,
      city: option.cities[0] ?? ""
    }));
    setCountrySearch("");
  };

  const toggleActivity = (activityKey: string) => {
    setDraft((current) => {
      const isSelected = current.selectedActivityKeys.includes(activityKey);

      return {
        ...current,
        selectedActivityKeys: isSelected
          ? current.selectedActivityKeys.filter((key) => key !== activityKey)
          : [...current.selectedActivityKeys, activityKey]
      };
    });
  };

  const submitItinerary = async () => {
    const validationError = validateItineraryDraft(draft);

    if (validationError) {
      setSubmitState({ isLoading: false, error: validationError });
      return;
    }

    const input = buildCreateItineraryInput(trip.tripId, draft);

    setSubmitState({ isLoading: true });

    try {
      if (!demoTrips.some((demoTrip) => demoTrip.tripId === trip.tripId)) {
        await itineraryApi.create(input);
      }

      await openWhatsAppMessage(buildQuoteRequestMessage(trip, draft));
      setSubmitState(initialAsyncState);
      Alert.alert("Roteiro enviado", "Seu roteiro foi enviado ao consultor para cotacao.");
    } catch (caught) {
      setSubmitState({
        isLoading: false,
        error: getDisplayErrorMessage(caught)
      });
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.detailsContent} showsVerticalScrollIndicator={false}>
      <ScreenHeader title="Criar roteiro" onBack={onBack} />

      <View style={styles.detailCard}>
        <Text style={styles.detailCardTitle}>Destino do roteiro</Text>
        <View style={styles.formField}>
          <Text style={styles.detailLabel}>Pais</Text>
          <TextInput
            editable={!submitState.isLoading}
            onChangeText={setCountrySearch}
            placeholder="Buscar pais"
            placeholderTextColor={colors.muted}
            style={styles.formInput}
            value={countrySearch}
          />
          <View style={styles.countryOptionList}>
            {filteredCountryOptions.map((option) => {
              const isActive = option.country === draft.country;

              return (
                <Pressable
                  accessibilityRole="button"
                  key={option.country}
                  onPress={() => selectCountry(option.country)}
                  style={[
                    styles.countryOption,
                    isActive ? styles.countryOptionActive : undefined
                  ]}
                >
                  <Text
                    style={[
                      styles.countryOptionName,
                      isActive ? styles.countryOptionNameActive : undefined
                    ]}
                  >
                    {option.country}
                  </Text>
                  <Text
                    style={[
                      styles.countryOptionCode,
                      isActive ? styles.countryOptionCodeActive : undefined
                    ]}
                  >
                    {option.countryCode}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.formField}>
          <Text style={styles.detailLabel}>Cidade</Text>
          <TextInput
            editable={!submitState.isLoading}
            onChangeText={(city) => setDraft((current) => ({ ...current, city }))}
            placeholder="Digite a cidade"
            placeholderTextColor={colors.muted}
            style={styles.formInput}
            value={draft.city}
          />
          {selectedCountry.cities.length > 0 ? (
            <View style={styles.activityTypeWrap}>
              {filteredCitySuggestions.map((city) => {
                const isActive = city === draft.city;

                return (
                  <Pressable
                    accessibilityRole="button"
                    key={city}
                    onPress={() => setDraft((current) => ({ ...current, city }))}
                    style={[styles.typeChip, isActive ? styles.typeChipActive : undefined]}
                  >
                    <Text
                      style={[
                        styles.typeChipText,
                        isActive ? styles.typeChipTextActive : undefined
                      ]}
                    >
                      {city}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.detailCard}>
        <Text style={styles.detailCardTitle}>Periodo da viagem</Text>
        <CalendarDateField
          label="Dia de inicio da viagem"
          onChange={(requestedStartDate) =>
            setDraft((current) => ({ ...current, requestedStartDate }))
          }
          value={draft.requestedStartDate}
        />
        <CalendarDateField
          label="Dia final da viagem"
          onChange={(requestedEndDate) =>
            setDraft((current) => ({ ...current, requestedEndDate }))
          }
          value={draft.requestedEndDate}
        />
      </View>

      <View style={styles.detailCard}>
        <Text style={styles.detailCardTitle}>Atividades</Text>
        <View style={styles.activityTypeWrap}>
          {itineraryActivityChoices.map((activity) => {
            const isActive = draft.selectedActivityKeys.includes(activity.key);

            return (
              <Pressable
                accessibilityRole="button"
                key={activity.key}
                onPress={() => toggleActivity(activity.key)}
                style={[styles.typeChip, isActive ? styles.typeChipActive : undefined]}
              >
                <Text
                  style={[
                    styles.typeChipText,
                    isActive ? styles.typeChipTextActive : undefined
                  ]}
                >
                  {activity.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.detailCard}>
        <Text style={styles.detailCardTitle}>Observacoes</Text>
        <TextInput
          editable={!submitState.isLoading}
          multiline
          onChangeText={(notes) => setDraft((current) => ({ ...current, notes }))}
          placeholder="Preferencias, restricoes, ritmo da viagem ou detalhes para o consultor"
          placeholderTextColor={colors.muted}
          style={[styles.formInput, styles.formTextArea]}
          value={draft.notes}
        />
      </View>

      <View style={styles.detailCard}>
        <Text style={styles.detailCardTitle}>Resumo da cotacao</Text>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Destino</Text>
          <Text style={styles.detailValue}>
            {draft.city}, {draft.country}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Periodo</Text>
          <Text style={styles.detailValue}>
            {formatDateForDisplay(draft.requestedStartDate)} a{" "}
            {formatDateForDisplay(draft.requestedEndDate)}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Atividades</Text>
          <Text style={styles.detailValue}>
            {selectedActivities.length > 0
              ? selectedActivities.map((activity) => activity.label).join(", ")
              : "Nenhuma atividade selecionada"}
          </Text>
        </View>
      </View>

      {submitState.error ? <Text style={styles.formErrorText}>{submitState.error}</Text> : null}

      <Pressable
        accessibilityRole="button"
        disabled={submitState.isLoading}
        onPress={submitItinerary}
        style={[styles.primaryActionButton, submitState.isLoading ? styles.disabledButton : undefined]}
      >
        {submitState.isLoading ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.primaryActionButtonText}>Enviar para cotacao</Text>
        )}
      </Pressable>
    </ScrollView>
  );
};

const TripsScreen = ({
  trips,
  selectedTripId,
  onSelectTrip,
  onOpenDetails
}: {
  trips: Trip[];
  selectedTripId: string | null;
  onSelectTrip: (tripId: string) => void;
  onOpenDetails: () => void;
}) => (
  <ScrollView contentContainerStyle={styles.dashboardContent} showsVerticalScrollIndicator={false}>
    <Text style={styles.screenTitle}>Minhas Viagens</Text>
    {trips.map((trip) => {
      const isSelected = trip.tripId === selectedTripId;
      const durationDays = getTripDurationDays(trip);
      const durationText = durationDays === 1 ? "dia" : "dias";

      return (
        <Pressable
          accessibilityRole="button"
          key={trip.tripId}
          onPress={() => {
            onSelectTrip(trip.tripId);
            onOpenDetails();
          }}
          style={[styles.listCard, isSelected ? styles.listCardActive : undefined]}
        >
          <View style={styles.listCardHeader}>
            <View style={styles.listTextBlock}>
              <Text style={styles.listTitle}>{trip.destination ?? trip.title ?? "Viagem"}</Text>
              <Text style={styles.listSubtitle}>{formatTripPeriod(trip)}</Text>
            </View>
            <View style={styles.listDaysPill}>
              <Text style={styles.listDaysNumber}>{durationDays}</Text>
              <Text style={styles.listDaysText}>{durationText}</Text>
            </View>
          </View>
          <Text style={styles.listStatus}>{getStatusLabel(trip.status)}</Text>
        </Pressable>
      );
    })}
  </ScrollView>
);

const DocumentsScreen = ({
  documents,
  documentsState,
  activeDownloadId,
  onDownload
}: {
  documents: TravelDocument[];
  documentsState: AsyncState;
  activeDownloadId: string | null;
  onDownload: (document: TravelDocument) => void;
}) => (
  <ScrollView contentContainerStyle={styles.dashboardContent} showsVerticalScrollIndicator={false}>
    <View style={styles.documentHeader}>
      <Text style={styles.screenTitle}>Documentos</Text>
      {documentsState.isLoading ? <ActivityIndicator color={colors.burgundy} /> : null}
    </View>
    <View style={styles.detailCard}>
      <DocumentList
        activeDownloadId={activeDownloadId}
        documents={documents}
        onDownload={onDownload}
      />
    </View>
  </ScrollView>
);

const ProfileScreen = ({
  username,
  onSupport,
  onSignOut
}: {
  username?: string;
  onSupport: () => void;
  onSignOut: () => void;
}) => (
  <ScrollView contentContainerStyle={styles.dashboardContent} showsVerticalScrollIndicator={false}>
    <Text style={styles.screenTitle}>Perfil</Text>
    <View style={styles.profileCard}>
      <View style={styles.avatarCircle}>
        <Text style={styles.avatarText}>J</Text>
      </View>
      <Text style={styles.profileName}>Joao</Text>
      <Text style={styles.profileEmail}>{username ?? "usuario@exemplo.com"}</Text>
    </View>
    <Pressable accessibilityRole="button" onPress={onSupport} style={styles.profileAction}>
      <Text style={styles.profileActionText}>Falar com atendimento</Text>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.signOutButton}>
      <Text style={styles.signOutButtonText}>Sair da conta</Text>
    </Pressable>
  </ScrollView>
);

const SupportScreen = ({ onBack }: { onBack: () => void }) => (
  <ScrollView contentContainerStyle={styles.detailsContent} showsVerticalScrollIndicator={false}>
    <ScreenHeader title="Atendimento" onBack={onBack} />
    <HelpCard onSupport={openSupport} />
    <View style={styles.detailCard}>
      <Text style={styles.detailCardTitle}>Canais de suporte</Text>
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>WhatsApp</Text>
        <Text style={styles.detailValue}>Abrir conversa com especialista</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Consultor</Text>
        <Text style={styles.detailValue}>Acompanhamento antes e durante a viagem</Text>
      </View>
    </View>
  </ScrollView>
);

const DashboardHome = ({
  trip,
  tripState,
  onOpenDetails,
  onSelectService,
  onSupport,
  onRefresh
}: {
  trip: Trip;
  tripState: AsyncState;
  onOpenDetails: () => void;
  onSelectService: (service: ServiceItem) => void;
  onSupport: () => void;
  onRefresh: () => Promise<void>;
}) => (
  <ScrollView
    contentContainerStyle={styles.dashboardContent}
    refreshControl={
      <RefreshControl
        colors={[colors.burgundy]}
        refreshing={tripState.isLoading}
        tintColor={colors.burgundy}
        onRefresh={onRefresh}
      />
    }
    showsVerticalScrollIndicator={false}
  >
    <Text style={styles.smallCaption}>Sua proxima viagem</Text>
    <DestinationTripCard trip={trip} onOpenDetails={onOpenDetails} />

    {tripState.error ? (
      <View style={styles.demoNotice}>
        <Text style={styles.demoNoticeText}>Modo demonstracao ativo.</Text>
      </View>
    ) : null}

    <View style={styles.serviceGrid}>
      {serviceItems.map((item) => (
        <ServiceCard item={item} key={item.key} onPress={onSelectService} />
      ))}
    </View>

    <HelpCard onSupport={onSupport} />
  </ScrollView>
);

const Dashboard = () => {
  const auth = useAuth();
  const [view, setView] = useState<AppView>("home");
  const [lastMainView, setLastMainView] = useState<AppView>("home");
  const [selectedService, setSelectedService] = useState<ServiceItem>(serviceItems[0]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(fallbackTrip.tripId);
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [tripState, setTripState] = useState<AsyncState>({ isLoading: true });
  const [documentsState, setDocumentsState] = useState<AsyncState>(initialAsyncState);
  const [activeDownloadId, setActiveDownloadId] = useState<string | null>(null);

  const displayTrips = useMemo(() => (trips.length > 0 ? trips : demoTrips), [trips]);

  const selectedTrip = useMemo(
    () => displayTrips.find((trip) => trip.tripId === selectedTripId) ?? displayTrips[0],
    [displayTrips, selectedTripId]
  );

  const navigate = (nextView: AppView) => {
    setView(nextView);

    if (["home", "trips", "documents", "profile"].includes(nextView)) {
      setLastMainView(nextView);
    }
  };

  const loadDocuments = useCallback(async (tripId: string) => {
    if (demoTrips.some((trip) => trip.tripId === tripId)) {
      setDocuments(demoDocumentsByTrip[tripId] ?? []);
      setDocumentsState(initialAsyncState);
      return;
    }

    setDocumentsState({ isLoading: true });

    try {
      const result = await documentsApi.listForTrip(tripId);
      setDocuments(result);
      setDocumentsState(initialAsyncState);
    } catch (caught) {
      setDocuments([]);
      setDocumentsState({
        isLoading: false,
        error: getDisplayErrorMessage(caught)
      });
    }
  }, []);

  const loadTrips = useCallback(async () => {
    setTripState({ isLoading: true });

    try {
      const result = await tripsApi.list();
      setTrips(result);
      setSelectedTripId((current) => {
        if (current && result.some((trip) => trip.tripId === current)) {
          return current;
        }

        return result[0]?.tripId ?? fallbackTrip.tripId;
      });
      setTripState(initialAsyncState);
    } catch (caught) {
      setTrips(demoTrips);
      setSelectedTripId(fallbackTrip.tripId);
      setTripState({
        isLoading: false,
        error: getDisplayErrorMessage(caught)
      });
    }
  }, []);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  useEffect(() => {
    if (selectedTrip?.tripId) {
      void loadDocuments(selectedTrip.tripId);
    }
  }, [loadDocuments, selectedTrip?.tripId]);

  const handleRefresh = async () => {
    await loadTrips();

    if (selectedTrip?.tripId) {
      await loadDocuments(selectedTrip.tripId);
    }
  };

  const handleDownload = async (document: TravelDocument) => {
    setActiveDownloadId(document.documentId);
    setDocumentsState(initialAsyncState);

    try {
      const result = await documentsApi.createDownloadUrl({
        tripId: document.tripId,
        documentId: document.documentId
      });

      await Linking.openURL(result.download.url);
    } catch (caught) {
      setDocumentsState({
        isLoading: false,
        error: getDisplayErrorMessage(caught)
      });
    } finally {
      setActiveDownloadId(null);
    }
  };

  const handleSignOut = async () => {
    await auth.signOut();
  };

  const handleServicePress = (service: ServiceItem) => {
    if (service.key === "documents") {
      navigate("documents");
      return;
    }

    if (service.key === "support") {
      navigate("support");
      return;
    }

    if (service.key === "itinerary") {
      navigate("itinerary");
      return;
    }

    setSelectedService(service);
    navigate("service");
  };

  const renderContent = () => {
    if (view === "details") {
      return (
        <TripDetailsScreen
          activeDownloadId={activeDownloadId}
          documents={documents}
          documentsState={documentsState}
          onBack={() => navigate(lastMainView)}
          onDownload={handleDownload}
          trip={selectedTrip}
        />
      );
    }

    if (view === "service") {
      return (
        <ServiceScreen
          onBack={() => navigate(lastMainView)}
          service={selectedService}
          trip={selectedTrip}
        />
      );
    }

    if (view === "support") {
      return <SupportScreen onBack={() => navigate(lastMainView)} />;
    }

    if (view === "itinerary") {
      return <ItineraryBuilderScreen onBack={() => navigate(lastMainView)} trip={selectedTrip} />;
    }

    if (view === "trips") {
      return (
        <TripsScreen
          onOpenDetails={() => navigate("details")}
          onSelectTrip={setSelectedTripId}
          selectedTripId={selectedTripId}
          trips={displayTrips}
        />
      );
    }

    if (view === "documents") {
      return (
        <DocumentsScreen
          activeDownloadId={activeDownloadId}
          documents={documents}
          documentsState={documentsState}
          onDownload={handleDownload}
        />
      );
    }

    if (view === "profile") {
      return (
        <ProfileScreen
          onSignOut={handleSignOut}
          onSupport={openSupport}
          username={auth.username}
        />
      );
    }

    return (
      <DashboardHome
        onOpenDetails={() => navigate("details")}
        onRefresh={handleRefresh}
        onSelectService={handleServicePress}
        onSupport={() => navigate("support")}
        trip={selectedTrip}
        tripState={tripState}
      />
    );
  };

  const activeBottomView: AppView = ["home", "trips", "documents", "profile"].includes(view)
    ? view
    : lastMainView;

  return (
    <View style={styles.dashboardShell}>
      <View style={styles.topBar}>
        <IconButton
          accessibilityLabel="Abrir minhas viagens"
          icon={icons.menu}
          onPress={() => navigate("trips")}
        />
        <View style={styles.userHeader}>
          <Text style={styles.helloText}>Ola, Joao</Text>
        </View>
        <IconButton
          accessibilityLabel="Abrir atendimento"
          icon={icons.heart}
          onPress={() => navigate("support")}
        />
      </View>
      {renderContent()}
      <BottomNavigation activeView={activeBottomView} onNavigate={navigate} />
    </View>
  );
};

const Root = () => {
  const auth = useAuth();

  useEffect(() => {
    void syncAppUpdate();
  }, []);

  if (auth.isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar backgroundColor={colors.beige} barStyle="dark-content" />
        <View style={styles.loadingScreen}>
          <ActivityIndicator color={colors.burgundy} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!auth.isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar backgroundColor={colors.beige} barStyle="dark-content" />
      <Dashboard />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.beige,
    flex: 1
  },
  loadingScreen: {
    alignItems: "center",
    backgroundColor: colors.beige,
    flex: 1,
    justifyContent: "center"
  },
  dashboardShell: {
    backgroundColor: colors.beige,
    flex: 1
  },
  dashboardContent: {
    paddingBottom: dashboardBottomPadding,
    paddingHorizontal: 16,
    paddingTop: 8
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: screenTopPadding,
    paddingBottom: 14
  },
  userHeader: {
    alignItems: "center",
    flex: 1
  },
  helloText: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  iconButton: {
    alignItems: "center",
    height: 38,
    justifyContent: "center",
    width: 38
  },
  iconButtonImage: {
    height: 28,
    opacity: 0.96,
    tintColor: colors.wine,
    width: 28
  },
  smallCaption: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    marginBottom: 5
  },
  screenTitle: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 31,
    marginBottom: 14
  },
  tripHero: {
    borderRadius: 8,
    marginBottom: 14,
    overflow: "hidden",
    shadowColor: "#330908",
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 18
  },
  tripHeroImageWrap: {
    height: 236,
    justifyContent: "space-between",
    padding: 12
  },
  tripHeroImage: {
    borderRadius: 8
  },
  tripHeroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(20, 6, 6, 0.12)"
  },
  tripHeroInfo: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  tripHeroKicker: {
    color: colors.white,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 14
  },
  tripHeroTitle: {
    color: colors.white,
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 32,
    marginTop: 2,
    maxWidth: 230
  },
  tripHeroDate: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    marginTop: 2
  },
  daysPill: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.78)",
    borderRadius: 8,
    minWidth: 58,
    paddingHorizontal: 8,
    paddingVertical: 7
  },
  daysPillNumber: {
    color: colors.burgundy,
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 22
  },
  daysPillText: {
    color: colors.ink,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13
  },
  statusPill: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 36,
    paddingHorizontal: 14
  },
  statusPillLabel: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: "800"
  },
  statusValueWrap: {
    alignItems: "center",
    flexDirection: "row",
    gap: 7
  },
  statusPillValue: {
    color: "#287B49",
    fontSize: 11,
    fontWeight: "900"
  },
  statusCheck: {
    backgroundColor: "#2FB464",
    borderRadius: 8,
    color: colors.white,
    fontSize: 10,
    fontWeight: "900",
    height: 16,
    lineHeight: 16,
    overflow: "hidden",
    textAlign: "center",
    width: 16
  },
  demoNotice: {
    backgroundColor: "rgba(77, 12, 11, 0.08)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
    padding: 10
  },
  demoNoticeText: {
    color: colors.burgundy,
    fontSize: 12,
    fontWeight: "900"
  },
  serviceGrid: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
    padding: 10
  },
  serviceCard: {
    alignItems: "center",
    backgroundColor: "rgba(255, 248, 236, 0.82)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 76,
    padding: 9,
    width: "31.7%"
  },
  serviceIconImage: {
    height: 36,
    tintColor: colors.gold,
    width: 36
  },
  serviceLabel: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    marginTop: 7,
    textAlign: "center"
  },
  helpCard: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    minHeight: 100,
    padding: 14
  },
  helpTextBlock: {
    flex: 1,
    paddingRight: 12
  },
  helpTitle: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19
  },
  helpSubtitle: {
    color: colors.beige,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15,
    marginTop: 2
  },
  helpButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 18,
    justifyContent: "center",
    marginTop: 12,
    minHeight: 34,
    paddingHorizontal: 12,
    width: 154
  },
  helpButtonText: {
    color: colors.burgundy,
    fontSize: 11,
    fontWeight: "900"
  },
  whatsCircle: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 26,
    height: 52,
    justifyContent: "center",
    width: 52
  },
  whatsIconImage: {
    height: 34,
    tintColor: colors.gold,
    width: 34
  },
  bottomNav: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    bottom: bottomSafeOffset,
    flexDirection: "row",
    justifyContent: "space-around",
    left: 14,
    minHeight: bottomNavHeight,
    paddingHorizontal: 8,
    position: "absolute",
    right: 14,
    shadowColor: "#330908",
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 14
  },
  bottomNavItem: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center"
  },
  bottomIconImage: {
    height: 22,
    opacity: 0.55,
    tintColor: colors.gold,
    width: 22
  },
  bottomIconImageActive: {
    opacity: 1
  },
  bottomLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13,
    marginTop: 2
  },
  bottomLabelActive: {
    color: colors.burgundy
  },
  detailsContent: {
    backgroundColor: colors.beige,
    paddingBottom: bottomSafeOffset + 28,
    paddingHorizontal: 16,
    paddingTop: 8
  },
  detailsHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12
  },
  backButton: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  backButtonText: {
    color: colors.burgundy,
    fontSize: 12,
    fontWeight: "900"
  },
  detailsHeaderTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900"
  },
  detailCard: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
    padding: 14
  },
  detailCardTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24,
    marginBottom: 10
  },
  detailRow: {
    backgroundColor: "rgba(187, 163, 116, 0.14)",
    borderRadius: 8,
    marginBottom: 9,
    padding: 11
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    textTransform: "uppercase"
  },
  detailValue: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
    marginTop: 4
  },
  formField: {
    marginBottom: 12
  },
  formInput: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
    marginTop: 7,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  formTextArea: {
    minHeight: 78,
    textAlignVertical: "top"
  },
  datePickerButton: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    marginTop: 7,
    minHeight: 44,
    paddingHorizontal: 12
  },
  datePickerText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "900"
  },
  calendarPanel: {
    backgroundColor: "rgba(255, 255, 255, 0.76)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 8,
    padding: 10
  },
  calendarHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8
  },
  calendarNavButton: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    height: 34,
    justifyContent: "center",
    width: 34
  },
  calendarNavText: {
    color: colors.burgundy,
    fontSize: 16,
    fontWeight: "900"
  },
  calendarTitle: {
    color: colors.ink,
    flex: 1,
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center"
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap"
  },
  calendarWeekday: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 24,
    textAlign: "center",
    width: "14.285%"
  },
  calendarDayCell: {
    alignItems: "center",
    height: 38,
    justifyContent: "center",
    width: "14.285%"
  },
  calendarDayCellActive: {
    backgroundColor: colors.burgundy,
    borderRadius: 8
  },
  calendarDayText: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900"
  },
  calendarDayTextActive: {
    color: colors.white
  },
  formSectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8
  },
  activityCard: {
    backgroundColor: "rgba(187, 163, 116, 0.12)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
    padding: 12
  },
  activityTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  activityTypeWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8
  },
  countryOptionList: {
    gap: 8,
    marginTop: 8
  },
  countryOption: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.76)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  countryOptionActive: {
    backgroundColor: "rgba(91, 5, 10, 0.08)",
    borderColor: colors.burgundy
  },
  countryOptionName: {
    color: colors.ink,
    flex: 1,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  countryOptionNameActive: {
    color: colors.burgundy
  },
  countryOptionCode: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    marginLeft: 12
  },
  countryOptionCodeActive: {
    color: colors.burgundy
  },
  typeChip: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  typeChipActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundy
  },
  typeChipText: {
    color: colors.burgundy,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14
  },
  typeChipTextActive: {
    color: colors.white
  },
  smallTextButton: {
    paddingHorizontal: 8,
    paddingVertical: 6
  },
  smallTextButtonText: {
    color: colors.burgundy,
    fontSize: 11,
    fontWeight: "900"
  },
  secondaryActionButton: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    marginBottom: 12,
    minHeight: 46,
    paddingHorizontal: 12
  },
  secondaryActionButtonText: {
    color: colors.burgundy,
    fontSize: 13,
    fontWeight: "900"
  },
  primaryActionButton: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 12
  },
  primaryActionButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "900"
  },
  formErrorText: {
    color: colors.burgundy,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 17,
    marginBottom: 10
  },
  disabledButton: {
    opacity: 0.72
  },
  documentHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  documentFallback: {
    marginTop: 2
  },
  documentSectionTitle: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 18,
    marginBottom: 8
  },
  documentSectionSpacing: {
    marginTop: 8
  },
  documentRow: {
    alignItems: "center",
    backgroundColor: "rgba(187, 163, 116, 0.14)",
    borderRadius: 8,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    marginBottom: 9,
    padding: 11
  },
  documentRowPending: {
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderColor: colors.line,
    borderWidth: 1
  },
  documentText: {
    flex: 1
  },
  documentAction: {
    color: colors.burgundy,
    fontSize: 12,
    fontWeight: "900"
  },
  documentPendingAction: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900"
  },
  listCard: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 10,
    padding: 14
  },
  listCardActive: {
    borderColor: colors.burgundy,
    borderWidth: 2
  },
  listCardHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between"
  },
  listTextBlock: {
    flex: 1
  },
  listTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 23
  },
  listSubtitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
    marginTop: 4
  },
  listDaysPill: {
    alignItems: "center",
    backgroundColor: "rgba(77, 12, 11, 0.08)",
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    minWidth: 54,
    paddingHorizontal: 8,
    paddingVertical: 6
  },
  listDaysNumber: {
    color: colors.burgundy,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 21
  },
  listDaysText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13
  },
  listStatus: {
    color: colors.burgundy,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 17,
    marginTop: 8
  },
  profileCard: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
    padding: 20
  },
  avatarCircle: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 34,
    height: 68,
    justifyContent: "center",
    width: 68
  },
  avatarText: {
    color: colors.white,
    fontSize: 28,
    fontWeight: "900"
  },
  profileName: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26,
    marginTop: 12
  },
  profileEmail: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
    marginTop: 4
  },
  profileAction: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    marginBottom: 10,
    minHeight: 50
  },
  profileActionText: {
    color: colors.burgundy,
    fontSize: 14,
    fontWeight: "900"
  },
  signOutButton: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: 50
  },
  signOutButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }]
  }
});
