import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Alert,
  BackHandler,
  Image,
  ImageBackground,
  type ImageSourcePropType,
  Linking,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View
} from "react-native";
import { AuthProvider, useAuth } from "@features/auth/AuthProvider";
import { LoginScreen } from "@features/auth/LoginScreen";
import { AdminHomeScreen, SellerAccessScreen } from "@features/admin/AdminHomeScreen";
import { syncAppUpdate } from "@services/updates/appUpdates";
import { getDisplayErrorMessage } from "@shared/errors";
import { groupTravelDocuments } from "@features/documents/documentGroups";
import { documentsApi } from "@features/documents/documentsApi";
import type { TravelDocument } from "@features/documents/types";
import { getTripDurationDays } from "@features/trips/tripDates";
import { tripsApi } from "@features/trips/tripsApi";
import type { TouristDestination, Trip, TripStatus } from "@features/trips/types";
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
  | "destinations";

type DetailSection = {
  title: string;
  rows: Array<{ label: string; value: string }>;
};

type ServiceItem = {
  key: string;
  icon: number;
  label: string;
};

type ScrollHandler = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

const initialAsyncState: AsyncState = {
  isLoading: false
};

const colors = {
  wine: "#351B1A",
  burgundy: "#5A1B1A",
  gold: "#8C6B36",
  beige: "#F5F1EA",
  cream: "#FFFCF7",
  white: "#FFFFFF",
  ink: "#2B211F",
  muted: "#635750",
  line: "#E4D9CF",
  soft: "#F8F3EB",
  success: "#276A4B",
  danger: "#923B35"
};

const androidStatusBarHeight = Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : 0;
const screenTopPadding = Platform.OS === "android" ? androidStatusBarHeight + 16 : 12;
const bottomSafeOffset = Platform.OS === "android" ? 42 : 12;
const bottomNavHeight = 74;
const bottomNavContentPadding = bottomSafeOffset + bottomNavHeight + 16;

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

const serviceItems: ServiceItem[] = [
  { key: "air", icon: icons.plane, label: "Aéreo" },
  { key: "hotel", icon: icons.hotel, label: "Hotel" },
  { key: "transfer", icon: icons.transfer, label: "Transfer" },
  { key: "destinations", icon: icons.heart, label: "Roteiro" }
];

const bottomItems: Array<{ view: AppView; icon: number; label: string }> = [
  { view: "home", icon: icons.home, label: "Início" },
  { view: "trips", icon: icons.grid, label: "Viagens" },
  { view: "documents", icon: icons.document, label: "Documentos" },
  { view: "profile", icon: icons.profile, label: "Perfil" }
];

const formatDate = (value?: string, fallback = "A confirmar") => {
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

const getGreetingName = (username?: string) => {
  const value = username?.trim();

  if (!value) return "viajante";
  if (value.includes("@")) return "viajante";
  return value.split(/\s+/)[0] || "viajante";
};

const formatTripPeriod = (trip: Trip) => {
  const start = trip.startDate ? formatDate(trip.startDate) : undefined;
  const end = trip.endDate ? formatDate(trip.endDate) : undefined;

  if (start && end) return start + " a " + end;
  if (start) return "A partir de " + start;
  if (end) return "Até " + end;
  return "Datas a confirmar";
};

const getStatusLabel = (status: TripStatus) => {
  const labels: Record<TripStatus, string> = {
    BLOCKED: "Pendente",
    CANCELLED: "Cancelada",
    COMPLETED: "Concluída",
    CONFIRMED: "Confirmada",
    DRAFT: "Em planejamento",
    IN_PROGRESS: "Em viagem"
  };

  return labels[status];
};

const getStatusColor = (status: TripStatus) => {
  if (status === "CONFIRMED" || status === "IN_PROGRESS") return colors.success;
  if (status === "CANCELLED") return colors.danger;
  if (status === "COMPLETED") return colors.muted;
  return colors.gold;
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
    AVAILABLE: "Disponível",
    PENDING_UPLOAD: "Pendente"
  };

  return labels[status];
};

type DetailRow = DetailSection["rows"][number];

const addDetailRow = (rows: DetailRow[], label: string, value?: string) => {
  const text = value?.trim();
  if (text) rows.push({ label, value: text });
};

const formatSummaryDate = (value?: string) => value ? formatDate(value, "") : undefined;

const formatSummaryDateTime = (date?: string, time?: string) =>
  [formatSummaryDate(date), time?.trim()].filter(Boolean).join(" · ") || undefined;

const getServiceSections = (trip: Trip): Record<string, DetailSection> => {
  const airRows: DetailRow[] = [];
  const flightSegments = trip.flightSegments?.filter((segment) =>
    Object.values(segment).some((value) => typeof value === "string" && value.trim())
  ) ?? [];

  if (flightSegments.length > 0) {
    flightSegments.forEach((segment, index) => {
      const route = [segment.origin?.trim(), segment.destination?.trim()]
        .filter(Boolean)
        .join(" → ");
      addDetailRow(airRows, `Trecho ${index + 1}`, route);
      addDetailRow(airRows, "Companhia", segment.airline);
      addDetailRow(airRows, "Número do voo", segment.flightNumber);
      addDetailRow(airRows, "Partida", formatSummaryDateTime(segment.departureDate, segment.departureTime));
      addDetailRow(airRows, "Chegada", formatSummaryDateTime(segment.arrivalDate, segment.arrivalTime));
      addDetailRow(airRows, "Terminal de embarque", segment.departureTerminal);
      addDetailRow(airRows, "Terminal de chegada", segment.arrivalTerminal);
    });
  } else {
    addDetailRow(airRows, "Aeroporto", trip.airportName);
    addDetailRow(airRows, "Companhia", trip.airline);
    addDetailRow(airRows, "Dia do embarque", formatSummaryDate(trip.boardingDate));
    addDetailRow(airRows, "Hora do embarque", trip.boardingTime);
    addDetailRow(airRows, "Número do voo", trip.flightNumber);
  }

  addDetailRow(airRows, "Localizador", trip.flightLocator);
  addDetailRow(airRows, "Bagagem de mão", trip.carryOnBaggage);
  addDetailRow(airRows, "Bagagem despachada", trip.checkedBaggage);
  addDetailRow(airRows, "Assento", trip.seat);
  addDetailRow(airRows, "Portão de embarque", trip.boardingGate);
  addDetailRow(airRows, "Status do voo", trip.flightStatus);

  const hotelRows: DetailRow[] = [];
  addDetailRow(hotelRows, "Hotel", trip.hotelName);
  addDetailRow(hotelRows, "Endereço", trip.hotelAddress);
  addDetailRow(hotelRows, "Check-in", formatSummaryDateTime(trip.checkInDate, trip.checkInTime));
  addDetailRow(hotelRows, "Check-out", formatSummaryDateTime(trip.checkOutDate, trip.checkOutTime));
  addDetailRow(hotelRows, "Localizador da reserva", trip.hotelReservationCode);
  addDetailRow(hotelRows, "Tipo de quarto", trip.hotelRoomType);
  addDetailRow(hotelRows, "Quantidade de quartos", trip.hotelRoomCount);
  addDetailRow(hotelRows, "Contato do hotel", trip.hotelPhone);
  addDetailRow(hotelRows, "Quarto", trip.roomNumber);
  addDetailRow(hotelRows, "Andar", trip.floor);

  const transferRows: DetailRow[] = [];
  addDetailRow(transferRows, "Prestador", trip.transferProvider);
  addDetailRow(transferRows, "Data", formatSummaryDate(trip.transferDate));
  addDetailRow(transferRows, "Horário", trip.transferTime);
  addDetailRow(transferRows, "Origem", trip.transferPickupLocation);
  addDetailRow(transferRows, "Destino", trip.transferDropoffLocation);
  addDetailRow(transferRows, "Contato", trip.transferContact);
  addDetailRow(transferRows, "Reserva", trip.transferReference);

  const insuranceRows: DetailRow[] = [];
  addDetailRow(insuranceRows, "Seguradora", trip.insuranceProvider);
  addDetailRow(insuranceRows, "Plano", trip.insurancePlan);
  addDetailRow(insuranceRows, "Início da vigência", formatSummaryDate(trip.insuranceStartDate));
  addDetailRow(insuranceRows, "Fim da vigência", formatSummaryDate(trip.insuranceEndDate));
  addDetailRow(insuranceRows, "Coberturas principais", trip.insuranceCoverageSummary);
  addDetailRow(insuranceRows, "Assistência emergencial", trip.insuranceEmergencyPhone);

  return {
    air: { title: "Aéreo", rows: airRows },
    hotel: { title: "Hotel", rows: hotelRows },
    transfer: { title: "Transfer", rows: transferRows },
    insurance: { title: "Seguro viagem", rows: insuranceRows }
  };
};

const openWhatsAppMessage = async (message: string) => {
  const url = buildWhatsAppUrl({
    phoneNumber: env.supportWhatsAppPhone,
    message
  });

  try {
    const canOpen = await Linking.canOpenURL(url);

    if (!canOpen) {
      Alert.alert("Atendimento", "Não foi possível abrir o WhatsApp neste dispositivo.");
      return;
    }

    await Linking.openURL(url);
  } catch {
    Alert.alert("Atendimento", "Não foi possível abrir o atendimento agora.");
  }
};

const openSupport = async () => {
  await openWhatsAppMessage("Olá, preciso de ajuda com minha viagem Casa Forte Turismo.");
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
    hitSlop={4}
    onPress={onPress}
    style={({ pressed }) => [styles.iconButton, pressed ? styles.pressed : undefined]}
  >
    <Image accessibilityIgnoresInvertColors resizeMode="contain" source={icon} style={styles.iconButtonImage} />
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
    accessibilityLabel={item.label + " da viagem"}
    accessibilityRole="button"
    onPress={() => onPress(item)}
    style={({ pressed }) => [styles.serviceCard, pressed ? styles.pressed : undefined]}
  >
    <Image accessibilityIgnoresInvertColors resizeMode="contain" source={item.icon} style={styles.serviceIconImage} />
    <Text style={styles.serviceLabel}>{item.label}</Text>
  </Pressable>
);

const DestinationTripCard = ({
  trip,
  onOpenDetails
}: {
  trip: Trip;
  onOpenDetails?: () => void;
}) => {
  const destinationLabel = trip.destination ?? trip.title ?? "Viagem";
  const cardContent = (
    <ImageBackground
      imageStyle={styles.tripHeroImage}
      resizeMode="cover"
      source={getDestinationImage(trip)}
      style={styles.tripHeroImageWrap}
    >
      <View style={styles.tripHeroShade} />
      <View style={styles.tripHeroInfo}>
        <View style={styles.tripHeroText}>
          <Text style={styles.tripHeroKicker}>Sua viagem</Text>
          <Text style={styles.tripHeroTitle}>{destinationLabel}</Text>
          <Text style={styles.tripHeroDate}>{formatTripPeriod(trip)}</Text>
        </View>
        {trip.startDate && trip.endDate ? (
          <View style={styles.daysPill}>
            <Text style={styles.daysPillNumber}>{getTripDurationDays(trip)}</Text>
            <Text style={styles.daysPillText}>
              {getTripDurationDays(trip) === 1 ? "dia" : "dias"}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.statusPill}>
        <Text style={styles.statusPillLabel}>Status da viagem</Text>
        <View style={styles.statusValueWrap}>
          <Text style={[styles.statusPillValue, { color: getStatusColor(trip.status) }]}>
            {getStatusLabel(trip.status)}
          </Text>
          <View style={[styles.statusDot, { backgroundColor: getStatusColor(trip.status) }]} />
        </View>
      </View>
    </ImageBackground>
  );

  if (!onOpenDetails) {
    return <View style={styles.tripHero}>{cardContent}</View>;
  }

  return (
    <Pressable
      accessibilityLabel={"Abrir detalhes da viagem para " + destinationLabel}
      accessibilityRole="button"
      hitSlop={2}
      onPress={onOpenDetails}
      style={({ pressed }) => [styles.tripHero, pressed ? styles.pressed : undefined]}
    >
      {cardContent}
    </Pressable>
  );
};

const HelpCard = ({ onSupport }: { onSupport: () => void }) => (
  <View style={styles.helpCard}>
    <View style={styles.helpTextBlock}>
      <Text style={styles.helpTitle}>Precisa de ajuda?</Text>
      <Text style={styles.helpSubtitle}>Fale com seu consultor</Text>
      <Pressable
        accessibilityRole="button"
        hitSlop={4}
        onPress={onSupport}
        style={({ pressed }) => [styles.helpButton, pressed ? styles.pressed : undefined]}
      >
        <Text style={styles.helpButtonText}>Falar com especialista</Text>
      </Pressable>
    </View>
    <Pressable
      accessibilityLabel="Abrir atendimento"
      accessibilityRole="button"
      hitSlop={4}
      onPress={onSupport}
      style={({ pressed }) => [styles.whatsCircle, pressed ? styles.pressed : undefined]}
    >
      <Image accessibilityIgnoresInvertColors resizeMode="contain" source={icons.support} style={styles.whatsIconImage} />
    </Pressable>
  </View>
);

const StateCard = ({
  title,
  description,
  actionLabel,
  onAction,
  isError = false,
  icon
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  isError?: boolean;
  icon?: number;
}) => (
  <View style={styles.stateCard}>
    <View style={[styles.stateIconWrap, isError ? styles.stateIconWrapError : undefined]}>
      <Image
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        source={icon ?? (isError ? icons.support : icons.plane)}
        style={[styles.stateIcon, isError ? styles.stateIconError : undefined]}
      />
    </View>
    <Text style={styles.stateTitle}>{title}</Text>
    <Text style={styles.stateDescription}>{description}</Text>
    {actionLabel && onAction ? (
      <Pressable
        accessibilityRole="button"
        hitSlop={4}
        onPress={onAction}
        style={({ pressed }) => [styles.stateAction, pressed ? styles.pressed : undefined]}
      >
        <Text style={styles.stateActionText}>{actionLabel}</Text>
      </Pressable>
    ) : null}
  </View>
);

const BottomNavigation = ({
  activeView,
  onNavigate,
  visible
}: {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  visible: boolean;
}) => {
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(translateY, {
        toValue: visible ? 0 : bottomNavHeight + Math.max(10, bottomSafeOffset - 8) + 12,
        duration: 180,
        useNativeDriver: true
      }),
      Animated.timing(opacity, {
        toValue: visible ? 1 : 0,
        duration: 150,
        useNativeDriver: true
      })
    ]);

    animation.start();
    return () => animation.stop();
  }, [opacity, translateY, visible]);

  return (
    <Animated.View
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
      pointerEvents={visible ? "auto" : "none"}
      style={[styles.bottomNav, { opacity, transform: [{ translateY }] }]}
    >
      {bottomItems.map((item) => {
        const isActive = activeView === item.view;

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: isActive }}
            hitSlop={2}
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
    </Animated.View>
  );
};

const DetailCard = ({ section }: { section: DetailSection }) => section.rows.length > 0 ? (
  <View style={styles.detailCard}>
    <Text style={styles.detailCardTitle}>{section.title}</Text>
    {section.rows.map((row, index) => (
      <View key={`${section.title}-${row.label}-${index}`} style={styles.detailRow}>
        <Text style={styles.detailLabel}>{row.label}</Text>
        <Text style={styles.detailValue}>{row.value}</Text>
      </View>
    ))}
  </View>
) : null;

const DocumentList = ({
  documents,
  isLoading,
  activeDownloadId,
  onDownload
}: {
  documents: TravelDocument[];
  isLoading: boolean;
  activeDownloadId: string | null;
  onDownload: (document: TravelDocument) => void;
}) => {
  if (documents.length === 0) {
    if (isLoading) {
      return (
        <View style={styles.loadingInline}>
          <ActivityIndicator color={colors.burgundy} />
          <Text style={styles.loadingInlineText}>Carregando documentos...</Text>
        </View>
      );
    }

    return (
      <StateCard
        description="Quando os documentos da viagem forem enviados, eles aparecerão aqui."
        icon={icons.document}
        title="Nenhum documento disponível"
      />
    );
  }

  const groupedDocuments = groupTravelDocuments(documents);

  const renderDocumentRow = (document: TravelDocument, label?: string) => (
    <Pressable
      accessibilityLabel={"Abrir documento " + (label ?? document.fileName)}
      accessibilityRole="button"
      accessibilityState={{ disabled: activeDownloadId === document.documentId }}
      disabled={activeDownloadId === document.documentId}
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
        {activeDownloadId === document.documentId ? "Abrindo…" : "Abrir"}
      </Text>
    </Pressable>
  );

  const renderPendingRow = (label: string) => (
    <View key={label} style={[styles.documentRow, styles.documentRowPending]}>
      <View style={styles.documentText}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>Arquivo ainda não enviado</Text>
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
    <Pressable
      accessibilityLabel="Voltar à tela anterior"
      accessibilityRole="button"
      hitSlop={4}
      onPress={onBack}
      style={styles.backButton}
    >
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
  onDownload,
  onRetryDocuments,
  onScroll
}: {
  trip: Trip;
  documents: TravelDocument[];
  documentsState: AsyncState;
  activeDownloadId: string | null;
  onBack: () => void;
  onDownload: (document: TravelDocument) => void;
  onRetryDocuments: () => void;
  onScroll: ScrollHandler;
}) => {
  const sections = Object.values(getServiceSections(trip))
    .filter((section) => section.rows.length > 0);

  return (
    <ScrollView
      contentContainerStyle={styles.detailsContent}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title="Detalhes da viagem" onBack={onBack} />

      <DestinationTripCard trip={trip} />

      {sections.map((section) => (
        <DetailCard key={section.title} section={section} />
      ))}

      <View style={styles.detailCard}>
        <View style={styles.documentHeader}>
          <Text style={styles.detailCardTitle}>Documentos</Text>
          {documentsState.isLoading ? <ActivityIndicator color={colors.burgundy} /> : null}
        </View>
        {documentsState.error ? (
          <StateCard
            actionLabel="Tentar novamente"
            description={documentsState.error}
            icon={icons.document}
            isError
            onAction={onRetryDocuments}
            title="Não foi possível carregar os documentos"
          />
        ) : (
          <DocumentList
            activeDownloadId={activeDownloadId}
            documents={documents}
            isLoading={documentsState.isLoading}
            onDownload={onDownload}
          />
        )}
      </View>
    </ScrollView>
  );
};

const ServiceScreen = ({
  service,
  trip,
  onBack,
  onScroll
}: {
  service: ServiceItem;
  trip: Trip;
  onBack: () => void;
  onScroll: ScrollHandler;
}) => {
  const section = getServiceSections(trip)[service.key] ?? {
    title: service.label,
    rows: []
  };

  return (
    <ScrollView
      contentContainerStyle={styles.detailsContent}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title={service.label} onBack={onBack} />
      {section.rows.length > 0 ? (
        <DetailCard section={section} />
      ) : (
        <StateCard
          description="Os dados desse serviço aparecerão aqui quando forem reconhecidos no documento."
          icon={service.icon}
          title="Informações ainda não disponíveis"
        />
      )}
      <HelpCard onSupport={openSupport} />
    </ScrollView>
  );
};

const openDestinationOnMap = async (destination: TouristDestination) => {
  const hasCoordinates =
    destination.latitude !== undefined && destination.longitude !== undefined;
  const query = hasCoordinates
    ? `${destination.latitude},${destination.longitude}`
    : destination.address;
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Não foi possível abrir o mapa", "Tente novamente ou pesquise pelo endereço.");
  }
};

const TouristDestinationsScreen = ({
  trip,
  onBack,
  onSupport,
  onScroll
}: {
  trip: Trip;
  onBack: () => void;
  onSupport: () => void;
  onScroll: ScrollHandler;
}) => {
  const destinations = trip.touristDestinations ?? [];
  const tripName = trip.destination ?? trip.title ?? "sua viagem";

  return (
    <ScrollView
      contentContainerStyle={styles.detailsContent}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title="Roteiro" onBack={onBack} />
      <View style={styles.detailCard}>
        <Text style={styles.detailCardTitle}>Destinos de {tripName}</Text>
        <Text style={styles.destinationIntro}>
          Pontos turísticos cadastrados para esta viagem.
        </Text>
      </View>

      {destinations.length === 0 ? (
        <StateCard
          actionLabel="Falar com um consultor"
          description="Os pontos turísticos e endereços aparecerão aqui quando forem cadastrados para esta viagem."
          icon={icons.grid}
          onAction={onSupport}
          title="Nenhum destino cadastrado ainda"
        />
      ) : (
        destinations.map((destination, index) => (
          <View key={destination.destinationId} style={styles.destinationCard}>
            <View style={styles.destinationHeading}>
              <View style={styles.destinationNumber}>
                <Text style={styles.destinationNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles.destinationName}>{destination.name}</Text>
            </View>
            <Text style={styles.detailLabel}>Endereço</Text>
            <Text style={styles.detailValue}>{destination.address}</Text>
            {destination.latitude !== undefined && destination.longitude !== undefined ? (
              <Text style={styles.destinationCoordinates}>
                {destination.latitude}, {destination.longitude}
              </Text>
            ) : null}
            <Pressable
              accessibilityLabel={`Abrir ${destination.name} no mapa`}
              accessibilityRole="button"
              hitSlop={2}
              onPress={() => {
                void openDestinationOnMap(destination);
              }}
              style={({ pressed }) => [styles.destinationMapButton, pressed ? styles.pressed : undefined]}
            >
              <Text style={styles.destinationMapButtonText}>Abrir no mapa</Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
};

const TripsScreen = ({
  trips,
  tripsState,
  selectedTripId,
  onSelectTrip,
  onOpenDetails,
  onRefresh,
  onSupport,
  onScroll
}: {
  trips: Trip[];
  tripsState: AsyncState;
  selectedTripId: string | null;
  onSelectTrip: (tripId: string) => void;
  onOpenDetails: () => void;
  onRefresh: () => Promise<void>;
  onSupport: () => void;
  onScroll: ScrollHandler;
}) => (
  <ScrollView
    contentContainerStyle={styles.dashboardContent}
    onScroll={onScroll}
    refreshControl={
      <RefreshControl
        colors={[colors.burgundy]}
        onRefresh={onRefresh}
        refreshing={tripsState.isLoading}
        tintColor={colors.burgundy}
      />
    }
    scrollEventThrottle={16}
    showsVerticalScrollIndicator={false}
  >
    <Text style={styles.screenTitle}>Minhas Viagens</Text>
    {tripsState.error ? (
      <StateCard
        actionLabel="Tentar novamente"
        description={tripsState.error}
        isError
        onAction={onRefresh}
        title="Não foi possível carregar suas viagens"
      />
    ) : null}
    {tripsState.isLoading && trips.length === 0 ? (
      <View style={styles.loadingInline}>
        <ActivityIndicator color={colors.burgundy} />
        <Text style={styles.loadingInlineText}>Carregando suas viagens…</Text>
      </View>
    ) : null}
    {!tripsState.isLoading && !tripsState.error && trips.length === 0 ? (
      <StateCard
        actionLabel="Falar com um consultor"
        description="Quando uma viagem for cadastrada para você, os detalhes e as datas aparecerão aqui."
        onAction={onSupport}
        title="Você ainda não tem viagens"
      />
    ) : null}
    {trips.map((trip) => {
      const isSelected = trip.tripId === selectedTripId;
      const durationDays =
        trip.startDate && trip.endDate ? getTripDurationDays(trip) : undefined;
      const durationText = durationDays === 1 ? "dia" : "dias";

      return (
        <Pressable
          accessibilityLabel={"Abrir viagem " + (trip.destination ?? trip.title ?? "Viagem")}
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          hitSlop={2}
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
            {durationDays ? (
              <View style={styles.listDaysPill}>
                <Text style={styles.listDaysNumber}>{durationDays}</Text>
                <Text style={styles.listDaysText}>{durationText}</Text>
              </View>
            ) : null}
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
  tripsState,
  activeDownloadId,
  selectedTrip,
  onDownload,
  onRefresh,
  onScroll
}: {
  documents: TravelDocument[];
  documentsState: AsyncState;
  tripsState: AsyncState;
  activeDownloadId: string | null;
  selectedTrip: Trip | null;
  onDownload: (document: TravelDocument) => void;
  onRefresh: () => void;
  onScroll: ScrollHandler;
}) => (
  <ScrollView
    contentContainerStyle={styles.dashboardContent}
    onScroll={onScroll}
    refreshControl={
      <RefreshControl
        colors={[colors.burgundy]}
        onRefresh={onRefresh}
        refreshing={documentsState.isLoading || (!selectedTrip && tripsState.isLoading)}
        tintColor={colors.burgundy}
      />
    }
    scrollEventThrottle={16}
    showsVerticalScrollIndicator={false}
  >
    <View style={styles.documentHeader}>
      <Text style={styles.screenTitle}>Documentos</Text>
      {documentsState.isLoading ? <ActivityIndicator color={colors.burgundy} /> : null}
    </View>
    {documentsState.error ? (
      <StateCard
        actionLabel="Tentar novamente"
        description={documentsState.error}
        icon={icons.document}
        isError
        onAction={onRefresh}
        title="Não foi possível carregar os documentos"
      />
    ) : !selectedTrip && tripsState.isLoading ? (
      <View style={styles.loadingInline}>
        <ActivityIndicator color={colors.burgundy} />
        <Text style={styles.loadingInlineText}>Carregando suas viagens...</Text>
      </View>
    ) : !selectedTrip && tripsState.error ? (
      <StateCard
        actionLabel="Tentar novamente"
        description={tripsState.error}
        isError
        onAction={onRefresh}
        title="Não foi possível consultar suas viagens"
      />
    ) : !selectedTrip ? (
      <StateCard
        description="Os documentos estarão disponíveis assim que uma viagem for cadastrada."
        icon={icons.document}
        title="Nenhuma viagem para consultar"
      />
    ) : (
      <View style={documents.length > 0 ? styles.detailCard : undefined}>
        <DocumentList
          activeDownloadId={activeDownloadId}
          documents={documents}
          isLoading={documentsState.isLoading}
          onDownload={onDownload}
        />
      </View>
    )}
  </ScrollView>
);

const ProfileScreen = ({
  username,
  onSupport,
  onSignOut,
  onScroll
}: {
  username?: string;
  onSupport: () => void;
  onSignOut: () => void;
  onScroll: ScrollHandler;
}) => {
  const accountEmail = username?.trim();
  const initial = (accountEmail?.charAt(0) || "C").toLocaleUpperCase("pt-BR");

  return (
    <ScrollView
      contentContainerStyle={styles.dashboardContent}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.screenTitle}>Perfil</Text>
      <View style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.profileName}>Minha conta</Text>
        <Text style={styles.profileEmail}>{accountEmail ?? "Conta Casa Forte"}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        hitSlop={4}
        onPress={onSupport}
        style={({ pressed }) => [styles.profileAction, pressed ? styles.pressed : undefined]}
      >
        <Text style={styles.profileActionText}>Falar com atendimento</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        hitSlop={4}
        onPress={onSignOut}
        style={({ pressed }) => [styles.signOutButton, pressed ? styles.pressed : undefined]}
      >
        <Text style={styles.signOutButtonText}>Sair da conta</Text>
      </Pressable>
    </ScrollView>
  );
};

const SupportScreen = ({ onBack, onScroll }: { onBack: () => void; onScroll: ScrollHandler }) => (
  <ScrollView
    contentContainerStyle={styles.detailsContent}
    onScroll={onScroll}
    scrollEventThrottle={16}
    showsVerticalScrollIndicator={false}
  >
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
  onRefresh,
  onScroll
}: {
  trip: Trip | null;
  tripState: AsyncState;
  onOpenDetails: () => void;
  onSelectService: (service: ServiceItem) => void;
  onSupport: () => void;
  onRefresh: () => Promise<void>;
  onScroll: ScrollHandler;
}) => (
  <ScrollView
    contentContainerStyle={styles.dashboardContent}
    onScroll={onScroll}
    refreshControl={
      <RefreshControl
        colors={[colors.burgundy]}
        refreshing={tripState.isLoading}
        tintColor={colors.burgundy}
        onRefresh={onRefresh}
      />
    }
    scrollEventThrottle={16}
    showsVerticalScrollIndicator={false}
  >
    {tripState.error ? (
      <StateCard
        actionLabel="Tentar novamente"
        description={tripState.error}
        isError
        onAction={() => {
          void onRefresh();
        }}
        title="Não foi possível carregar sua viagem"
      />
    ) : null}
    {tripState.isLoading && !trip ? (
      <View style={styles.loadingInline}>
        <ActivityIndicator color={colors.burgundy} />
        <Text style={styles.loadingInlineText}>Carregando sua viagem…</Text>
      </View>
    ) : null}
    {!tripState.isLoading && !tripState.error && !trip ? (
      <StateCard
        actionLabel="Falar com um consultor"
        description="Quando uma viagem for cadastrada para você, os detalhes e as datas aparecerão aqui."
        onAction={onSupport}
        title="Sua próxima viagem começa aqui"
      />
    ) : null}
    {trip ? (
      <>
        <DestinationTripCard onOpenDetails={onOpenDetails} trip={trip} />
        <Text style={styles.smallCaption}>Serviços da viagem</Text>
        <View style={styles.serviceGrid}>
          {serviceItems.map((item) => (
            <ServiceCard item={item} key={item.key} onPress={onSelectService} />
          ))}
        </View>
      </>
    ) : null}

    <HelpCard onSupport={onSupport} />
  </ScrollView>
);

const Dashboard = () => {
  const auth = useAuth();
  const [view, setView] = useState<AppView>("home");
  const [lastMainView, setLastMainView] = useState<AppView>("home");
  const [selectedService, setSelectedService] = useState<ServiceItem>(serviceItems[0]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [tripState, setTripState] = useState<AsyncState>({ isLoading: true });
  const [documentsState, setDocumentsState] = useState<AsyncState>(initialAsyncState);
  const [activeDownloadId, setActiveDownloadId] = useState<string | null>(null);
  const [bottomNavVisible, setBottomNavVisible] = useState(true);
  const previousScrollOffset = useRef(0);

  const displayTrips = trips;

  const selectedTrip = useMemo(
    () => displayTrips.find((trip) => trip.tripId === selectedTripId) ?? displayTrips[0] ?? null,
    [displayTrips, selectedTripId]
  );

  const navigate = useCallback((nextView: AppView) => {
    setView(nextView);

    if (["home", "trips", "documents", "profile"].includes(nextView)) {
      setLastMainView(nextView);
    }
  }, []);

  const handleContentScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = Math.max(0, event.nativeEvent.contentOffset.y);
    const delta = offset - previousScrollOffset.current;
    previousScrollOffset.current = offset;

    if (offset <= 8 || delta < -2) {
      setBottomNavVisible(true);
    } else if (delta > 2) {
      setBottomNavVisible(false);
    }
  }, []);

  useEffect(() => {
    previousScrollOffset.current = 0;
    setBottomNavVisible(true);
  }, [view]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (view === "home") return false;
      navigate(["details", "service", "support", "destinations"].includes(view) ? lastMainView : "home");
      return true;
    });

    return () => subscription.remove();
  }, [lastMainView, navigate, view]);

  const loadDocuments = useCallback(async (tripId: string) => {
    setDocuments([]);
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

        return result[0]?.tripId ?? null;
      });
      setTripState(initialAsyncState);
    } catch (caught) {
      setTrips([]);
      setSelectedTripId(null);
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
    } else {
      setDocuments([]);
      setDocumentsState(initialAsyncState);
    }
  }, [loadDocuments, selectedTrip?.tripId]);

  const handleRefresh = async () => {
    await loadTrips();
  };

  const handleRetryDocuments = () => {
    if (selectedTrip?.tripId) {
      void loadDocuments(selectedTrip.tripId);
    } else {
      void loadTrips();
    }
  };

  const handleDownload = async (document: TravelDocument) => {
    setActiveDownloadId(document.documentId);

    try {
      const result = await documentsApi.createDownloadUrl({
        tripId: document.tripId,
        documentId: document.documentId
      });

      await Linking.openURL(result.download.url);
    } catch (caught) {
      Alert.alert("Não foi possível abrir o documento", getDisplayErrorMessage(caught));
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

    if (service.key === "destinations") {
      navigate("destinations");
      return;
    }

    setSelectedService(service);
    navigate("service");
  };

  const renderContent = () => {
    if (view === "details" && selectedTrip) {
      return (
        <TripDetailsScreen
          activeDownloadId={activeDownloadId}
          documents={documents}
          documentsState={documentsState}
          onBack={() => navigate(lastMainView)}
          onDownload={handleDownload}
          onRetryDocuments={handleRetryDocuments}
          onScroll={handleContentScroll}
          trip={selectedTrip}
        />
      );
    }

    if (view === "service" && selectedTrip) {
      return (
        <ServiceScreen
          onBack={() => navigate(lastMainView)}
          onScroll={handleContentScroll}
          service={selectedService}
          trip={selectedTrip}
        />
      );
    }

    if (view === "support") {
      return <SupportScreen onBack={() => navigate(lastMainView)} onScroll={handleContentScroll} />;
    }

    if (view === "destinations" && selectedTrip) {
      return (
        <TouristDestinationsScreen
          onBack={() => navigate(lastMainView)}
          onSupport={() => navigate("support")}
          onScroll={handleContentScroll}
          trip={selectedTrip}
        />
      );
    }

    if (["details", "service", "destinations"].includes(view) && !selectedTrip) {
      return (
        <ScrollView
          contentContainerStyle={styles.detailsContent}
          onScroll={handleContentScroll}
          scrollEventThrottle={16}
        >
          <ScreenHeader onBack={() => navigate(lastMainView)} title="Suas viagens" />
          <StateCard
            actionLabel="Ir para minhas viagens"
            description="Escolha uma viagem para consultar os detalhes e os serviços."
            onAction={() => navigate("trips")}
            title="Nenhuma viagem selecionada"
          />
        </ScrollView>
      );
    }

    if (view === "trips") {
      return (
        <TripsScreen
          onOpenDetails={() => navigate("details")}
          onScroll={handleContentScroll}
          onSelectTrip={setSelectedTripId}
          onRefresh={handleRefresh}
          onSupport={openSupport}
          selectedTripId={selectedTripId}
          tripsState={tripState}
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
          tripsState={tripState}
          onRefresh={handleRetryDocuments}
          onDownload={handleDownload}
          onScroll={handleContentScroll}
          selectedTrip={selectedTrip}
        />
      );
    }

    if (view === "profile") {
      return (
        <ProfileScreen
          onSignOut={handleSignOut}
          onSupport={openSupport}
          onScroll={handleContentScroll}
          username={auth.username}
        />
      );
    }

    return (
      <DashboardHome
        onOpenDetails={() => navigate("details")}
        onRefresh={handleRefresh}
        onScroll={handleContentScroll}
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
          <Text style={styles.helloText}>Olá, {getGreetingName(auth.username)}</Text>
        </View>
        <IconButton
          accessibilityLabel="Abrir atendimento"
          icon={icons.support}
          onPress={() => navigate("support")}
        />
      </View>
      {renderContent()}
      <BottomNavigation
        activeView={activeBottomView}
        onNavigate={navigate}
        visible={bottomNavVisible}
      />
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
      {auth.role === "ADMIN" ? (
        <AdminHomeScreen username={auth.username} onSignOut={() => void auth.signOut()} />
      ) : auth.role === "SELLER" ? (
        <SellerAccessScreen username={auth.username} onSignOut={() => void auth.signOut()} />
      ) : (
        <Dashboard />
      )}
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
    paddingBottom: bottomNavContentPadding,
    paddingHorizontal: 20,
    paddingTop: 12
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: screenTopPadding,
    paddingBottom: 16
  },
  userHeader: {
    alignItems: "center",
    flex: 1
  },
  helloText: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 24
  },
  iconButton: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
    height: 46,
    justifyContent: "center",
    width: 46
  },
  iconButtonImage: {
    height: 22,
    opacity: 0.92,
    tintColor: colors.burgundy,
    width: 22
  },
  smallCaption: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    marginBottom: 9,
    marginTop: 4
  },
  screenTitle: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: "700",
    lineHeight: 32,
    marginBottom: 18
  },
  tripHero: {
    borderRadius: 18,
    marginBottom: 18,
    overflow: "hidden",
    shadowColor: colors.wine,
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3
  },
  tripHeroImageWrap: {
    height: 218,
    justifyContent: "space-between",
    padding: 16
  },
  tripHeroImage: {
    borderRadius: 18
  },
  tripHeroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(20, 6, 6, 0.34)"
  },
  tripHeroInfo: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  tripHeroText: {
    flex: 1,
    paddingRight: 8
  },
  tripHeroKicker: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18
  },
  tripHeroTitle: {
    color: colors.white,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30,
    marginTop: 4,
    maxWidth: 250
  },
  tripHeroDate: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    marginTop: 5
  },
  daysPill: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.78)",
    borderRadius: 14,
    minWidth: 58,
    paddingHorizontal: 10,
    paddingVertical: 8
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
    minHeight: 42,
    paddingHorizontal: 14
  },
  statusPillLabel: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "600"
  },
  statusValueWrap: {
    alignItems: "center",
    flexDirection: "row",
    gap: 7
  },
  statusPillValue: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700"
  },
  statusDot: {
    borderRadius: 5,
    height: 9,
    width: 9
  },
  stateCard: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 18,
    paddingHorizontal: 22,
    paddingVertical: 26
  },
  stateIconWrap: {
    alignItems: "center",
    backgroundColor: colors.soft,
    borderRadius: 28,
    height: 56,
    justifyContent: "center",
    marginBottom: 14,
    width: 56
  },
  stateIconWrapError: {
    backgroundColor: "#F8EDEA"
  },
  stateIcon: {
    height: 28,
    tintColor: colors.burgundy,
    width: 28
  },
  stateIconError: {
    tintColor: colors.danger
  },
  stateTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24,
    textAlign: "center"
  },
  stateDescription: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "400",
    lineHeight: 21,
    marginTop: 8,
    textAlign: "center"
  },
  stateAction: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 14,
    justifyContent: "center",
    marginTop: 18,
    minHeight: 48,
    paddingHorizontal: 18
  },
  stateActionText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "700"
  },
  loadingInline: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
    minHeight: 72,
    paddingHorizontal: 18
  },
  loadingInlineText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "500"
  },
  serviceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
    marginBottom: 18
  },
  serviceCard: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 98,
    padding: 14,
    width: "47%"
  },
  serviceIconImage: {
    height: 28,
    tintColor: colors.burgundy,
    width: 28
  },
  serviceLabel: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginTop: 10,
    textAlign: "center"
  },
  helpCard: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    minHeight: 112,
    padding: 18
  },
  helpTextBlock: {
    flex: 1,
    paddingRight: 12
  },
  helpTitle: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 22
  },
  helpSubtitle: {
    color: colors.beige,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
    marginTop: 3
  },
  helpButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 14,
    justifyContent: "center",
    marginTop: 14,
    minHeight: 46,
    paddingHorizontal: 14,
    width: 178
  },
  helpButtonText: {
    color: colors.burgundy,
    fontSize: 13,
    fontWeight: "700"
  },
  whatsCircle: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 28,
    height: 56,
    justifyContent: "center",
    width: 56
  },
  whatsIconImage: {
    height: 30,
    tintColor: colors.burgundy,
    width: 30
  },
  bottomNav: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 20,
    borderWidth: 1,
    bottom: Math.max(10, bottomSafeOffset - 8),
    flexDirection: "row",
    justifyContent: "space-around",
    left: 14,
    minHeight: bottomNavHeight,
    paddingHorizontal: 8,
    position: "absolute",
    right: 14,
    shadowColor: colors.wine,
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5
  },
  bottomNavItem: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minHeight: 60,
    paddingVertical: 6
  },
  bottomIconImage: {
    height: 21,
    opacity: 0.72,
    tintColor: colors.muted,
    width: 21
  },
  bottomIconImageActive: {
    opacity: 1,
    tintColor: colors.burgundy
  },
  bottomLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 16,
    marginTop: 4
  },
  bottomLabelActive: {
    color: colors.burgundy,
    fontWeight: "700"
  },
  detailsContent: {
    backgroundColor: colors.beige,
    paddingBottom: bottomNavContentPadding,
    paddingHorizontal: 20,
    paddingTop: 12
  },
  detailsHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18
  },
  backButton: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  backButtonText: {
    color: colors.burgundy,
    fontSize: 14,
    fontWeight: "600"
  },
  detailsHeaderTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700"
  },
  detailCard: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
    padding: 18
  },
  detailCardTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24,
    marginBottom: 10
  },
  destinationIntro: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21
  },
  destinationCard: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 14,
    padding: 18
  },
  destinationHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    marginBottom: 16
  },
  destinationNumber: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36
  },
  destinationNumberText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700"
  },
  destinationName: {
    color: colors.ink,
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24
  },
  destinationCoordinates: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10
  },
  destinationMapButton: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 14,
    justifyContent: "center",
    marginTop: 16,
    minHeight: 48
  },
  destinationMapButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "700"
  },
  detailRow: {
    backgroundColor: colors.soft,
    borderRadius: 12,
    marginBottom: 8,
    padding: 12
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    textTransform: "uppercase"
  },
  detailValue: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 22,
    marginTop: 5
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
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
    marginBottom: 8
  },
  documentSectionSpacing: {
    marginTop: 8
  },
  documentRow: {
    alignItems: "center",
    backgroundColor: colors.soft,
    borderRadius: 14,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    marginBottom: 9,
    minHeight: 68,
    padding: 14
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
    fontSize: 14,
    fontWeight: "700"
  },
  documentPendingAction: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600"
  },
  listCard: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
    padding: 16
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
    fontWeight: "700",
    lineHeight: 23
  },
  listSubtitle: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    marginTop: 4
  },
  listDaysPill: {
    alignItems: "center",
    backgroundColor: "rgba(77, 12, 11, 0.08)",
    borderColor: colors.line,
    borderRadius: 12,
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
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16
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
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 18,
    padding: 24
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
    fontWeight: "700"
  },
  profileName: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 26,
    marginTop: 12
  },
  profileEmail: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 17,
    marginTop: 4
  },
  profileAction: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    marginBottom: 10,
    minHeight: 52
  },
  profileActionText: {
    color: colors.burgundy,
    fontSize: 14,
    fontWeight: "600"
  },
  signOutButton: {
    alignItems: "center",
    backgroundColor: colors.burgundy,
    borderRadius: 14,
    justifyContent: "center",
    minHeight: 50
  },
  signOutButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "700"
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }]
  }
});
