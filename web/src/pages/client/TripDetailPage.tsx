import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Car,
  CheckCircle2,
  Clock3,
  DoorOpen,
  Download,
  FileText,
  Hash,
  Hotel,
  MapPin,
  MessageCircle,
  Plane,
  Shield,
  Sparkles,
} from "lucide-react";
import {
  formatDate,
  formatFileSize,
  formatPeriod,
  getDestinationImage,
  getDocumentLabel,
  getDurationDays,
  getStatusColors,
  getStatusLabel,
  getTripCountdownLabel,
  getTripProgress,
  isClientVisibleTrip,
} from "../../mock";
import { openConsultantWhatsApp } from "../../utils/browserActions";
import { usePortalData } from "../../data/PortalDataContext";

type RowItem = { label: string; value: string; icon?: React.ElementType };

const DetailSection = ({
  title,
  icon: TitleIcon,
  rows,
}: {
  title: string;
  icon: React.ElementType;
  rows: RowItem[];
}) => (
  <section className="surface p-4">
    <div className="mb-4 flex items-center gap-3">
      <span className="icon-tile">
        <TitleIcon className="h-5 w-5" />
      </span>
      <h2 className="text-lg font-black text-ink">{title}</h2>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="rounded-2xl bg-white/75 p-3">
          <div className="flex items-start gap-3">
            {row.icon ? <row.icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-gold" /> : null}
            <div className="min-w-0 flex-1">
              <p className="label-row">{row.label}</p>
              <p className="value-row break-words">{row.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  </section>
);

export default function ClientTripDetail() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const { documents: portalDocuments, downloadDocument, trips } = usePortalData();

  const trip = trips.find((candidate) => candidate.tripId === tripId && isClientVisibleTrip(candidate));
  const documents = portalDocuments.filter((doc) => doc.tripId === tripId);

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

  const days = getDurationDays(trip);
  const progress = getTripProgress(trip);
  const pending = "A confirmar";

  return (
    <div className="pb-24 lg:pb-8">
      <section className="relative min-h-[430px] overflow-hidden">
        <img
          alt={trip.destination}
          className="absolute inset-0 h-full w-full object-cover"
          src={getDestinationImage(trip.imageKey)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/92 via-ink/42 to-ink/12" />

        <div className="relative flex min-h-[430px] w-full flex-col justify-between px-4 py-5 lg:px-8 lg:py-7 xl:px-10 2xl:px-12">
          <button
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-white/14 px-3 py-2 text-xs font-extrabold text-white backdrop-blur transition hover:bg-white/20"
            onClick={() => navigate("/client/trips")}
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>

          <div className="max-w-3xl text-white">
            <span className={`status-badge ${getStatusColors(trip.status)}`}>
              {getStatusLabel(trip.status)}
            </span>
            <h1 className="mt-4 text-4xl font-black leading-tight sm:text-5xl">{trip.destination}</h1>
            <p className="mt-3 text-sm font-bold text-white/80">{trip.title}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <span className="rounded-2xl bg-white/14 px-4 py-3 backdrop-blur">
                <span className="block text-[10px] font-black uppercase tracking-wide text-white/60">
                  Período
                </span>
                <span className="mt-1 block text-sm font-black">{formatPeriod(trip)}</span>
              </span>
              <span className="rounded-2xl bg-white/14 px-4 py-3 backdrop-blur">
                <span className="block text-[10px] font-black uppercase tracking-wide text-white/60">
                  Duração
                </span>
                <span className="mt-1 block text-sm font-black">
                  {days} {days === 1 ? "dia" : "dias"}
                </span>
              </span>
              <span className="rounded-2xl bg-white/14 px-4 py-3 backdrop-blur">
                <span className="block text-[10px] font-black uppercase tracking-wide text-white/60">
                  Momento
                </span>
                <span className="mt-1 block text-sm font-black">{getTripCountdownLabel(trip)}</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid w-full gap-5 px-4 pt-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8 xl:px-10 2xl:grid-cols-[minmax(0,1fr)_400px] 2xl:px-12">
        <div className="space-y-5">
          <section className="surface p-4">
            <div className="mb-3 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-ink">Resumo da jornada</h2>
                <p className="mt-1 text-xs font-bold text-muted">
                  Acompanhe o andamento geral da sua viagem.
                </p>
              </div>
              <span className="text-2xl font-black text-burgundy">{progress}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-champagne/55">
              <div className="h-full rounded-full bg-pine" style={{ width: `${progress}%` }} />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { label: "Reserva", value: "Confirmada", icon: CheckCircle2 },
                { label: "Documentos", value: `${documents.length} anexos`, icon: FileText },
                { label: "Atendimento", value: "Consultor ativo", icon: MessageCircle },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-white/75 p-3">
                  <item.icon className="h-4 w-4 text-gold" />
                  <p className="mt-3 text-[10px] font-black uppercase tracking-wide text-muted">
                    {item.label}
                  </p>
                  <p className="mt-1 text-sm font-black text-ink">{item.value}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-white/75 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="icon-tile text-sea">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-black text-ink">Roteiro da viagem</p>
                  <p className="mt-1 text-xs font-bold leading-5 text-muted">
                    Monte os dias, ajuste horários e envie para validação do consultor.
                  </p>
                </div>
              </div>
              <button
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-pine px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-sea"
                onClick={() => navigate(`/client/trips/${trip.tripId}/itinerary`)}
              >
                Criar roteiro
                <Sparkles className="h-4 w-4 text-champagne" />
              </button>
            </div>
          </section>

          {trip.airline ? (
            <DetailSection
              icon={Plane}
              rows={[
                { label: "Companhia", value: trip.airline ?? pending, icon: Plane },
                { label: "Número do voo", value: trip.flightNumber ?? pending, icon: Hash },
                { label: "Data de embarque", value: formatDate(trip.boardingDate), icon: CalendarDays },
                { label: "Hora de embarque", value: trip.boardingTime ?? pending, icon: Clock3 },
                { label: "Assento", value: trip.seat ?? pending, icon: DoorOpen },
                { label: "Portão", value: trip.boardingGate ?? pending, icon: MapPin },
                { label: "Status do voo", value: trip.flightStatus ?? getStatusLabel(trip.status), icon: CheckCircle2 },
              ]}
              title="Aéreo"
            />
          ) : null}

          {trip.hotelName ? (
            <DetailSection
              icon={Hotel}
              rows={[
                { label: "Hotel", value: trip.hotelName ?? pending, icon: Hotel },
                { label: "Quarto", value: trip.roomNumber ?? pending, icon: DoorOpen },
                { label: "Andar", value: trip.floor ?? pending },
                { label: "Check-in", value: formatDate(trip.checkInDate), icon: CalendarDays },
                { label: "Check-out", value: formatDate(trip.checkOutDate), icon: CalendarDays },
              ]}
              title="Hospedagem"
            />
          ) : null}

          <DetailSection
            icon={Car}
            rows={[
              { label: "Chegada", value: "Motorista aguardando no desembarque", icon: Car },
              { label: "Retorno", value: "Hotel até o aeroporto confirmado", icon: Car },
              { label: "Contato", value: "Consultor Casa Forte", icon: MessageCircle },
              { label: "Seguro viagem", value: "Cobertura premium ativa", icon: Shield },
            ]}
            title="Transfer e suporte"
          />
        </div>

        <aside className="space-y-5">
          <section className="surface p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-ink">Documentos</h2>
                <p className="mt-1 text-xs font-bold text-muted">
                  {documents.length} {documents.length === 1 ? "arquivo" : "arquivos"}
                </p>
              </div>
              <span className="icon-tile">
                <FileText className="h-5 w-5" />
              </span>
            </div>

            {documents.length > 0 ? (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div key={doc.documentId} className="rounded-2xl border border-line bg-white/75 p-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-burgundy/10 text-burgundy">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black text-ink">
                          {getDocumentLabel(doc.documentType)}
                        </p>
                        <p className="mt-1 truncate text-[11px] font-semibold text-muted">
                          {doc.fileName}
                        </p>
                        <p className="mt-1 text-[10px] font-bold text-muted">
                          {formatFileSize(doc.sizeBytes)}
                        </p>
                      </div>
                    </div>
                    <button
                      className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-black transition ${
                        doc.status === "AVAILABLE"
                          ? "bg-burgundy text-white hover:bg-wine"
                          : "bg-beige text-muted"
                      }`}
                      disabled={doc.status !== "AVAILABLE"}
                      onClick={() => void downloadDocument(doc, trip)}
                    >
                      <Download className="h-4 w-4" />
                      {doc.status === "AVAILABLE" ? "Baixar" : "Pendente"}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-white/75 p-4 text-sm font-semibold text-muted">
                Nenhum documento disponível ainda.
              </p>
            )}
          </section>

          <section className="rounded-3xl bg-pine p-5 text-white shadow-card">
            <MessageCircle className="h-6 w-6 text-champagne" />
            <h2 className="mt-4 text-lg font-black">Precisa ajustar algo?</h2>
            <p className="mt-2 text-sm font-semibold leading-6 text-white/70">
              Fale com seu consultor para confirmar detalhes, documentos ou suporte em viagem.
            </p>
            <button
              className="mt-4 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-pine transition hover:bg-champagne"
              onClick={() =>
                openConsultantWhatsApp(
                  `Olá, preciso de ajuda com a viagem ${trip.destination}.`
                )
              }
            >
              Abrir atendimento
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
