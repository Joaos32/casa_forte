import { Routes, Route, Navigate } from "react-router-dom";
import { useCallback, useState, createContext, useContext } from "react";
import type { AuthState, Client, PortalUser } from "./types";
import LoginPage from "./pages/LoginPage";
import ActivateAccountPage from "./pages/ActivateAccountPage";
import ClientLayout from "./layouts/ClientLayout";
import AdminLayout from "./layouts/AdminLayout";
import ClientHome from "./pages/client/HomePage";
import ClientTrips from "./pages/client/TripsPage";
import ClientTripDetail from "./pages/client/TripDetailPage";
import ClientItineraryBuilder from "./pages/client/ItineraryBuilderPage";
import ClientDocuments from "./pages/client/DocumentsPage";
import ClientProfile from "./pages/client/ProfilePage";
import AdminDashboard from "./pages/admin/DashboardPage";
import AdminTrips from "./pages/admin/TripsPage";
import AdminClients from "./pages/admin/ClientsPage";
import AdminSettings from "./pages/admin/SettingsPage";
import AdminSellers from "./pages/admin/SellersPage";
import { PortalDataProvider } from "./data/PortalDataContext";
import {
  cancelMfaChallenge,
  clearAuthSession,
  completeMfaChallenge,
  loadStoredAuthSession,
  revokeLocalSession,
  type LoginResult,
  saveAuthSession,
  signInWithCognito,
} from "./services/authSession";
import { portalApi, type ManagedPortalUserRole } from "./services/portalApi";

type AuthContextType = {
  auth: AuthState | null;
  listUsers: (role: ManagedPortalUserRole) => Promise<PortalUser[]>;
  createSeller: (seller: { username: string; email: string; password: string }) => Promise<{
    message: string;
    success: boolean;
  }>;
  createClient: (client: { name: string; email: string }) => Promise<{
    message: string;
    success: boolean;
    client?: Client;
  }>;
  resendClientActivation: (clientId: string) => Promise<void>;
  login: (email: string, password: string) => Promise<LoginResult | null>;
  completeMfa: (code: string) => Promise<AuthState>;
  cancelMfa: () => void;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextType>({
  auth: null,
  listUsers: async () => {
    throw new Error("A lista de usuários não está disponível.");
  },
  createSeller: async () => ({ message: "Cadastro indisponível.", success: false }),
  createClient: async () => ({ message: "Cadastro indisponivel.", success: false }),
  resendClientActivation: async () => { throw new Error("Envio de convite indisponível."); },
  login: async () => null,
  completeMfa: async () => {
    throw new Error("Autenticacao indisponivel.");
  },
  cancelMfa: () => undefined,
  logout: async () => undefined,
});

export const useAuth = () => useContext(AuthContext);

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export default function App() {
  const [auth, setAuth] = useState<AuthState | null>(loadStoredAuthSession);

  const listUsers: AuthContextType["listUsers"] = useCallback(async (role) => {
    if (!auth?.accessToken || auth.mode !== "admin") {
      throw new Error("Apenas administradores podem consultar usuários.");
    }

    const users = await portalApi.listUsers(auth.accessToken, role);
    return users.map((user) => ({
      mode: user.mode,
      username: user.username,
      email: user.email,
      clientId: user.clientId,
      active: user.active,
      passwordSetupRequired: user.passwordSetupRequired ?? false,
      createdAt: user.createdAt,
    }));
  }, [auth?.accessToken, auth?.mode]);

  const createSeller: AuthContextType["createSeller"] = async ({ username, email, password }) => {
    if (!auth?.accessToken || auth.mode !== "admin") {
      return { message: "Apenas administradores podem cadastrar vendedores.", success: false };
    }

    const cleanName = username.trim();
    const cleanEmail = normalizeEmail(email);

    if (!cleanName || !cleanEmail || !password) {
      return { message: "Informe nome, e-mail e senha do vendedor.", success: false };
    }

    try {
      await portalApi.createUser(auth.accessToken, {
        name: cleanName,
        email: cleanEmail,
        password,
        role: "SELLER",
      });

      return {
        message: "Vendedor cadastrado com sucesso.",
        success: true,
      };
    } catch (caughtError) {
      return {
        message:
          caughtError instanceof Error
            ? caughtError.message
            : "Nao foi possivel criar o vendedor.",
        success: false,
      };
    }
  };

  const createClient: AuthContextType["createClient"] = async ({ name, email }) => {
    if (!auth?.accessToken || auth.mode !== "admin") {
      return { message: "Apenas administradores podem cadastrar clientes.", success: false };
    }

    const cleanName = name.trim();
    const cleanEmail = normalizeEmail(email);

    if (!cleanName || !cleanEmail) {
      return { message: "Informe nome e e-mail do cliente.", success: false };
    }

    try {
      const remoteUser = await portalApi.createUser(auth.accessToken, {
        name: cleanName,
        email: cleanEmail,
        role: "CLIENT",
      });

      return {
        message: "Cliente cadastrado. Enviamos um e-mail para ele definir a própria senha.",
        success: true,
        client: {
          clientId: remoteUser.clientId,
          name: remoteUser.username,
          email: remoteUser.email,
          phone: "",
          tripsCount: 0,
          active: remoteUser.active,
          passwordSetupRequired: remoteUser.passwordSetupRequired ?? false,
        },
      };
    } catch (caughtError) {
      return {
        message:
          caughtError instanceof Error ? caughtError.message : "Nao foi possivel criar o cliente.",
        success: false,
      };
    }
  };

  const resendClientActivation = async (clientId: string) => {
    if (!auth?.accessToken || auth.mode !== "admin") {
      throw new Error("Apenas administradores podem reenviar convites.");
    }
    await portalApi.resendActivationEmail(auth.accessToken, clientId);
  };

  const login = async (email: string, password: string) => {
    try {
      const result = await signInWithCognito(email, password);

      if (result.kind === "authenticated") {
        saveAuthSession(result.session);
        setAuth(result.session);
      }

      return result;
    } catch {
      clearAuthSession();
      cancelMfaChallenge();
      return null;
    }
  };

  const completeMfa = async (code: string) => {
    const session = await completeMfaChallenge(code);
    saveAuthSession(session);
    setAuth(session);
    return session;
  };

  const cancelMfa = () => cancelMfaChallenge();

  const logout = async () => {
    const accessToken = auth?.accessToken;
    clearAuthSession();
    cancelMfaChallenge();
    setAuth(null);
    await revokeLocalSession(accessToken);
  };

  return (
    <AuthContext.Provider value={{ auth, listUsers, createSeller, createClient, resendClientActivation, login, completeMfa, cancelMfa, logout }}>
      <PortalDataProvider auth={auth}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/activate-account" element={<ActivateAccountPage />} />

          {/* Client portal */}
          <Route
            path="/client"
            element={
              auth?.mode === "client" ? (
                <ClientLayout />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<ClientHome />} />
            <Route path="trips" element={<ClientTrips />} />
            <Route path="trips/:tripId" element={<ClientTripDetail />} />
            <Route path="trips/:tripId/itinerary" element={<ClientItineraryBuilder />} />
            <Route path="documents" element={<ClientDocuments />} />
            <Route path="profile" element={<ClientProfile />} />
          </Route>

          {/* Admin panel */}
          <Route
            path="/admin"
            element={
              auth?.mode === "admin" || auth?.mode === "seller" ? (
                <AdminLayout />
              ) : auth?.mode === "client" ? (
                <Navigate to="/client" replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="trips" element={<AdminTrips />} />
            <Route
              path="clients"
              element={
                auth?.mode === "admin" ? <AdminClients /> : <Navigate to="/admin" replace />
              }
            />
            <Route
              path="sellers"
              element={
                auth?.mode === "admin" ? (
                  <AdminSellers />
                ) : (
                  <Navigate to="/admin" replace />
                )
              }
            />
            <Route
              path="settings"
              element={
                auth?.mode === "admin" ? <AdminSettings /> : <Navigate to="/admin" replace />
              }
            />
          </Route>

          {/* Root redirect */}
          <Route
            path="/"
            element={
              auth ? (
                auth.mode === "client" ? (
                  <Navigate to="/client" replace />
                ) : (
                  <Navigate to="/admin" replace />
                )
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PortalDataProvider>
    </AuthContext.Provider>
  );
}
