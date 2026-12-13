import { useEffect, useMemo, useState, type ElementType } from "react";
import {
  Bell,
  Building2,
  FileText,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "../../App";
import { getDocumentLabel } from "../../mock";
import type { TravelDocument } from "../../types";

const STORAGE_KEY = "casa-forte-admin-settings-v1";

type SettingsState = {
  companyName: string;
  portalName: string;
  supportName: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  defaultDocumentStatus: TravelDocument["status"];
  notifyClientOnDocument: boolean;
  notifyClientOnTripChange: boolean;
  flightAlertsEnabled: boolean;
  requireDocumentReview: boolean;
};

const defaultSettings: SettingsState = {
  companyName: "Casa Forte Turismo",
  portalName: "Portal Casa Forte",
  supportName: "George Lira",
  supportEmail: "george.lira@casaforteturismo.com.br",
  supportPhone: "(81) 99965-7567",
  whatsappNumber: "5581999657567",
  defaultDocumentStatus: "AVAILABLE",
  notifyClientOnDocument: true,
  notifyClientOnTripChange: true,
  flightAlertsEnabled: true,
  requireDocumentReview: false,
};

const documentStatuses: Array<{ value: TravelDocument["status"]; label: string }> = [
  { value: "AVAILABLE", label: "Liberado" },
  { value: "PENDING_UPLOAD", label: "Pendente" },
  { value: "ARCHIVED", label: "Arquivado" },
];

const loadSettings = (): SettingsState => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings;

    return {
      ...defaultSettings,
      ...(JSON.parse(raw) as Partial<SettingsState>),
    };
  } catch {
    return defaultSettings;
  }
};

const FieldLabel = ({ children }: { children: string }) => (
  <span className="text-[10px] font-extrabold uppercase tracking-wide text-muted">
    {children}
  </span>
);

const ToggleRow = ({
  checked,
  description,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  label: string;
  onChange: (value: boolean) => void;
}) => (
  <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-line bg-white/70 p-4 transition hover:bg-white">
    <span>
      <span className="block text-sm font-black text-ink">{label}</span>
      <span className="mt-1 block text-xs font-semibold leading-5 text-muted">{description}</span>
    </span>
    <input
      checked={checked}
      className="mt-1 h-5 w-5 accent-burgundy"
      onChange={(event) => onChange(event.target.checked)}
      type="checkbox"
    />
  </label>
);

const SettingsSection = ({
  children,
  icon: Icon,
  title,
}: {
  children: React.ReactNode;
  icon: ElementType;
  title: string;
}) => (
  <section className="card p-5">
    <div className="mb-5 flex items-center gap-3">
      <span className="icon-tile">
        <Icon className="h-5 w-5" />
      </span>
      <h2 className="text-lg font-black text-ink">{title}</h2>
    </div>
    {children}
  </section>
);

export default function AdminSettings() {
  const { auth } = useAuth();
  const [settings, setSettings] = useState<SettingsState>(loadSettings);
  const [savedMessage, setSavedMessage] = useState("");

  const roleLabel = auth?.mode === "admin" ? "Administrador" : "Vendedor";

  const dirtySummary = useMemo(
    () => [
      settings.notifyClientOnDocument
        ? "Preferência local de aviso ativa"
        : "Preferência local de aviso inativa",
      settings.flightAlertsEnabled
        ? "Preferência local de alertas ativa"
        : "Preferência local de alertas inativa",
      "Permissões de acesso aplicadas pelo perfil no servidor",
    ],
    [settings]
  );

  useEffect(() => {
    if (!savedMessage) return;

    const timeout = window.setTimeout(() => setSavedMessage(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [savedMessage]);

  const updateSettings = <Key extends keyof SettingsState>(
    key: Key,
    value: SettingsState[Key]
  ) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const saveSettings = () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    setSavedMessage("Configurações salvas.");
  };

  const resetSettings = () => {
    setSettings(defaultSettings);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultSettings));
    setSavedMessage("Configurações restauradas.");
  };

  if (auth?.mode !== "admin") {
    return (
      <div className="p-4 lg:p-8">
        <div className="card max-w-xl p-6">
          <ShieldCheck className="h-8 w-8 text-burgundy" />
          <h1 className="mt-4 text-2xl font-black text-ink">Acesso restrito</h1>
          <p className="mt-2 text-sm font-semibold leading-6 text-muted">
            Somente administradores podem consultar as configurações da operação.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
            Painel operacional
          </p>
          <h1 className="mt-1 text-3xl font-black text-ink">Configurações</h1>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-muted">
            Preferências deste navegador. As permissões de acesso são definidas pelo perfil e verificadas pelo servidor.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-cream px-4 py-3 text-sm font-extrabold text-burgundy transition hover:bg-beige"
            onClick={resetSettings}
          >
            <RotateCcw className="h-4 w-4" />
            Restaurar padrão
          </button>
          <button className="btn-primary inline-flex items-center justify-center gap-2" onClick={saveSettings}>
            <Save className="h-4 w-4" />
            Salvar configurações
          </button>
        </div>
      </div>

      {savedMessage ? (
        <div className="mb-5 rounded-2xl border border-success/20 bg-success/10 px-4 py-3 text-sm font-extrabold text-pine">
          {savedMessage}
        </div>
      ) : null}

      <section className="card mb-5 p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="icon-tile">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-black text-ink">Funções por perfil</h2>
            <p className="mt-1 text-xs font-semibold text-muted">
              O servidor valida cada acesso antes de entregar ou alterar dados.
            </p>
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <article className="rounded-2xl border border-burgundy/15 bg-burgundy/5 p-4">
            <h3 className="text-sm font-black text-burgundy">Administrador</h3>
            <p className="mt-2 text-xs font-semibold leading-5 text-muted">
              Consulta e cria contas de clientes e vendedores, gerencia todas as viagens e documentos, cadastra destinos e revisa as informações.
            </p>
          </article>
          <article className="rounded-2xl border border-line bg-cream p-4">
            <h3 className="text-sm font-black text-ink">Vendedor</h3>
            <p className="mt-2 text-xs font-semibold leading-5 text-muted">
              Gerencia viagens e documentos somente da própria carteira. Não administra contas nem configurações globais.
            </p>
          </article>
          <article className="rounded-2xl border border-pine/15 bg-pine/5 p-4">
            <h3 className="text-sm font-black text-pine">Cliente</h3>
            <p className="mt-2 text-xs font-semibold leading-5 text-muted">
              Consulta apenas as próprias viagens, destinos e documentos liberados, e acessa o atendimento.
            </p>
          </article>
        </div>
      </section>

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        {dirtySummary.map((item) => (
          <div key={item} className="surface p-4">
            <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Status</p>
            <p className="mt-2 text-sm font-black text-ink">{item}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <SettingsSection icon={Building2} title="Empresa e portal">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <FieldLabel>Nome da empresa</FieldLabel>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => updateSettings("companyName", event.target.value)}
                  value={settings.companyName}
                />
              </label>
              <label>
                <FieldLabel>Nome do portal</FieldLabel>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => updateSettings("portalName", event.target.value)}
                  value={settings.portalName}
                />
              </label>
            </div>
          </SettingsSection>

          <SettingsSection icon={UserRound} title="Atendimento">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <FieldLabel>Consultor padrão</FieldLabel>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => updateSettings("supportName", event.target.value)}
                  value={settings.supportName}
                />
              </label>
              <label>
                <FieldLabel>E-mail de suporte</FieldLabel>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => updateSettings("supportEmail", event.target.value)}
                  type="email"
                  value={settings.supportEmail}
                />
              </label>
              <label>
                <FieldLabel>Telefone</FieldLabel>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => updateSettings("supportPhone", event.target.value)}
                  value={settings.supportPhone}
                />
              </label>
              <label>
                <FieldLabel>WhatsApp</FieldLabel>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) => updateSettings("whatsappNumber", event.target.value)}
                  value={settings.whatsappNumber}
                />
              </label>
            </div>
          </SettingsSection>

          <SettingsSection icon={FileText} title="Documentos">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <FieldLabel>Status padrão</FieldLabel>
                <select
                  className="mt-1 w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) =>
                    updateSettings("defaultDocumentStatus", event.target.value as TravelDocument["status"])
                  }
                  value={settings.defaultDocumentStatus}
                >
                  {documentStatuses.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="rounded-2xl border border-line bg-cream p-4">
                <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
                  Padrão atual
                </p>
                <p className="mt-2 text-sm font-black text-ink">
                  {getDocumentLabel("FLIGHT")} entra como{" "}
                  {documentStatuses.find((status) => status.value === settings.defaultDocumentStatus)?.label}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3">
              <ToggleRow
                checked={settings.notifyClientOnDocument}
                description="Preferência salva neste navegador; o envio de notificações ainda não está integrado."
                label="Preferir aviso sobre documento"
                onChange={(value) => updateSettings("notifyClientOnDocument", value)}
              />
              <ToggleRow
                checked={settings.requireDocumentReview}
                description="Sugere deixar novos arquivos pendentes neste navegador. A exigência efetiva depende da configuração central do serviço."
                label="Sugerir revisão antes de liberar"
                onChange={(value) => updateSettings("requireDocumentReview", value)}
              />
              <p className="rounded-2xl border border-line bg-cream p-4 text-xs font-semibold leading-5 text-muted">
                Vendedores podem gerenciar documentos das viagens atribuídas. A revisão obrigatória para liberar arquivos é uma política do servidor, não alterada por estas preferências locais.
              </p>
            </div>
          </SettingsSection>
        </div>

        <aside className="space-y-5">
          <SettingsSection icon={Bell} title="Notificações">
            <div className="space-y-3">
              <ToggleRow
                checked={settings.notifyClientOnTripChange}
                description="Preferência salva neste navegador; o envio de notificações ainda não está integrado."
                label="Preferir aviso de mudanças"
                onChange={(value) => updateSettings("notifyClientOnTripChange", value)}
              />
              <ToggleRow
                checked={settings.flightAlertsEnabled}
                description="Preferência salva neste navegador; alertas automáticos de voo ainda não estão integrados."
                label="Preferir alertas de voo"
                onChange={(value) => updateSettings("flightAlertsEnabled", value)}
              />
            </div>
          </SettingsSection>

          <SettingsSection icon={ShieldCheck} title="Conta atual">
            <div className="rounded-2xl bg-white/75 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Usuário</p>
              <p className="mt-2 text-base font-black text-ink">{auth?.username}</p>
              <p className="mt-1 text-xs font-semibold text-muted">{auth?.email}</p>
              <span className="mt-4 inline-flex rounded-full bg-burgundy/10 px-3 py-1 text-xs font-black text-burgundy">
                {roleLabel}
              </span>
            </div>
          </SettingsSection>
        </aside>
      </div>
    </div>
  );
}
