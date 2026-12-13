import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import { useAuth } from "../App";
import { env } from "../config/env";
import brandSymbol from "../assets/brand/casa-forte-symbol.png";
import loginBackground from "../assets/brand/login-travel-photo.png";

export default function LoginPage() {
  const { cancelMfa, completeMfa, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaChallenge, setMfaChallenge] = useState<{
    step: "setup" | "verify";
    username: string;
    secretCode?: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const finishLogin = (session: { mode: "client" | "admin" | "seller" }) => {
    setError("");
    setIsSubmitting(false);
    navigate(session.mode === "client" ? "/client" : "/admin");
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    const result = await login(email, password);

    if (!result) {
      setIsSubmitting(false);
      setError("E-mail ou senha invalidos. Verifique os dados e tente novamente.");
      return;
    }

    if (result.kind === "challenge") {
      setMfaChallenge(result.challenge);
      setMfaCode("");
      setPassword("");
      setError("");
      setIsSubmitting(false);
      return;
    }

    finishLogin(result.session);
  };

  const handleMfa = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const session = await completeMfa(mfaCode);
      setMfaChallenge(null);
      finishLogin(session);
    } catch (caughtError) {
      setIsSubmitting(false);
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Nao foi possivel validar o codigo. Tente novamente."
      );
    }
  };

  const returnToLogin = () => {
    cancelMfa();
    setMfaChallenge(null);
    setMfaCode("");
    setError("");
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

              {mfaChallenge ? (
                <form className="mt-8 space-y-4" onSubmit={handleMfa}>
                  <div className="rounded-lg border border-gold/35 bg-champagne/35 p-4">
                    <p className="text-sm font-extrabold text-ink">
                      {mfaChallenge.step === "setup"
                        ? "Configure seu autenticador"
                        : "Confirme sua identidade"}
                    </p>
                    <p className="mt-2 text-xs font-semibold leading-5 text-muted">
                      {mfaChallenge.step === "setup"
                        ? "Adicione uma conta no aplicativo autenticador e informe a chave abaixo. Depois, digite o codigo de 6 digitos gerado pelo aplicativo."
                        : "Digite o codigo de 6 digitos do seu aplicativo autenticador."}
                    </p>
                    {mfaChallenge.step === "setup" && mfaChallenge.secretCode ? (
                      <div className="mt-3">
                        <span className="label-row">Chave de configuracao</span>
                        <code className="mt-1 block break-all rounded-lg border border-line bg-white px-3 py-2 text-sm font-bold tracking-wide text-ink">
                          {mfaChallenge.secretCode}
                        </code>
                      </div>
                    ) : null}
                    <p className="mt-3 text-xs font-bold text-muted">Conta: {mfaChallenge.username}</p>
                  </div>

                  <label className="block">
                    <span className="label-row">Codigo do autenticador</span>
                    <input
                      autoComplete="one-time-code"
                      autoFocus
                      className="mt-1 h-12 w-full rounded-lg border border-line bg-cream px-3 text-center text-lg font-extrabold tracking-[0.35em] text-ink outline-none transition focus:border-gold focus:bg-white focus:shadow-[0_0_0_3px_rgba(187,163,116,0.16)]"
                      inputMode="numeric"
                      maxLength={7}
                      onChange={(event) => {
                        setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                        setError("");
                      }}
                      pattern="[0-9]{6}"
                      required
                      value={mfaCode}
                    />
                  </label>

                  {error ? (
                    <p aria-live="polite" className="rounded-lg border border-burgundy/15 bg-burgundy/5 px-3 py-2 text-xs font-bold leading-5 text-burgundy" role="alert">
                      {error}
                    </p>
                  ) : null}

                  <button
                    className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-burgundy px-4 text-sm font-extrabold text-white shadow-[0_12px_24px_rgba(77,12,11,0.2)] transition hover:bg-wine active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
                    disabled={isSubmitting || mfaCode.length !== 6}
                    type="submit"
                  >
                    {isSubmitting ? "Validando..." : "Confirmar codigo"}
                  </button>
                  <button
                    className="w-full rounded-lg px-4 py-2 text-sm font-bold text-muted transition hover:bg-cream hover:text-ink"
                    disabled={isSubmitting}
                    onClick={returnToLogin}
                    type="button"
                  >
                    Voltar ao login
                  </button>
                </form>
              ) : (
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
                  <p aria-live="polite" className="rounded-lg border border-burgundy/15 bg-burgundy/5 px-3 py-2 text-xs font-bold leading-5 text-burgundy" role="alert">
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
              )}

              <p className="border-t border-line pt-5 text-center text-[11px] font-semibold text-muted">
                {env.authProvider === "local"
                  ? "Contas usam o servidor local compartilhado entre web e mobile."
                  : "Acesso protegido pelo Amazon Cognito."}
              </p>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
