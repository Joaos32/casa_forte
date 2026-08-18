import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  Users,
  MapPin,
  FileText,
  ChevronRight,
  Calendar,
} from "lucide-react";
import {
  MOCK_CLIENTS,
  getStatusLabel,
  getStatusColors,
  formatDate,
  getDestinationGradient,
} from "../../mock";
import { usePortalData } from "../../data/PortalDataContext";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { trips } = usePortalData();

  const confirmed = trips.filter((t) => t.status === "CONFIRMED").length;
  const inProgress = trips.filter((t) => t.status === "IN_PROGRESS").length;
  const draft = trips.filter((t) => t.status === "DRAFT").length;

  const recentTrips = [...trips]
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 5);

  const kpis = [
    {
      label: "Total de viagens",
      value: trips.length,
      icon: MapPin,
      color: "bg-burgundy/10 text-burgundy",
      trend: "+2 este mês",
    },
    {
      label: "Clientes ativos",
      value: MOCK_CLIENTS.length,
      icon: Users,
      color: "bg-blue-100 text-blue-700",
      trend: "+1 este mês",
    },
    {
      label: "Confirmadas",
      value: confirmed,
      icon: TrendingUp,
      color: "bg-emerald-100 text-emerald-700",
      trend: `${inProgress} em viagem`,
    },
    {
      label: "Em rascunho",
      value: draft,
      icon: FileText,
      color: "bg-amber-100 text-amber-700",
      trend: "Aguardando cotação",
    },
  ];

  return (
    <div className="p-4 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink">Dashboard</h1>
        <p className="text-sm text-muted font-semibold mt-0.5">
          Visão geral das operações · {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {kpis.map(({ label, value, icon: Icon, color, trend }) => (
          <div key={label} className="card p-4">
            <div className={`w-9 h-9 rounded-xl ${color} flex items-center justify-center mb-3`}>
              <Icon className="w-4.5 h-4.5 w-[18px] h-[18px]" />
            </div>
            <p className="text-2xl font-extrabold text-ink">{value}</p>
            <p className="text-xs font-extrabold text-ink mt-0.5">{label}</p>
            <p className="text-[10px] text-muted font-semibold mt-1">{trend}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Recent trips table */}
        <div className="lg:col-span-2 card overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-ink">Próximas viagens</h2>
            <button
              onClick={() => navigate("/admin/trips")}
              className="flex items-center gap-1 text-[11px] font-extrabold text-burgundy"
            >
              Ver todas <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-line">
            {recentTrips.map((trip) => (
              <div key={trip.tripId} className="flex items-center gap-3 px-5 py-3.5 hover:bg-beige/50 transition-colors">
                <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${getDestinationGradient(trip.imageKey)} flex-shrink-0`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-ink truncate">{trip.destination}</p>
                  <p className="text-[11px] text-muted font-semibold">{trip.clientName}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className={`status-badge ${getStatusColors(trip.status)}`}>
                    {getStatusLabel(trip.status)}
                  </span>
                  <p className="text-[10px] text-muted font-semibold mt-1">
                    {formatDate(trip.startDate)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Clients sidebar */}
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-ink">Clientes</h2>
            <button
              onClick={() => navigate("/admin/clients")}
              className="flex items-center gap-1 text-[11px] font-extrabold text-burgundy"
            >
              Ver todos <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-line">
            {MOCK_CLIENTS.map((client) => (
              <div key={client.clientId} className="flex items-center gap-3 px-5 py-3.5">
                <div className="w-8 h-8 rounded-full bg-burgundy/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-burgundy text-sm font-extrabold">
                    {client.name.charAt(0)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-ink truncate">{client.name}</p>
                  <p className="text-[11px] text-muted font-semibold">
                    {client.tripsCount} {client.tripsCount === 1 ? "viagem" : "viagens"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar hint */}
      <div className="mt-4 rounded-xl border border-line bg-cream/60 p-4 flex items-center gap-3">
        <Calendar className="w-5 h-5 text-gold flex-shrink-0" />
        <div>
          <p className="text-sm font-extrabold text-ink">
            {inProgress > 0 ? `${inProgress} cliente${inProgress > 1 ? "s" : ""} em viagem agora` : "Nenhum cliente em viagem no momento"}
          </p>
          <p className="text-xs text-muted font-semibold mt-0.5">
            {confirmed} viagens confirmadas nos próximos meses
          </p>
        </div>
      </div>
    </div>
  );
}
