import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import { useAuth } from "../App";
import brandSymbol from "../assets/brand/casa-forte-symbol.png";
import loginBackground from "../assets/brand/login-travel-photo.png";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("maria.silva@email.com");
  const [password, setPassword] = useState("CasaForte#2026");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    const session = await login(email, password);

    if (!session) {
      setIsSubmitting(false);
      setError("E-mail ou senha invalidos. Verifique os dados e tente novamente.");
      return;
    }

    setError("");
    setIsSubmitting(false);
    navigate(session.mode === "client" ? "/client" : "/admin");
  };

  return (
    <main className="min-h-screen bg-cream text-ink">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4 py-6 sm:px-8 lg:px-10">
        <div className="grid w-full items-center gap-8 lg:grid-cols-[minmax(360px,500px)_minmax(420px,500px)] lg:gap-14">
          <aside className="relative hidden overflow-hidden rounded-lg bg-ink shadow-[0_28px_80px_rgba(51,9,8,0.18)] lg:block lg:h-[calc(100vh-64px)] lg:min-h-[620px] lg:max-h-[760px]">
            <img
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-center brightness-[0.82] saturate-[0.95]"
              src={loginBackground}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/88 via-ink/28 to-ink/26" />

            <div className="absolute left-7 top-7 flex items-center gap-3 text-white">
              <img alt="Casa Forte Turismo" className="h-14 w-16 object-contain" src={brandSymbol} />
              <div>
                <p className="text-sm font-extrabold leading-none">Casa Forte</p>
                <p className="mt-1 text-xs font-bold text-champagne">Turismo</p>
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 p-7 text-white">
              <p className="text-xs font-extrabold uppercase text-champagne">Portal Casa Forte</p>
              <h2 className="mt-3 max-w-sm text-3xl font-black leading-tight">
                Sua viagem acompanhada de ponta a ponta.
              </h2>
              <p className="mt-4 max-w-sm text-sm font-semibold leading-6 text-white/82">
                Roteiros, documentos, voos e atendimento reunidos em uma experiencia clara e
                organizada.
              </p>

              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/18 pt-4 text-xs font-extrabold uppercase text-white/88">
                <span>Roteiros</span>
                <span>Voos</span>
                <span>Suporte</span>
              </div>
            </div>
          </aside>

          <section className="mx-auto w-full max-w-[500px]">
            <div className="rounded-lg border border-line bg-white p-5 shadow-[0_24px_70px_rgba(51,9,8,0.12)] sm:p-8">
              <div className="flex items-center gap-3">
                <img alt="Casa Forte Turismo" className="h-14 w-16 object-contain" src={brandSymbol} />
                <div>
                  <p className="text-sm font-extrabold leading-none">Casa Forte</p>
                  <p className="mt-1 text-xs font-bold text-burgundy">Turismo</p>
                </div>
              </div>

              <div className="my-6 overflow-hidden rounded-lg border border-line bg-ink shadow-card lg:hidden">
                <img
                  alt=""
                  className="h-64 w-full object-cover object-center brightness-[0.82] saturate-[0.95]"
                  src={loginBackground}
                />
              </div>

              <div className="mt-8">
                <p className="text-xs font-extrabold uppercase text-muted">Portal de viagem</p>
                <h1 className="mt-3 text-3xl font-black leading-tight text-ink sm:text-4xl">
                  Acesse sua central de viagem.
                </h1>
                <p className="mt-4 text-sm font-semibold leading-6 text-muted sm:text-base">
                  Consulte roteiros, documentos, hospedagens, voos e atendimento em um ambiente
                  organizado para acompanhar cada etapa da sua jornada.
                </p>
              </div>

              <form className="mt-8 space-y-4" onSubmit={handleLogin}>
                <label className="block">
                  <span className="label-row">E-mail</span>
                  <span className="mt-1 flex h-12 items-center gap-3 rounded-lg border border-line bg-cream px-3 transition focus-within:border-gold focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(187,163,116,0.16)]">
                    <Mail className="h-4 w-4 text-muted" />
                    <input
                      autoComplete="email"
                      className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-ink outline-none placeholder:text-muted/60"
                      inputMode="email"
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setError("");
                      }}
                      placeholder="seu.email@exemplo.com"
                      type="email"
                      value={email}
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="label-row">Senha</span>
                  <span className="mt-1 flex h-12 items-center gap-3 rounded-lg border border-line bg-cream px-3 transition focus-within:border-gold focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(187,163,116,0.16)]">
                    <Lock className="h-4 w-4 text-muted" />
                    <input
                      autoComplete="current-password"
                      className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-ink outline-none placeholder:text-muted/60"
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setError("");
                      }}
                      placeholder="Digite sua senha"
                      type="password"
                      value={password}
                    />
                  </span>
                </label>

                {error ? (
                  <p className="rounded-lg border border-burgundy/15 bg-burgundy/5 px-3 py-2 text-xs font-bold leading-5 text-burgundy">
                    {error}
                  </p>
                ) : null}

                <button
                  className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-burgundy px-4 text-sm font-extrabold text-white shadow-[0_12px_24px_rgba(77,12,11,0.2)] transition hover:bg-wine active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? "Entrando..." : "Entrar no portal"}
                </button>
              </form>

              <p className="border-t border-line pt-5 text-center text-[11px] font-semibold text-muted">
                Contas usam o servidor local compartilhado entre web e mobile.
              </p>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
