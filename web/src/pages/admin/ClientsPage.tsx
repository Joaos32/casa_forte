import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, MapPin, Phone, Plus, Search } from "lucide-react";
import type { Client } from "../../types";
import {
  MOCK_CLIENTS,
  formatDate,
  getStatusColors,
  getStatusLabel,
} from "../../mock";
import { openClientContact } from "../../utils/browserActions";
import { usePortalData } from "../../data/PortalDataContext";
import { useAuth } from "../../App";

type ClientFormState = {
  name: string;
  email: string;
  password: string;
  phone: string;
};

const emptyClientForm: ClientFormState = {
  name: "",
  email: "",
  password: "",
  phone: "",
};

export default function AdminClients() {
  const navigate = useNavigate();
  const { createClient } = useAuth();
  const { trips: portalTrips } = usePortalData();
  const [clients, setClients] = useState<Client[]>(MOCK_CLIENTS);
  const [search, setSearch] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<ClientFormState>(emptyClientForm);
  const [feedback, setFeedback] = useState<{ message: string; success: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const filtered = clients.filter(
    (client) =>
      !search ||
      client.name.toLowerCase().includes(search.toLowerCase()) ||
      client.email.toLowerCase().includes(search.toLowerCase())
  );

  const saveClient = async () => {
    const name = form.name.trim();
    const email = form.email.trim();
    const password = form.password;
    const phone = form.phone.trim();

    if (!name || !email || !password) {
      window.alert("Informe nome, e-mail e senha para cadastrar o cliente.");
      return;
    }

    setIsSaving(true);
    const result = await createClient({ name, email, password, phone });
    setIsSaving(false);
    setFeedback(result);

    if (!result.success || !result.client) {
      return;
    }

    setClients((currentClients) => [result.client as Client, ...currentClients]);
    setForm(emptyClientForm);
    setIsFormOpen(false);
  };

  return (
    <div className="p-4 lg:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Clientes</h1>
          <p className="mt-0.5 text-sm font-semibold text-muted">
            {filtered.length} de {clients.length} clientes
          </p>
        </div>
        <button
          className="btn-primary flex items-center gap-2 whitespace-nowrap"
          onClick={() => setIsFormOpen(true)}
        >
          <Plus className="h-4 w-4" />
          Novo cliente
        </button>
      </div>

      <div className="relative mb-5 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          className="w-full rounded-xl border border-line bg-cream py-2.5 pl-9 pr-4 text-sm font-semibold text-ink placeholder:text-muted transition-colors focus:border-burgundy/40 focus:outline-none"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por nome ou e-mail..."
          type="text"
          value={search}
        />
      </div>

      {feedback ? (
        <div
          className={`mb-5 rounded-2xl border px-4 py-3 text-sm font-extrabold ${
            feedback.success
              ? "border-success/20 bg-success/10 text-pine"
              : "border-burgundy/20 bg-burgundy/5 text-burgundy"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((client) => {
          const trips = portalTrips.filter((trip) => trip.clientId === client.clientId);
          const activeTrip = trips.find(
            (trip) => trip.status === "CONFIRMED" || trip.status === "IN_PROGRESS"
          );

          return (
            <div key={client.clientId} className="card p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-burgundy">
                  <span className="text-lg font-extrabold text-white">
                    {client.name.charAt(0)}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-ink">{client.name}</p>
                  <p className="text-[11px] font-semibold text-muted">
                    {trips.length || client.tripsCount}{" "}
                    {(trips.length || client.tripsCount) === 1 ? "viagem" : "viagens"}
                  </p>
                </div>
              </div>

              <div className="mb-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 flex-shrink-0 text-muted" />
                  <p className="truncate text-xs font-semibold text-muted">{client.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 flex-shrink-0 text-muted" />
                  <p className="text-xs font-semibold text-muted">{client.phone}</p>
                </div>
                <p className="truncate text-[10px] font-bold uppercase tracking-wide text-muted">
                  ID: {client.clientId}
                </p>
                {client.lastTripDate ? (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-muted" />
                    <p className="text-xs font-semibold text-muted">
                      Próxima viagem: {formatDate(client.lastTripDate)}
                    </p>
                  </div>
                ) : null}
              </div>

              {activeTrip ? (
                <div className="mb-3 rounded-xl bg-beige/70 p-3">
                  <p className="mb-1 text-[10px] font-extrabold uppercase tracking-widest text-muted">
                    Viagem ativa
                  </p>
                  <p className="text-xs font-extrabold text-ink">{activeTrip.destination}</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <p className="text-[10px] font-semibold text-muted">
                      {formatDate(activeTrip.startDate)}
                    </p>
                    <span className={`status-badge text-[9px] ${getStatusColors(activeTrip.status)}`}>
                      {getStatusLabel(activeTrip.status)}
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="flex gap-2">
                <button
                  className="flex-1 btn-secondary py-2 text-[11px]"
                  onClick={() => navigate(`/admin/trips?search=${encodeURIComponent(client.name)}`)}
                >
                  Ver viagens
                </button>
                <button
                  className="flex-1 btn-primary py-2 text-[11px]"
                  onClick={() => openClientContact(client)}
                >
                  Contato
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="card py-12 text-center text-sm font-semibold text-muted">
          Nenhum cliente encontrado.
        </div>
      ) : null}

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-porcelain p-5 shadow-hero">
            <h2 className="text-lg font-extrabold text-ink">Novo cliente</h2>
            <p className="mt-1 text-xs font-semibold text-muted">
              Cadastro local para demonstração do fluxo.
            </p>

            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="label-row">Nome</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  value={form.name}
                />
              </label>
              <label className="block">
                <span className="label-row">E-mail</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  type="email"
                  value={form.email}
                />
              </label>
              <label className="block">
                <span className="label-row">Telefone</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                  value={form.phone}
                />
              </label>
              <label className="block">
                <span className="label-row">Senha de acesso</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, password: event.target.value }))
                  }
                  type="password"
                  value={form.password}
                />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setIsFormOpen(false)}>
                Cancelar
              </button>
              <button
                className="btn-primary disabled:cursor-wait disabled:opacity-70"
                disabled={isSaving}
                onClick={saveClient}
              >
                {isSaving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
