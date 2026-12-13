import { type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Lock } from "lucide-react";
import brandSymbol from "../assets/brand/casa-forte-symbol.png";
import { clientActivationContract } from "../services/generated/clientActivation";
import { portalApi } from "../services/portalApi";

const passwordRules = clientActivationContract.ActivateClientInput.properties.password;
const tokenRules = clientActivationContract.ActivateClientInput.properties.token;
const invalidLinkMessage = "Este link é inválido ou já não está disponível. Solicite um novo e-mail de ativação à Casa Forte.";

export default function ActivateAccountPage() {
  // Capture without changing the URL: React StrictMode may call this initializer twice.
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activated, setActivated] = useState(false);
  const validToken = token.length >= tokenRules.minLength && token.length <= tokenRules.maxLength && new RegExp(tokenRules.pattern).test(token);

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  }, []);

  const activate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setError("");
    if (!validToken) { setError(invalidLinkMessage); return; }
    if (password.length > passwordRules.maxLength || !new RegExp(passwordRules.pattern).test(password)) {
      setError("Escolha uma senha de 12 a 128 caracteres, com maiúscula, minúscula, número e símbolo, sem espaços.");
      return;
    }
    if (password !== confirmation) {
      setError("As senhas não coincidem. Confira a confirmação da senha.");
      return;
    }
    setIsSubmitting(true);
    try {
      await portalApi.activateClient({ token, password });
      setPassword("");
      setConfirmation("");
      setToken("");
      setActivated(true);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Não foi possível ativar a conta. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4 py-8 text-ink">
      <section aria-labelledby="activation-title" className="w-full max-w-md rounded-2xl border border-line bg-porcelain p-6 shadow-hero sm:p-8">
        <div className="mb-7 flex items-center gap-3">
          <img alt="Casa Forte Turismo" className="h-14 w-16 object-contain" src={brandSymbol} />
          <div><p className="text-sm font-extrabold">Casa Forte</p><p className="text-xs font-bold text-burgundy">Turismo</p></div>
        </div>
        {activated ? (
          <div role="status">
            <CheckCircle2 aria-hidden="true" className="mb-4 h-10 w-10 text-pine" />
            <h1 className="text-2xl font-extrabold" id="activation-title">Sua senha foi criada</h1>
            <p className="mt-3 text-sm font-semibold leading-6 text-muted">Agora você pode entrar no app ou no portal com seu e-mail e a senha que escolheu.</p>
            <Link className="btn-primary mt-6 flex w-full justify-center" to="/login">Entrar na minha conta</Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold" id="activation-title">Defina sua senha</h1>
            <p className="mt-3 text-sm font-semibold leading-6 text-muted">Crie sua senha para acessar suas viagens e documentos no app e no portal Casa Forte.</p>
            {!validToken ? (
              <p className="mt-5 rounded-xl border border-burgundy/20 bg-burgundy/5 p-4 text-sm font-bold leading-6 text-burgundy" role="alert">{invalidLinkMessage}</p>
            ) : (
              <form className="mt-6 space-y-4" onSubmit={(event) => void activate(event)}>
                <p className="text-xs font-semibold leading-5 text-muted" id="password-requirements">Use de 12 a 128 caracteres, com maiúscula, minúscula, número e símbolo, sem espaços.</p>
                <label className="block">
                  <span className="label-row">Sua senha</span>
                  <span className="mt-1 flex items-center gap-2 rounded-xl border border-line bg-white px-3 focus-within:border-burgundy/50">
                    <Lock aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-muted" />
                    <input aria-describedby="password-requirements" autoComplete="new-password" autoFocus className="h-12 min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" disabled={isSubmitting} maxLength={passwordRules.maxLength} minLength={passwordRules.minLength} onChange={(event) => { setPassword(event.target.value); setError(""); }} required type={showPassword ? "text" : "password"} value={password} />
                  </span>
                </label>
                <label className="block">
                  <span className="label-row">Confirme sua senha</span>
                  <input autoComplete="new-password" className="mt-1 h-12 w-full rounded-xl border border-line bg-white px-3 text-sm font-semibold outline-none focus:border-burgundy/50" disabled={isSubmitting} maxLength={passwordRules.maxLength} minLength={passwordRules.minLength} onChange={(event) => { setConfirmation(event.target.value); setError(""); }} required type={showPassword ? "text" : "password"} value={confirmation} />
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-muted">
                  <input checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} type="checkbox" /> Mostrar senhas
                </label>
                {error ? <p className="rounded-xl border border-burgundy/20 bg-burgundy/5 px-3 py-2 text-xs font-bold leading-5 text-burgundy" role="alert">{error}</p> : null}
                <button className="btn-primary w-full disabled:cursor-wait disabled:opacity-70" disabled={isSubmitting} type="submit">{isSubmitting ? "Criando sua senha..." : "Criar minha senha"}</button>
                <p className="text-xs font-semibold leading-5 text-muted">Se o link expirou ou já foi utilizado, solicite um novo e-mail de ativação à Casa Forte.</p>
              </form>
            )}
          </>
        )}
      </section>
    </main>
  );
}
