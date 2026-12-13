import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { MOCK_DOCUMENTS, MOCK_TRIPS } from "../mock";
import { portalApi } from "../services/portalApi";
import type {
  AuthState,
  ExtractableTravelDocumentType,
  TravelDocument,
  Trip,
  TripTravelDetails,
} from "../types";
import { downloadTravelDocument } from "../utils/browserActions";

const STORAGE_KEY = "casa-forte-portal-data-v1";

type PortalDataState = {
  trips: Trip[];
  documents: TravelDocument[];
};

export type UpsertTripInput = Omit<Trip, "tripId"> & { tripId?: string };

export type NewTravelDocument = Omit<TravelDocument, "documentId" | "createdAt"> & {
  uploadFile?: File;
};

type PortalDataContextType = PortalDataState & {
  error?: string;
  isLoading: boolean;
  isRemote: boolean;
  isAdmin: boolean;
  refresh: () => Promise<void>;
  upsertTrip: (trip: UpsertTripInput) => Promise<Trip>;
  addDocument: (document: NewTravelDocument) => Promise<TravelDocument>;
  updateTripTravelDetails: (
    document: TravelDocument,
    documentType: ExtractableTravelDocumentType,
    fields: TripTravelDetails,
  ) => Promise<void>;
  updateDocumentStatus: (
    document: TravelDocument,
    status: "AVAILABLE" | "ARCHIVED"
  ) => Promise<TravelDocument>;
  removeDocument: (documentId: string) => Promise<void>;
  downloadDocument: (document: TravelDocument, trip?: Trip) => Promise<void>;
};

const defaultState: PortalDataState = {
  trips: MOCK_TRIPS,
  documents: MOCK_DOCUMENTS,
};

const PortalDataContext = createContext<PortalDataContextType | null>(null);

const loadInitialState = (): PortalDataState => {
  if (typeof window === "undefined") {
    return defaultState;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaultState;
    }

    const parsed = JSON.parse(raw) as Partial<PortalDataState>;

    return {
      trips: Array.isArray(parsed.trips) ? parsed.trips : defaultState.trips,
      documents: Array.isArray(parsed.documents) ? parsed.documents : defaultState.documents,
    };
  } catch {
    return defaultState;
  }
};

const openSignedUrl = (url: string) => {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
};

export const PortalDataProvider = ({
  auth,
  children,
}: {
  auth: AuthState | null;
  children: ReactNode;
}) => {
  const [state, setState] = useState<PortalDataState>(() =>
    auth?.accessToken ? { trips: [], documents: [] } : loadInitialState()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const accessToken = auth?.accessToken;
  const isRemote = Boolean(accessToken);
  const isAdmin = auth?.mode === "admin";

  const refresh = useCallback(async () => {
    if (!accessToken) {
      setState(loadInitialState());
      setError(undefined);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(undefined);

    try {
      const trips = await portalApi.listTrips(accessToken);
      const documentGroups = await Promise.all(
        trips.map((trip) => portalApi.listDocumentsForTrip(accessToken, trip.tripId))
      );

      setState({
        trips,
        documents: documentGroups.flat(),
      });
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Nao foi possivel carregar dados.");
      setState({ trips: [], documents: [] });
    } finally {
      setIsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (isRemote || typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [isRemote, state]);

  const value = useMemo<PortalDataContextType>(
    () => ({
      ...state,
      error,
      isLoading,
      isRemote,
      isAdmin,
      refresh,
      upsertTrip: async (trip) => {
        if (accessToken) {
          const savedTrip = await portalApi.upsertTrip(accessToken, trip);

          setState((current) => {
            const exists = current.trips.some(
              (candidate) => candidate.tripId === savedTrip.tripId
            );

            return {
              ...current,
              trips: exists
                ? current.trips.map((candidate) =>
                    candidate.tripId === savedTrip.tripId ? savedTrip : candidate
                  )
                : [savedTrip, ...current.trips],
            };
          });

          return savedTrip;
        }

        const savedTrip: Trip = {
          ...trip,
          tripId: trip.tripId ?? `local-${Date.now()}`,
        };

        setState((current) => {
          const exists = current.trips.some((candidate) => candidate.tripId === savedTrip.tripId);

          return {
            ...current,
            trips: exists
              ? current.trips.map((candidate) =>
                  candidate.tripId === savedTrip.tripId ? savedTrip : candidate
                )
              : [savedTrip, ...current.trips],
          };
        });

        return savedTrip;
      },
      addDocument: async (document) => {
        if (accessToken) {
          if (!document.uploadFile) {
            throw new Error("Selecione o PDF para enviar ao banco compartilhado.");
          }

          const { document: remoteDocument, upload } = await portalApi.createDocumentUploadUrl(
            accessToken,
            {
              tripId: document.tripId,
              fileName: document.fileName,
              documentType: document.documentType,
              contentType: "application/pdf",
              sizeBytes: document.uploadFile.size,
            }
          );

          await portalApi.uploadToSignedUrl(upload, document.uploadFile);

          setState((current) => ({
            ...current,
            documents: [remoteDocument, ...current.documents],
          }));

          if (document.status !== "PENDING_UPLOAD") {
            try {
              const updatedDocument = await portalApi.updateDocumentStatus(
                accessToken,
                remoteDocument.tripId,
                remoteDocument.documentId,
                document.status
              );
              setState((current) => ({
                ...current,
                documents: current.documents.map((candidate) =>
                  candidate.documentId === updatedDocument.documentId ? updatedDocument : candidate
                ),
              }));
              return updatedDocument;
            } catch {
              // Keep the attachment in the review queue when a requested status cannot be applied.
              // The caller can retain the extracted fields in memory and apply them after approval.
              return remoteDocument;
            }
          }

          return remoteDocument;
        }

        const nextDocument: TravelDocument = {
          ...document,
          documentId: `local-doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
        };

        setState((current) => ({
          ...current,
          documents: [nextDocument, ...current.documents],
        }));

        return nextDocument;
      },
      updateTripTravelDetails: async (document, documentType, fields) => {
        if (document.status !== "AVAILABLE" || document.documentType !== documentType) {
          throw new Error("O documento precisa estar liberado e corresponder ao serviço selecionado.");
        }

        if (accessToken) {
          const savedTrip = await portalApi.updateTripTravelDetails(
            accessToken,
            document,
            documentType,
            fields,
          );

          setState((current) => ({
            ...current,
            trips: current.trips.map((trip) =>
              trip.tripId === savedTrip.tripId ? savedTrip : trip
            ),
          }));
          return;
        }

        setState((current) => ({
          ...current,
          trips: current.trips.map((trip) =>
            trip.tripId === document.tripId
              ? { ...trip, ...fields, updatedAt: new Date().toISOString() }
              : trip
          ),
        }));
      },
      updateDocumentStatus: async (document, status) => {
        let updatedDocument: TravelDocument = {
          ...document,
          status,
          updatedAt: new Date().toISOString(),
        };

        if (accessToken) {
          updatedDocument = await portalApi.updateDocumentStatus(
            accessToken,
            document.tripId,
            document.documentId,
            status
          );
        }

        setState((current) => ({
          ...current,
          documents: current.documents.map((candidate) =>
            candidate.documentId === document.documentId ? updatedDocument : candidate
          ),
        }));

        return updatedDocument;
      },
      removeDocument: async (documentId) => {
        const currentDocument = state.documents.find((document) => document.documentId === documentId);

        if (accessToken && currentDocument) {
          await portalApi.deleteDocument(accessToken, currentDocument.tripId, documentId);
        }

        setState((current) => ({
          ...current,
          documents: current.documents.filter((document) => document.documentId !== documentId),
        }));
      },
      downloadDocument: async (document, trip) => {
        if (accessToken) {
          const download = await portalApi.createDocumentDownloadUrl(
            accessToken,
            document.tripId,
            document.documentId
          );
          openSignedUrl(download.url);
          return;
        }

        downloadTravelDocument(document, trip);
      },
    }),
    [accessToken, error, isAdmin, isLoading, isRemote, refresh, state]
  );

  return <PortalDataContext.Provider value={value}>{children}</PortalDataContext.Provider>;
};

export const usePortalData = () => {
  const context = useContext(PortalDataContext);

  if (!context) {
    throw new Error("usePortalData deve ser usado dentro de PortalDataProvider.");
  }

  return context;
};
