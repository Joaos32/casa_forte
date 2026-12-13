import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, MapPin, Plus, Search } from "lucide-react";
import type { Client } from "../../types";
import {
  formatDate,
  getStatusColors,
  getStatusLabel,
} from "../../mock";
import { openClientContact } from "../../utils/browserActions";
import { usePortalData } from "../../data/PortalDataContext";
import { useAuth } from "../../App";
import { clientActivationContract } from "../../services/generated/clientActivation";

type ClientFormState = {
  name: string;
  email: string;
};

const emptyClientForm: ClientFormState = {
  name: "",
  email: "",
};

export default function AdminClients() {
  const navigate = useNavigate();
  const { createClient, listUsers, resendClientActivation } = useAuth();
  const { trips: portalTrips } = usePortalData();
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<ClientFormState>(emptyClientForm);
  const [feedback, setFeedback] = useState<{ message: string; success: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [sendingClientId, setSendingClientId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!isFormOpen) return;
    const previousFocus = document.activeElement;
    formRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => { if (previousFocus instanceof HTMLElement) previousFocus.focus(); };
  }, [isFormOpen]);

  const refreshClients = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");

    try {
      const users = await listUsers("CLIENT");
      setClients(users.map((user) => ({
        clientId: user.clientId,
        name: user.username,
        email: user.email,
        phone: "",
        tripsCount: 0,
        active: user.active,
        passwordSetupRequired: user.passwordSetupRequired ?? false,
      })));
    } catch (caughtError) {
      setLoadError(
        caughtError instanceof Error
          ? caughtError.message
          : "Não foi possível carregar os clientes."
      );
    } finally {
      setIsLoading(false);
    }
  }, [listUsers]);

  useEffect(() => {
    void refreshClients();
  }, [refreshClients]);

  const filtered = clients.filter(
    (client) =>
      !search ||
      client.name.toLowerCase().includes(search.toLowerCase()) ||
      client.email.toLowerCase().includes(search.toLowerCase())
  );

  const saveClient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    const name = form.name.trim();
    const email = form.email.trim();
    if (!name || !email) {
      setFormError("Informe nome e e-mail para cadastrar o cliente.");
      return;
    }

    setIsSaving(true);
    setFormError("");
    try {
      const result = await createClient({ name, email });

      if (!result.success || !result.client) {
        setFormError(result.message);
        return;
      }

      setFeedback(result);
      setClients((currentClients) => [
        result.client!,
        ...currentClients.filter((client) => client.clientId !== result.client!.clientId),
      ]);
      setForm(emptyClientForm);
      setIsFormOpen(false);
    } catch {
      setFormError("Não foi possível cadastrar o cliente. Tente novamente.");
    } finally {
      setIsSaving(false);
    }
  };

  const resendInvitation = async (client: Client) => {
    if (sendingClientId) return;
    setSendingClientId(client.clientId);
    setFeedback(null);
    try {
      await resendClientActivation(client.clientId);
      setFeedback({ success: true, message: `Convite reenviado para ${client.email}. O cliente poderá definir a própria senha.` });
    } catch (caughtError) {
      setFeedback({ success: false, message: caughtError instanceof Error ? caughtError.message : "Não foi possível reenviar o convite." });
    } finally {
      setSendingClientId(null);
    }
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
          onClick={() => { setFormError(""); setIsFormOpen(true); }}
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
          role={feedback.success ? "status" : "alert"}
          className={`mb-5 rounded-2xl border px-4 py-3 text-sm font-extrabold ${
            feedback.success
              ? "border-success/20 bg-success/10 text-pine"
              : "border-burgundy/20 bg-burgundy/5 text-burgundy"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {loadError ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-burgundy/20 bg-burgundy/5 px-4 py-3 text-sm font-bold text-burgundy" role="alert">
          <span>{loadError}</span>
          <button className="btn-secondary py-2 text-xs" onClick={() => void refreshClients()}>
            Tentar novamente
          </button>
        </div>
      ) : null}

      {!isLoading && !loadError && clients.length > 0 ? (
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
                <p className="truncate text-[10px] font-bold uppercase tracking-wide text-muted">
                  ID: {client.clientId}
                </p>
                {client.passwordSetupRequired ? (
                  <p className="text-xs font-bold text-burgundy">Aguardando definição de senha</p>
                ) : null}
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
              {client.passwordSetupRequired && client.active !== false ? (
                <button
                  className="btn-secondary mt-3 w-full py-2 text-xs disabled:cursor-wait disabled:opacity-70"
                  disabled={sendingClientId !== null}
                  onClick={() => void resendInvitation(client)}
                >
                  {sendingClientId === client.clientId ? "Enviando convite..." : "Reenviar e-mail de ativação"}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      ) : null}

      {isLoading ? (
        <div className="card py-12 text-center text-sm font-semibold text-muted" role="status">
          Carregando clientes...
        </div>
      ) : null}

      {!isLoading && !loadError && clients.length === 0 ? (
        <div className="card py-12 text-center text-sm font-semibold text-muted">
          Nenhum cliente cadastrado. Cadastre o primeiro cliente para vinculá-lo a uma viagem.
        </div>
      ) : null}

      {!isLoading && !loadError && clients.length > 0 && filtered.length === 0 ? (
        <div className="card py-12 text-center text-sm font-semibold text-muted">
          Nenhum cliente encontrado.
        </div>
      ) : null}

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm">
          <form
            aria-describedby="new-client-description"
            aria-labelledby="new-client-title"
            aria-modal="true"
            className="max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-porcelain p-5 shadow-hero"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !isSaving) setIsFormOpen(false);
              if (event.key !== "Tab") return;
              const controls = formRef.current?.querySelectorAll<HTMLElement>("input:not(:disabled), button:not(:disabled)");
              if (!controls?.length) return;
              const first = controls[0];
              const last = controls[controls.length - 1];
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }}
            onSubmit={(event) => void saveClient(event)}
            ref={formRef}
            role="dialog"
          >
            <h2 className="text-lg font-extrabold text-ink" id="new-client-title">Novo cliente</h2>
            <p className="mt-1 text-xs font-semibold text-muted">
              O cliente verá apenas as próprias viagens e documentos no portal.
            </p>
            <p className="mt-2 text-xs font-semibold leading-5 text-muted" id="new-client-description">
              Ele receberá um e-mail para definir a própria senha e acessar o app ou o portal.
            </p>

            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="label-row">Nome</span>
                <input
                  autoComplete="name"
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  required
                  maxLength={clientActivationContract.InviteClientInput.properties.name.maxLength}
                  value={form.name}
                />
              </label>
              <label className="block">
                <span className="label-row">E-mail</span>
                <input
                  autoComplete="email"
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  type="email"
                  required
                  maxLength={clientActivationContract.InviteClientInput.properties.email.maxLength}
                  value={form.email}
                />
              </label>
            </div>

            {formError ? (
              <p className="mt-4 rounded-xl border border-burgundy/20 bg-burgundy/5 px-3 py-2 text-xs font-bold leading-5 text-burgundy" role="alert">{formError}</p>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary disabled:opacity-70" disabled={isSaving} onClick={() => setIsFormOpen(false)} type="button">
                Cancelar
              </button>
              <button
                className="btn-primary disabled:cursor-wait disabled:opacity-70"
                disabled={isSaving}
                type="submit"
              >
                {isSaving ? "Enviando convite..." : "Cadastrar e enviar convite"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
