import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, FilePlus2, FileText, Filter, Plus, Search, Trash2, X } from "lucide-react";
import type {
  Client,
  ExtractableTravelDocumentType,
  TouristDestination,
  TravelDocument,
  Trip,
  TripStatus,
  TripTravelDetails,
} from "../../types";
import {
  MOCK_CLIENTS,
  formatDate,
  formatFileSize,
  getDestinationGradient,
  getDocumentLabel,
  getDurationDays,
  getStatusColors,
  getStatusLabel,
} from "../../mock";
import { usePortalData } from "../../data/PortalDataContext";
import { extractTravelDocumentDetails, type ExtractionProgress } from "../../services/travelDocumentExtraction";
import { useAuth } from "../../App";

const ALL_STATUSES: TripStatus[] = [
  "CONFIRMED",
  "IN_PROGRESS",
  "DRAFT",
  "BLOCKED",
  "COMPLETED",
  "CANCELLED",
];

const DOCUMENT_TYPES = [
  "FLIGHT",
  "HOTEL",
  "TRANSFER",
  "INSURANCE",
  "ITINERARY",
  "CRUISE",
  "TICKET",
  "OTHER",
];

const DOCUMENT_UPLOAD_STATUS_OPTIONS: Array<{ value: "AVAILABLE" | "PENDING_UPLOAD"; label: string }> = [
  { value: "AVAILABLE", label: "Liberado para o cliente" },
  { value: "PENDING_UPLOAD", label: "Pendente" },
];

const DOCUMENT_STATUS_LABELS: Record<TravelDocument["status"], string> = {
  AVAILABLE: "Liberado para o cliente",
  PENDING_UPLOAD: "Pendente de revisao",
  ARCHIVED: "Arquivado",
};

type TripFormState = {
  destination: string;
  title: string;
  clientName: string;
  clientId: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  touristDestinations: TouristDestination[];
};

type DocumentFormState = {
  fileDataUrl?: string;
  uploadFile?: File;
  fileName: string;
  documentType: string;
  mimeType?: string;
  sizeKb: string;
  status: TravelDocument["status"];
};

type StoredAdminSettings = {
  defaultDocumentStatus?: TravelDocument["status"];
  requireDocumentReview?: boolean;
};

const SETTINGS_STORAGE_KEY = "casa-forte-admin-settings-v1";

const getEmptyDocumentForm = (): DocumentFormState => {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const settings = raw ? (JSON.parse(raw) as StoredAdminSettings) : null;

    return {
      fileDataUrl: undefined,
      uploadFile: undefined,
      fileName: "",
      documentType: "FLIGHT",
      mimeType: undefined,
      sizeKb: "1",
      status: settings?.requireDocumentReview
        ? "PENDING_UPLOAD"
        : settings?.defaultDocumentStatus === "ARCHIVED"
          ? "PENDING_UPLOAD"
          : settings?.defaultDocumentStatus ?? "AVAILABLE",
    };
  } catch {
    return {
      fileDataUrl: undefined,
      uploadFile: undefined,
      fileName: "",
      documentType: "FLIGHT",
      mimeType: undefined,
      sizeKb: "1",
      status: "AVAILABLE",
    };
  }
};

const getTripFormState = (trip?: Trip): TripFormState => ({
  destination: trip?.destination ?? "",
  title: trip?.title ?? "",
  clientName: trip?.clientName ?? "",
  clientId: trip?.clientId ?? "",
  startDate: trip?.startDate ?? new Date().toISOString().slice(0, 10),
  endDate: trip?.endDate ?? new Date().toISOString().slice(0, 10),
  status: trip?.status ?? "DRAFT",
  touristDestinations: trip?.touristDestinations?.map((destination) => ({ ...destination })) ?? [],
});

const createTouristDestination = (): TouristDestination => ({
  destinationId:
    globalThis.crypto?.randomUUID?.() ??
    `destination-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  name: "",
  address: "",
});

const validateTouristDestinations = (destinations: TouristDestination[]) => {
  for (const destination of destinations) {
    if (!destination.name.trim() || !destination.address.trim()) {
      return "Preencha o nome e o endereço de todos os pontos turísticos.";
    }

    const hasLatitude = destination.latitude !== undefined;
    const hasLongitude = destination.longitude !== undefined;

    if (hasLatitude !== hasLongitude) {
      return "Informe latitude e longitude juntas ou deixe ambas em branco.";
    }

    if (
      (hasLatitude && (!Number.isFinite(destination.latitude) || destination.latitude! < -90 || destination.latitude! > 90)) ||
      (hasLongitude && (!Number.isFinite(destination.longitude) || destination.longitude! < -180 || destination.longitude! > 180))
    ) {
      return "Confira as coordenadas: latitude entre -90 e 90 e longitude entre -180 e 180.";
    }
  }

  return undefined;
};

const getDocumentStatusLabel = (status: TravelDocument["status"]) =>
  DOCUMENT_STATUS_LABELS[status] ?? status;

const getClientsFromTrips = (trips: Trip[]): Client[] => {
  const clients = new Map<string, Client>();

  trips.forEach((trip) => {
    if (!trip.clientId || clients.has(trip.clientId)) return;
    clients.set(trip.clientId, {
      clientId: trip.clientId,
      name: trip.clientName?.trim() || `Cliente ${trip.clientId}`,
      email: "",
      phone: "",
      tripsCount: 0,
    });
  });

  return [...clients.values()];
};

const isExtractableDocumentType = (documentType: string): documentType is ExtractableTravelDocumentType =>
  documentType === "FLIGHT" || documentType === "HOTEL" || documentType === "TRANSFER" || documentType === "INSURANCE";

const getExtractionProgressMessage = (progress: ExtractionProgress) => {
  if (progress.stage === "reading") {
    return `Lendo página ${progress.page} de ${progress.totalPages}...`;
  }
  const percent = progress.percent === undefined ? "" : ` ${progress.percent}%`;
  return `Aplicando OCR à página ${progress.page || "atual"} de ${progress.totalPages}...${percent}`;
};

type DocumentActivity = {
  kind: "processing" | "success" | "warning" | "error";
  message: string;
};

type PendingExtraction = {
  documentType: ExtractableTravelDocumentType;
  fields: TripTravelDetails;
  usedOcr: boolean;
};

export default function AdminTrips() {
  const [searchParams] = useSearchParams();
  const { auth, listUsers } = useAuth();
  const {
    addDocument,
    documents,
    downloadDocument,
    error: dataError,
    isAdmin,
    isLoading,
    isRemote,
    removeDocument,
    trips,
    updateDocumentStatus,
    updateTripTravelDetails,
    upsertTrip,
  } = usePortalData();
  const [managedClients, setManagedClients] = useState<Client[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(false);
  const [clientLoadError, setClientLoadError] = useState("");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [filter, setFilter] = useState<TripStatus | "ALL">("ALL");
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<TripFormState>(getTripFormState());
  const [documentTrip, setDocumentTrip] = useState<Trip | null>(null);
  const [documentForm, setDocumentForm] = useState<DocumentFormState>(getEmptyDocumentForm);
  const [updatingDocumentId, setUpdatingDocumentId] = useState<string | null>(null);
  const [documentActivity, setDocumentActivity] = useState<DocumentActivity | null>(null);
  const [isSavingDocument, setIsSavingDocument] = useState(false);
  const pendingExtractions = useRef(new Map<string, PendingExtraction>());

  const refreshManagedClients = useCallback(async () => {
    if (!isRemote || auth?.mode !== "admin") return;

    setIsLoadingClients(true);
    setClientLoadError("");
    try {
      const users = await listUsers("CLIENT");
      setManagedClients(users.map((user) => ({
        clientId: user.clientId,
        name: user.username,
        email: user.email,
        phone: "",
        tripsCount: 0,
      })));
    } catch (caughtError) {
      setClientLoadError(
        caughtError instanceof Error
          ? caughtError.message
          : "Não foi possível carregar os clientes."
      );
    } finally {
      setIsLoadingClients(false);
    }
  }, [auth?.mode, isRemote, listUsers]);

  useEffect(() => {
    void refreshManagedClients();
  }, [refreshManagedClients]);

  const selectableClients = useMemo(() => {
    if (auth?.mode === "seller") {
      return isRemote ? getClientsFromTrips(trips) : [];
    }
    if (!isRemote) return MOCK_CLIENTS;
    if (isAdmin) return managedClients;
    return [];
  }, [auth?.mode, isAdmin, isRemote, managedClients, trips]);

  const filtered = trips.filter((trip) => {
    const normalizedSearch = search.toLowerCase();
    const matchesSearch =
      !normalizedSearch ||
      trip.destination.toLowerCase().includes(normalizedSearch) ||
      (trip.clientName ?? "").toLowerCase().includes(normalizedSearch);
    const matchesFilter = filter === "ALL" || trip.status === filter;
    return matchesSearch && matchesFilter;
  });

  const activeTripDocuments = documentTrip
    ? documents.filter((doc) => doc.tripId === documentTrip.tripId)
    : [];

  const openNewTripForm = () => {
    setEditingTripId(null);
    setForm(getTripFormState());
    setIsFormOpen(true);
  };

  const openEditTripForm = (trip: Trip) => {
    setEditingTripId(trip.tripId);
    setForm(getTripFormState(trip));
    setIsFormOpen(true);
  };

  const openDocumentManager = (trip: Trip) => {
    setDocumentTrip(trip);
    setDocumentForm(getEmptyDocumentForm());
    setDocumentActivity(null);
  };

  const updateTouristDestination = (
    destinationId: string,
    updates: Partial<TouristDestination>,
  ) => {
    setForm((current) => ({
      ...current,
      touristDestinations: current.touristDestinations.map((destination) =>
        destination.destinationId === destinationId ? { ...destination, ...updates } : destination,
      ),
    }));
  };

  const saveTripLocal = () => {
    const destination = form.destination.trim();
    const clientName = form.clientName.trim();
    const clientId = form.clientId.trim();

    if (!destination || !clientName || !clientId) {
      window.alert("Informe destino e selecione um cliente para salvar a viagem.");
      return;
    }

    if (editingTripId) {
      const currentTrip = trips.find((trip) => trip.tripId === editingTripId);

      if (!currentTrip) {
        window.alert("Viagem não encontrada para edição.");
        return;
      }

      upsertTrip({
        ...currentTrip,
        ...form,
        destination,
        clientName,
        title: form.title.trim() || currentTrip.title,
      });
    } else {
      upsertTrip({
        tripId: `local-${Date.now()}`,
        title: form.title.trim() || `Viagem para ${destination}`,
        destination,
        imageKey: "lisbon",
        startDate: form.startDate,
        endDate: form.endDate,
        status: form.status,
        clientId,
        clientName,
        touristDestinations: form.touristDestinations,
      });
    }

    setIsFormOpen(false);
  };

  const saveTrip = async () => {
    const touristDestinationError = validateTouristDestinations(form.touristDestinations);

    if (touristDestinationError) {
      window.alert(touristDestinationError);
      return;
    }

    if (!isRemote) {
      saveTripLocal();
      return;
    }

    const destination = form.destination.trim();
    const clientName = form.clientName.trim();
    const clientId = form.clientId.trim();

    if (!destination || !clientName || !clientId) {
      window.alert("Informe destino, cliente e ID do cliente para salvar a viagem.");
      return;
    }

    const currentTrip = editingTripId
      ? trips.find((trip) => trip.tripId === editingTripId)
      : undefined;

    if (editingTripId && !currentTrip) {
      window.alert("Viagem nao encontrada para edicao.");
      return;
    }

    try {
      await upsertTrip({
        ...(currentTrip ?? {}),
        title: form.title.trim() || currentTrip?.title || `Viagem para ${destination}`,
        destination,
        imageKey: currentTrip?.imageKey ?? "lisbon",
        startDate: form.startDate,
        endDate: form.endDate,
        status: form.status,
        clientId,
        clientName,
        touristDestinations: form.touristDestinations,
      });
      setIsFormOpen(false);
    } catch (caughtError) {
      window.alert(
        caughtError instanceof Error ? caughtError.message : "Nao foi possivel salvar a viagem."
      );
    }
  };

  const handleFileSelection = (file?: File) => {
    if (!file) return;

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      window.alert("Selecione um arquivo PDF.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : undefined;

      setDocumentForm((current) => ({
        ...current,
        fileDataUrl: result,
        uploadFile: file,
        fileName: file.name,
        mimeType: file.type || "application/pdf",
        sizeKb: Math.max(1, Math.ceil(file.size / 1024)).toString(),
      }));
    };

    reader.readAsDataURL(file);
  };

  const updateDocumentFileName = (value: string) => {
    setDocumentForm((current) => ({
      ...current,
      fileName: value.toLowerCase().endsWith(".pdf") || !value.trim() ? value : `${value}.pdf`,
    }));
  };

  const inspectDocument = async (file?: File) => {
    if (!file || !isExtractableDocumentType(documentForm.documentType)) {
      return { pending: undefined, error: undefined };
    }

    try {
      const extraction = await extractTravelDocumentDetails(
        file,
        documentForm.documentType,
        (progress) => setDocumentActivity({
          kind: "processing",
          message: getExtractionProgressMessage(progress),
        }),
        { tripStartDate: documentTrip?.startDate },
      );
      return {
        pending: Object.keys(extraction.fields).length > 0
          ? { documentType: documentForm.documentType, fields: extraction.fields, usedOcr: extraction.usedOcr }
          : undefined,
        error: undefined,
      };
    } catch (caughtError) {
      return {
        pending: undefined,
        error: caughtError instanceof Error ? caughtError.message : "A leitura automática não foi concluída.",
      };
    }
  };

  const finishDocumentUpload = async (
    savedDocument: TravelDocument,
    pending: PendingExtraction | undefined,
    extractionError: string | undefined,
    file?: File,
  ) => {
    if (savedDocument.status !== "AVAILABLE") {
      if (pending) pendingExtractions.current.set(savedDocument.documentId, pending);
      setDocumentActivity({
        kind: "warning",
        message: pending
          ? "PDF anexado e aguardando liberação. Os dados reconhecidos serão aplicados se você liberar o documento enquanto esta tela estiver aberta."
          : "PDF anexado e aguardando liberação para o cliente.",
      });
      return;
    }

    if (pending) {
      await updateTripTravelDetails(savedDocument, pending.documentType, pending.fields);
      pendingExtractions.current.delete(savedDocument.documentId);
      const fieldsCount = Object.keys(pending.fields).length;
      const ocrNote = pending.usedOcr ? " (leitura OCR)" : "";
      setDocumentActivity({
        kind: "success",
        message: `${fieldsCount} ${fieldsCount === 1 ? "informação atualizada" : "informações atualizadas"} na viagem${ocrNote}.`,
      });
      return;
    }

    if (extractionError) {
      setDocumentActivity({
        kind: "warning",
        message: `PDF anexado, mas a leitura automática não foi concluída: ${extractionError}`,
      });
      return;
    }

    if (file && isExtractableDocumentType(documentForm.documentType)) {
      setDocumentActivity({
        kind: "warning",
        message: "PDF anexado. Não encontrei informações legíveis para atualizar os dados da viagem.",
      });
      return;
    }

    setDocumentActivity({ kind: "success", message: "Documento anexado à viagem." });
  };

  const saveDocumentLocal = async () => {
    if (!documentTrip) return;

    const fileName = documentForm.fileName.trim();
    const sizeKb = Number(documentForm.sizeKb);

    if (!fileName) {
      window.alert("Selecione ou informe o nome do documento.");
      return;
    }

    if (!Number.isFinite(sizeKb) || sizeKb <= 0) {
      window.alert("Informe um tamanho válido para o documento.");
      return;
    }

    setIsSavingDocument(true);
    setDocumentActivity({ kind: "processing", message: "Lendo e anexando o documento..." });
    let attachmentSaved = false;
    try {
      const { pending, error } = await inspectDocument(documentForm.uploadFile);
      const savedDocument = await addDocument({
        tripId: documentTrip.tripId,
        fileName: fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`,
        documentType: documentForm.documentType,
        fileDataUrl: documentForm.fileDataUrl,
        mimeType: documentForm.mimeType ?? "application/pdf",
        sizeBytes: documentForm.uploadFile?.size ?? Math.round(sizeKb * 1024),
        status: documentForm.status,
      });
      attachmentSaved = true;
      setDocumentForm(getEmptyDocumentForm());
      await finishDocumentUpload(savedDocument, pending, error, documentForm.uploadFile);
    } catch (caughtError) {
      const reason = caughtError instanceof Error ? caughtError.message : "Nao foi possivel salvar o documento.";
      const message = attachmentSaved
        ? `Documento anexado, mas os dados da viagem não foram atualizados: ${reason}`
        : reason;
      setDocumentActivity({ kind: "error", message });
      window.alert(message);
    } finally {
      setIsSavingDocument(false);
    }
  };

  const saveDocument = async () => {
    if (!isRemote) {
      void saveDocumentLocal();
      return;
    }

    if (!documentTrip) return;

    const fileName = documentForm.fileName.trim();
    const sizeKb = Number(documentForm.sizeKb);

    if (!fileName || !documentForm.uploadFile) {
      window.alert("Selecione o PDF para enviar ao banco compartilhado.");
      return;
    }

    if (!Number.isFinite(sizeKb) || sizeKb <= 0) {
      window.alert("Informe um tamanho valido para o documento.");
      return;
    }

    setIsSavingDocument(true);
    setDocumentActivity({ kind: "processing", message: "Preparando a leitura do PDF..." });
    let attachmentSaved = false;
    try {
      const { pending, error } = await inspectDocument(documentForm.uploadFile);
      setDocumentActivity({ kind: "processing", message: "Enviando o PDF..." });
      const savedDocument = await addDocument({
        tripId: documentTrip.tripId,
        fileName: fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`,
        documentType: documentForm.documentType,
        fileDataUrl: documentForm.fileDataUrl,
        uploadFile: documentForm.uploadFile,
        mimeType: documentForm.mimeType ?? "application/pdf",
        sizeBytes: documentForm.uploadFile.size,
        status: documentForm.status,
      });
      attachmentSaved = true;
      setDocumentForm(getEmptyDocumentForm());
      await finishDocumentUpload(savedDocument, pending, error, documentForm.uploadFile);
    } catch (caughtError) {
      const reason = caughtError instanceof Error
        ? caughtError.message
        : "Nao foi possivel salvar o documento.";
      const message = attachmentSaved
        ? `Documento anexado, mas os dados da viagem não foram atualizados: ${reason}`
        : reason;
      setDocumentActivity({ kind: "error", message });
      window.alert(message);
    } finally {
      setIsSavingDocument(false);
    }
  };

  const deleteDocumentLocal = (doc: TravelDocument) => {
    const confirmed = window.confirm(`Excluir o documento "${doc.fileName}" desta viagem?`);

    if (!confirmed) return;

    pendingExtractions.current.delete(doc.documentId);
    removeDocument(doc.documentId);
  };

  const deleteDocument = async (doc: TravelDocument) => {
    if (!isRemote) {
      deleteDocumentLocal(doc);
      return;
    }

    const confirmed = window.confirm(`Excluir o documento "${doc.fileName}" desta viagem?`);

    if (!confirmed) return;

    try {
      await removeDocument(doc.documentId);
      pendingExtractions.current.delete(doc.documentId);
    } catch (caughtError) {
      window.alert(
        caughtError instanceof Error ? caughtError.message : "Nao foi possivel excluir o documento."
      );
    }
  };

  const changeDocumentStatus = async (
    doc: TravelDocument,
    status: "AVAILABLE" | "ARCHIVED"
  ) => {
    setUpdatingDocumentId(doc.documentId);
    try {
      const updatedDocument = await updateDocumentStatus(doc, status);
      const pending = status === "AVAILABLE"
        ? pendingExtractions.current.get(doc.documentId)
        : undefined;
      if (pending) {
        await updateTripTravelDetails(updatedDocument, pending.documentType, pending.fields);
        pendingExtractions.current.delete(doc.documentId);
        setDocumentActivity({
          kind: "success",
          message: "O documento foi liberado e os dados reconhecidos foram aplicados à viagem.",
        });
      }
    } catch (caughtError) {
      window.alert(
        caughtError instanceof Error
          ? caughtError.message
          : "Nao foi possivel atualizar o status do documento."
      );
    } finally {
      setUpdatingDocumentId(null);
    }
  };

  return (
    <div className="p-4 lg:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Viagens</h1>
          <p className="mt-0.5 text-sm font-semibold text-muted">
            {filtered.length} de {trips.length} viagens
          </p>
        </div>
        <button className="btn-primary flex items-center gap-2 whitespace-nowrap" onClick={openNewTripForm}>
          <Plus className="h-4 w-4" />
          Nova viagem
        </button>
      </div>

      {isRemote && (isLoading || dataError) ? (
        <div className="mb-5 rounded-xl border border-line bg-white px-4 py-3 text-sm font-bold text-muted">
          {isLoading ? "Carregando dados compartilhados..." : dataError}
        </div>
      ) : null}

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="w-full rounded-xl border border-line bg-cream py-2.5 pl-9 pr-4 text-sm font-semibold text-ink placeholder:text-muted transition-colors focus:border-burgundy/40 focus:outline-none"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar destino ou cliente..."
            type="text"
            value={search}
          />
        </div>
        <div className="relative">
          <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <select
            className="cursor-pointer appearance-none rounded-xl border border-line bg-cream py-2.5 pl-9 pr-8 text-sm font-semibold text-ink transition-colors focus:border-burgundy/40 focus:outline-none"
            onChange={(event) => setFilter(event.target.value as TripStatus | "ALL")}
            value={filter}
          >
            <option value="ALL">Todos os status</option>
            {ALL_STATUSES.map((status) => (
              <option key={status} value={status}>
                {getStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="hidden overflow-hidden lg:block card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="px-5 py-3 text-left font-extrabold label-row">Destino</th>
              <th className="px-5 py-3 text-left font-extrabold label-row">Cliente</th>
              <th className="px-5 py-3 text-left font-extrabold label-row">Período</th>
              <th className="px-5 py-3 text-left font-extrabold label-row">Duração</th>
              <th className="px-5 py-3 text-left font-extrabold label-row">Status</th>
              <th className="px-5 py-3 text-left font-extrabold label-row">Documentos</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((trip) => {
              const tripDocuments = documents.filter((doc) => doc.tripId === trip.tripId);

              return (
                <tr key={trip.tripId} className="transition-colors hover:bg-beige/40">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className={`h-8 w-8 flex-shrink-0 rounded-lg bg-gradient-to-br ${getDestinationGradient(trip.imageKey)}`} />
                      <div>
                        <p className="font-bold text-ink">{trip.destination}</p>
                        <p className="text-[11px] text-muted">{trip.title}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-ink">{trip.clientName ?? "-"}</p>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-muted">
                    {formatDate(trip.startDate)} até {formatDate(trip.endDate)}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="font-extrabold text-burgundy">{getDurationDays(trip)} dias</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`status-badge ${getStatusColors(trip.status)}`}>
                      {getStatusLabel(trip.status)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-[11px] font-extrabold text-burgundy transition hover:bg-cream"
                      onClick={() => openDocumentManager(trip)}
                    >
                      <FileText className="h-4 w-4" />
                      {tripDocuments.length} {tripDocuments.length === 1 ? "documento" : "documentos"}
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      className="text-[11px] font-extrabold text-burgundy hover:text-wine"
                      onClick={() => openEditTripForm(trip)}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm font-semibold text-muted">
            Nenhuma viagem encontrada.
          </div>
        ) : null}
      </div>

      <div className="space-y-3 lg:hidden">
        {filtered.map((trip) => {
          const tripDocuments = documents.filter((doc) => doc.tripId === trip.tripId);

          return (
            <div key={trip.tripId} className="card p-4">
              <div className="flex items-start gap-3">
                <div className={`h-10 w-10 flex-shrink-0 rounded-xl bg-gradient-to-br ${getDestinationGradient(trip.imageKey)}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-ink">{trip.destination}</p>
                  <p className="text-[11px] font-semibold text-muted">{trip.clientName}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className={`status-badge ${getStatusColors(trip.status)}`}>
                      {getStatusLabel(trip.status)}
                    </span>
                    <p className="text-[11px] font-semibold text-muted">{getDurationDays(trip)} dias</p>
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-muted">
                    {formatDate(trip.startDate)} até {formatDate(trip.endDate)}
                  </p>
                  <p className="mt-2 text-[11px] font-bold text-muted">
                    {tripDocuments.length} {tripDocuments.length === 1 ? "documento" : "documentos"}
                  </p>
                  <div className="mt-3 flex gap-3">
                    <button
                      className="text-[11px] font-extrabold text-burgundy"
                      onClick={() => openEditTripForm(trip)}
                    >
                      Editar
                    </button>
                    <button
                      className="text-[11px] font-extrabold text-burgundy"
                      onClick={() => openDocumentManager(trip)}
                    >
                      Documentos
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 ? (
          <div className="card py-10 text-center text-sm font-semibold text-muted">
            Nenhuma viagem encontrada.
          </div>
        ) : null}
      </div>

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm">
          <div className="max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-2xl bg-porcelain p-5 shadow-hero">
            <div className="mb-4">
              <h2 className="text-lg font-extrabold text-ink">
                {editingTripId ? "Editar viagem" : "Nova viagem"}
              </h2>
              <p className="mt-1 text-xs font-semibold text-muted">
                Gerencie os pontos turísticos que o cliente verá no Roteiro do app.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="label-row">Destino</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, destination: event.target.value }))}
                  value={form.destination}
                />
              </label>
              <label className="sm:col-span-2">
                <span className="label-row">Título</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  value={form.title}
                />
              </label>
              <label className="sm:col-span-2">
                <span className="label-row">Cliente</span>
                <select
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  disabled={isLoadingClients || selectableClients.length === 0}
                  onChange={(event) => {
                    const client = selectableClients.find((candidate) => candidate.clientId === event.target.value);
                    setForm((current) => ({
                      ...current,
                      clientId: client?.clientId ?? "",
                      clientName: client?.name ?? "",
                    }));
                  }}
                  required
                  value={form.clientId}
                >
                  <option value="" disabled>
                    {isLoadingClients ? "Carregando clientes..." : "Selecione um cliente"}
                  </option>
                  {form.clientId && !selectableClients.some((client) => client.clientId === form.clientId) ? (
                    <option value={form.clientId}>{form.clientName || form.clientId} — vínculo atual</option>
                  ) : null}
                  {selectableClients.map((client) => (
                    <option key={client.clientId} value={client.clientId}>
                      {client.name}{client.email ? ` (${client.email})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className="label-row">Identificador do cliente</span>
                <p className="mt-1 break-all rounded-xl border border-line bg-beige/50 px-3 py-2 text-xs font-semibold text-muted">
                  {form.clientId || "Será preenchido ao selecionar o cliente"}
                </p>
                {clientLoadError ? (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-burgundy" role="alert">
                    <span>{clientLoadError}</span>
                    <button className="underline" onClick={() => void refreshManagedClients()}>
                      Tentar novamente
                    </button>
                  </div>
                ) : auth?.mode === "seller" && selectableClients.length === 0 ? (
                  <p className="mt-1 text-[11px] font-semibold text-muted">
                    Sua carteira ainda não tem viagens vinculadas a clientes. Peça a um administrador para vincular a primeira viagem.
                  </p>
                ) : auth?.mode === "admin" && isRemote && !isLoadingClients && selectableClients.length === 0 ? (
                  <p className="mt-1 text-[11px] font-semibold text-muted">
                    Cadastre um cliente antes de criar uma viagem.
                  </p>
                ) : null}
              </label>
              <label>
                <span className="label-row">Início</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))}
                  type="date"
                  value={form.startDate}
                />
              </label>
              <label>
                <span className="label-row">Fim</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))}
                  type="date"
                  value={form.endDate}
                />
              </label>
              <label className="sm:col-span-2">
                <span className="label-row">Status</span>
                <select
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, status: event.target.value as TripStatus }))
                  }
                  value={form.status}
                >
                  {ALL_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {getStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>
              <section className="sm:col-span-2 rounded-2xl border border-line bg-white/70 p-4">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-ink">Destinos turísticos</h3>
                    <p className="mt-1 text-xs font-semibold text-muted">
                      Adicione nome e endereço. Coordenadas são opcionais e abrem o ponto exato no mapa.
                    </p>
                  </div>
                  {isAdmin ? (
                    <button
                      className="btn-secondary flex items-center gap-2"
                      disabled={form.touristDestinations.length >= 50}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          touristDestinations: [
                            ...current.touristDestinations,
                            createTouristDestination(),
                          ],
                        }))
                      }
                      type="button"
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar ponto
                    </button>
                  ) : null}
                </div>

                {form.touristDestinations.length > 0 ? (
                  <div className="space-y-3">
                    {form.touristDestinations.map((destination, index) => (
                      <div
                        className="rounded-xl border border-line bg-porcelain p-3"
                        key={destination.destinationId}
                      >
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <p className="text-xs font-extrabold text-burgundy">
                            Ponto turístico {index + 1}
                          </p>
                          {isAdmin ? (
                            <button
                              aria-label={`Remover ponto turístico ${destination.name || index + 1}`}
                              className="rounded-lg p-2 text-muted transition hover:bg-red-50 hover:text-red-700"
                              onClick={() =>
                                setForm((current) => ({
                                  ...current,
                                  touristDestinations: current.touristDestinations.filter(
                                    (candidate) => candidate.destinationId !== destination.destinationId,
                                  ),
                                }))
                              }
                              type="button"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ) : null}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label>
                            <span className="label-row">Nome do local</span>
                            <input
                              className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                              onChange={(event) =>
                                updateTouristDestination(destination.destinationId, {
                                  name: event.currentTarget.value,
                                })
                              }
                              readOnly={!isAdmin}
                              value={destination.name}
                            />
                          </label>
                          <label className="sm:col-span-2">
                            <span className="label-row">Endereço completo</span>
                            <input
                              className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                              onChange={(event) =>
                                updateTouristDestination(destination.destinationId, {
                                  address: event.currentTarget.value,
                                })
                              }
                              readOnly={!isAdmin}
                              value={destination.address}
                            />
                          </label>
                          <label>
                            <span className="label-row">Latitude (opcional)</span>
                            <input
                              className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                              max="90"
                              min="-90"
                              onChange={(event) =>
                                updateTouristDestination(destination.destinationId, {
                                  latitude:
                                    event.currentTarget.value === ""
                                      ? undefined
                                      : event.currentTarget.valueAsNumber,
                                })
                              }
                              readOnly={!isAdmin}
                              step="any"
                              type="number"
                              value={destination.latitude ?? ""}
                            />
                          </label>
                          <label>
                            <span className="label-row">Longitude (opcional)</span>
                            <input
                              className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                              max="180"
                              min="-180"
                              onChange={(event) =>
                                updateTouristDestination(destination.destinationId, {
                                  longitude:
                                    event.currentTarget.value === ""
                                      ? undefined
                                      : event.currentTarget.valueAsNumber,
                                })
                              }
                              readOnly={!isAdmin}
                              step="any"
                              type="number"
                              value={destination.longitude ?? ""}
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-porcelain px-3 py-4 text-center text-sm font-semibold text-muted">
                    Nenhum ponto turístico cadastrado para esta viagem.
                  </p>
                )}
              </section>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setIsFormOpen(false)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={saveTrip}>
                Salvar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {documentTrip ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm">
          <div className="max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl bg-porcelain p-5 shadow-hero">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="label-row">Documentos da viagem</p>
                <h2 className="mt-1 text-xl font-extrabold text-ink">{documentTrip.destination}</h2>
                <p className="mt-1 text-xs font-semibold text-muted">{documentTrip.clientName}</p>
              </div>
              <button
                className="rounded-xl bg-cream p-2 text-muted transition hover:bg-beige hover:text-ink"
                disabled={isSavingDocument}
                onClick={() => setDocumentTrip(null)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <section className="mb-5 rounded-2xl border border-line bg-white/75">
              <div className="border-b border-line px-4 py-3">
                <p className="text-sm font-extrabold text-ink">
                  {activeTripDocuments.length}{" "}
                  {activeTripDocuments.length === 1 ? "documento vinculado" : "documentos vinculados"}
                </p>
              </div>
              <div className="divide-y divide-line">
                {activeTripDocuments.length > 0 ? (
                  activeTripDocuments.map((doc) => (
                    <div key={doc.documentId} className="flex items-center gap-3 px-4 py-3">
                      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-burgundy/10 text-burgundy">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black text-ink">
                          {getDocumentLabel(doc.documentType)}
                        </p>
                        <p className="mt-1 truncate text-xs font-semibold text-muted">
                          {doc.fileName} - {formatFileSize(doc.sizeBytes)}
                        </p>
                      </div>
                      <span className="rounded-full bg-beige px-3 py-1 text-[10px] font-black text-muted">
                        {getDocumentStatusLabel(doc.status)}
                      </span>
                      <div className="flex flex-shrink-0 items-center gap-2">
                        {doc.status === "PENDING_UPLOAD" ? (
                          <button
                            className="inline-flex h-9 items-center justify-center rounded-xl bg-pine px-3 text-[11px] font-extrabold text-white transition hover:bg-sea disabled:cursor-wait disabled:opacity-60"
                            disabled={updatingDocumentId === doc.documentId}
                            onClick={() => void changeDocumentStatus(doc, "AVAILABLE")}
                            type="button"
                          >
                            {updatingDocumentId === doc.documentId ? "Atualizando..." : "Liberar"}
                          </button>
                        ) : doc.status === "AVAILABLE" ? (
                          <button
                            className="inline-flex h-9 items-center justify-center rounded-xl border border-line bg-white px-3 text-[11px] font-extrabold text-muted transition hover:bg-cream disabled:cursor-wait disabled:opacity-60"
                            disabled={updatingDocumentId === doc.documentId}
                            onClick={() => void changeDocumentStatus(doc, "ARCHIVED")}
                            type="button"
                          >
                            Arquivar
                          </button>
                        ) : (
                          <button
                            className="inline-flex h-9 items-center justify-center rounded-xl border border-line bg-white px-3 text-[11px] font-extrabold text-muted transition hover:bg-cream disabled:cursor-wait disabled:opacity-60"
                            disabled={updatingDocumentId === doc.documentId}
                            onClick={() => void changeDocumentStatus(doc, "AVAILABLE")}
                            type="button"
                          >
                            Restaurar
                          </button>
                        )}
                        <button
                          className={`inline-flex h-9 items-center justify-center gap-2 rounded-xl px-3 text-[11px] font-extrabold transition ${
                            doc.status === "AVAILABLE"
                              ? "bg-burgundy text-white hover:bg-wine"
                              : "bg-beige text-muted"
                          }`}
                          disabled={doc.status !== "AVAILABLE"}
                          onClick={() => void downloadDocument(doc, documentTrip)}
                        >
                          <Download className="h-4 w-4" />
                          Baixar
                        </button>
                        <button
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-burgundy/15 bg-white px-3 text-[11px] font-extrabold text-burgundy transition hover:bg-burgundy/5"
                          onClick={() => deleteDocument(doc)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Excluir
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="px-4 py-6 text-center text-sm font-semibold text-muted">
                    Nenhum documento vinculado a esta viagem.
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-line bg-white p-4">
              <div className="mb-4 flex items-center gap-3">
                <span className="icon-tile">
                  <FilePlus2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-ink">Incluir documento</h3>
                  <p className="mt-0.5 text-xs font-semibold text-muted">
                    O arquivo fica pendente até ser liberado. A configuração central do serviço pode exigir revisão mesmo que outro status seja escolhido.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <p className="sm:col-span-2 rounded-xl bg-sea/5 px-3 py-2 text-xs font-semibold text-muted">
                  Passagens, hotéis e transfers são lidos automaticamente. PDFs escaneados passam por OCR no próprio navegador.
                </p>
                <label className="sm:col-span-2">
                  <span className="label-row">Arquivo</span>
                  <input
                    accept="application/pdf,.pdf"
                    className="mt-1 block w-full cursor-pointer rounded-xl border border-line bg-cream text-xs font-semibold text-muted file:mr-3 file:border-0 file:bg-burgundy file:px-3 file:py-2.5 file:text-xs file:font-extrabold file:text-white"
                    disabled={isSavingDocument}
                    onChange={(event) => handleFileSelection(event.target.files?.[0])}
                    type="file"
                  />
                </label>
                <label>
                  <span className="label-row">Tipo</span>
                  <select
                    className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                    disabled={isSavingDocument}
                    onChange={(event) =>
                      setDocumentForm((current) => ({ ...current, documentType: event.target.value }))
                    }
                    value={documentForm.documentType}
                  >
                    {DOCUMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {getDocumentLabel(type)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label-row">Status</span>
                  <select
                    className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                    disabled={isSavingDocument}
                    onChange={(event) =>
                      setDocumentForm((current) => ({
                        ...current,
                        status: event.target.value as TravelDocument["status"],
                      }))
                    }
                    value={documentForm.status}
                  >
                      {DOCUMENT_UPLOAD_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label-row">Nome do arquivo</span>
                  <input
                    className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                    disabled={isSavingDocument}
                    onChange={(event) => updateDocumentFileName(event.target.value)}
                    placeholder="exemplo.pdf"
                    value={documentForm.fileName}
                  />
                </label>
                <label>
                  <span className="label-row">Tamanho em KB</span>
                  <input
                    className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                    disabled={isSavingDocument}
                    min={1}
                    onChange={(event) =>
                      setDocumentForm((current) => ({ ...current, sizeKb: event.target.value }))
                    }
                    type="number"
                    value={documentForm.sizeKb}
                  />
                </label>
              </div>

              {documentActivity ? (
                <p
                  aria-live="polite"
                  className={`mt-4 rounded-xl px-3 py-2 text-sm font-semibold ${
                    documentActivity.kind === "success"
                      ? "bg-pine/10 text-pine"
                      : documentActivity.kind === "error"
                        ? "bg-burgundy/10 text-burgundy"
                        : documentActivity.kind === "processing"
                          ? "bg-sea/10 text-sea"
                          : "bg-beige text-muted"
                  }`}
                  role={documentActivity.kind === "error" ? "alert" : "status"}
                >
                  {documentActivity.message}
                </p>
              ) : null}

              <div className="mt-5 flex justify-end gap-2">
                <button className="btn-secondary" disabled={isSavingDocument} onClick={() => setDocumentForm(getEmptyDocumentForm())}>
                  Limpar
                </button>
                <button className="btn-primary" disabled={isSavingDocument} onClick={saveDocument}>
                  {isSavingDocument ? "Processando..." : "Salvar documento"}
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
