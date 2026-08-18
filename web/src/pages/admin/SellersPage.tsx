import { useState } from "react";
import { CalendarDays, Mail, Plus, ShieldCheck, UserRound, X } from "lucide-react";
import { useAuth } from "../../App";
import { formatDate } from "../../mock";

type SellerFormState = {
  username: string;
  email: string;
  password: string;
};

const emptySellerForm: SellerFormState = {
  username: "",
  email: "",
  password: "",
};

export default function AdminSellers() {
  const { auth, createSeller, users } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<SellerFormState>(emptySellerForm);
  const [feedback, setFeedback] = useState<{ message: string; success: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const sellers = users.filter((user) => user.mode === "seller");

  const saveSeller = async () => {
    setIsSaving(true);
    const result = await createSeller(form);
    setIsSaving(false);
    setFeedback(result);

    if (!result.success) return;

    setForm(emptySellerForm);
    setIsFormOpen(false);
  };

  if (auth?.mode !== "admin") {
    return (
      <div className="p-4 lg:p-8">
        <div className="card max-w-xl p-6">
          <ShieldCheck className="h-8 w-8 text-burgundy" />
          <h1 className="mt-4 text-2xl font-black text-ink">Acesso restrito</h1>
          <p className="mt-2 text-sm font-semibold leading-6 text-muted">
            Apenas administradores podem acessar o cadastro de vendedores.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
            Administração
          </p>
          <h1 className="mt-1 text-3xl font-black text-ink">Vendedores</h1>
          <p className="mt-2 text-sm font-semibold text-muted">
            Cadastro de usuários vendedores com acesso ao painel operacional.
          </p>
        </div>
        <button
          className="btn-primary inline-flex items-center gap-2 whitespace-nowrap"
          onClick={() => {
            setFeedback(null);
            setIsFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Novo vendedor
        </button>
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

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sellers.map((seller) => (
          <div key={seller.email} className="card p-5">
            <div className="mb-5 flex items-start gap-3">
              <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-burgundy text-lg font-black text-white">
                {seller.username.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-black text-ink">{seller.username}</p>
                <p className="mt-1 text-xs font-bold text-muted">Vendedor Casa Forte</p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-[10px] font-black ${
                  seller.active === false
                    ? "bg-muted/10 text-muted"
                    : "bg-success/10 text-pine"
                }`}
              >
                {seller.active === false ? "Inativo" : "Ativo"}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-2xl bg-white/70 px-3 py-2.5">
                <Mail className="h-4 w-4 flex-shrink-0 text-gold" />
                <span className="min-w-0 truncate text-xs font-bold text-muted">{seller.email}</span>
              </div>
              <div className="flex items-center gap-2 rounded-2xl bg-white/70 px-3 py-2.5">
                <CalendarDays className="h-4 w-4 flex-shrink-0 text-gold" />
                <span className="text-xs font-bold text-muted">
                  Cadastrado em {formatDate(seller.createdAt?.slice(0, 10))}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-porcelain p-5 shadow-hero">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="label-row">Cadastro operacional</p>
                <h2 className="mt-1 text-xl font-black text-ink">Novo vendedor</h2>
                <p className="mt-1 text-xs font-semibold leading-5 text-muted">
                  Apenas administradores podem criar usuários vendedores.
                </p>
              </div>
              <button
                className="rounded-xl bg-cream p-2 text-muted transition hover:bg-beige hover:text-ink"
                onClick={() => setIsFormOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="label-row">Nome</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, username: event.target.value }))
                  }
                  value={form.username}
                />
              </label>
              <label className="block">
                <span className="label-row">E-mail</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, email: event.target.value }))
                  }
                  type="email"
                  value={form.email}
                />
              </label>
              <label className="block">
                <span className="label-row">Senha provisória</span>
                <input
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-burgundy/40"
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
                className="btn-primary inline-flex items-center gap-2 disabled:cursor-wait disabled:opacity-70"
                disabled={isSaving}
                onClick={saveSeller}
              >
                <UserRound className="h-4 w-4" />
                {isSaving ? "Cadastrando..." : "Cadastrar vendedor"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
