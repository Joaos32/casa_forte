import { Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState, createContext, useContext } from "react";
import type { AuthState, Client, PortalUser } from "./types";
import LoginPage from "./pages/LoginPage";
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
  clearAuthSession,
  loadStoredAuthSession,
  saveAuthSession,
  signInWithCognito,
} from "./services/authSession";
import { portalApi } from "./services/portalApi";

type AuthContextType = {
  auth: AuthState | null;
  users: PortalUser[];
  createSeller: (seller: { username: string; email: string; password: string }) => {
    message: string;
    success: boolean;
  } | Promise<{
    message: string;
    success: boolean;
  }>;
  createClient: (client: { name: string; email: string; password: string; phone?: string }) => Promise<{
    message: string;
    success: boolean;
    client?: Client;
  }>;
  login: (email: string, password: string) => Promise<AuthState | null>;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextType>({
  auth: null,
  users: [],
  createSeller: () => ({ message: "Cadastro indisponível.", success: false }),
  createClient: async () => ({ message: "Cadastro indisponivel.", success: false }),
  login: async () => null,
  logout: () => undefined,
});

export const useAuth = () => useContext(AuthContext);

const USERS_STORAGE_KEY = "casa-forte-users-v1";

const DEMO_USERS: PortalUser[] = [
  {
    mode: "client",
    username: "Maria Silva",
    email: "maria.silva@email.com",
    password: "CasaForte#2026",
    clientId: "c1",
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    mode: "client",
    username: "Cliente Teste",
    email: "cliente.teste@example.com",
    password: "CasaForte#2026",
    clientId: "c1",
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    mode: "admin",
    username: "George Lira",
    email: "george.lira@casaforteturismo.com.br",
    password: "CasaForte#2026",
    clientId: "admin-george",
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    mode: "seller",
    username: "Consultor Casa Forte",
    email: "vendedor@casaforteturismo.com.br",
    password: "CasaForte#2026",
    clientId: "seller-casa-forte",
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const mergeUsers = (storedUsers: PortalUser[]) => {
  const storedEmails = storedUsers.map((user) => normalizeEmail(user.email));
  const missingDefaults = DEMO_USERS.filter(
    (defaultUser) => !storedEmails.includes(normalizeEmail(defaultUser.email))
  );

  return [...missingDefaults, ...storedUsers];
};

const loadUsers = () => {
  if (typeof window === "undefined") {
    return DEMO_USERS;
  }

  try {
    const raw = window.localStorage.getItem(USERS_STORAGE_KEY);
    const storedUsers = raw ? (JSON.parse(raw) as PortalUser[]) : [];

    return mergeUsers(Array.isArray(storedUsers) ? storedUsers : []);
  } catch {
    return DEMO_USERS;
  }
};

export default function App() {
  const [auth, setAuth] = useState<AuthState | null>(loadStoredAuthSession);
  const [users, setUsers] = useState<PortalUser[]>(loadUsers);

  useEffect(() => {
    const customUsers = users.filter(
      (user) => !DEMO_USERS.some((demoUser) => normalizeEmail(demoUser.email) === normalizeEmail(user.email))
    );

    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(customUsers));
  }, [users]);

  const createSellerLocal: AuthContextType["createSeller"] = ({ username, email, password }) => {
    const cleanName = username.trim();
    const cleanEmail = normalizeEmail(email);

    if (!cleanName || !cleanEmail || !password) {
      return { message: "Informe nome, e-mail e senha do vendedor.", success: false };
    }

    const emailAlreadyExists = users.some((user) => normalizeEmail(user.email) === cleanEmail);

    if (emailAlreadyExists) {
      return { message: "Já existe um usuário cadastrado com este e-mail.", success: false };
    }

    setUsers((currentUsers) => [
      {
        mode: "seller",
        username: cleanName,
        email: cleanEmail,
        password,
        clientId: `seller-${Date.now()}`,
        active: true,
        createdAt: new Date().toISOString(),
      },
      ...currentUsers,
    ]);

    return { message: "Vendedor cadastrado com sucesso.", success: true };
  };

  const createSeller: AuthContextType["createSeller"] = async ({ username, email, password }) => {
    if (!auth?.accessToken || auth.mode !== "admin") {
      return createSellerLocal({ username, email, password });
    }

    const cleanName = username.trim();
    const cleanEmail = normalizeEmail(email);

    if (!cleanName || !cleanEmail || !password) {
      return { message: "Informe nome, e-mail e senha do vendedor.", success: false };
    }

    const emailAlreadyExists = users.some((user) => normalizeEmail(user.email) === cleanEmail);

    if (emailAlreadyExists) {
      return { message: "Ja existe um usuario cadastrado com este e-mail.", success: false };
    }

    try {
      const remoteUser = await portalApi.createUser(auth.accessToken, {
        name: cleanName,
        email: cleanEmail,
        password,
        role: "SELLER",
      });
      const nextUser: PortalUser = {
        mode: "seller",
        username: remoteUser.username,
        email: remoteUser.email,
        password,
        clientId: remoteUser.clientId,
        active: remoteUser.active,
        createdAt: remoteUser.createdAt,
      };

      setUsers((currentUsers) => [nextUser, ...currentUsers]);

      return {
        message: "Vendedor criado no servidor local. Ele ja pode entrar no web e no mobile.",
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

  const createClient: AuthContextType["createClient"] = async ({ name, email, password, phone }) => {
    const cleanName = name.trim();
    const cleanEmail = normalizeEmail(email);

    if (!cleanName || !cleanEmail || !password) {
      return { message: "Informe nome, e-mail e senha do cliente.", success: false };
    }

    if (!auth?.accessToken || auth.mode !== "admin") {
      return {
        message: "Cliente cadastrado localmente.",
        success: true,
        client: {
          clientId: `local-client-${Date.now()}`,
          name: cleanName,
          email: cleanEmail,
          phone: phone?.trim() || "-",
          tripsCount: 0,
        },
      };
    }

    try {
      const remoteUser = await portalApi.createUser(auth.accessToken, {
        name: cleanName,
        email: cleanEmail,
        password,
        role: "CLIENT",
      });

      return {
        message: "Cliente criado no servidor local. Ele ja pode entrar no app mobile.",
        success: true,
        client: {
          clientId: remoteUser.clientId,
          name: remoteUser.username,
          email: remoteUser.email,
          phone: phone?.trim() || "-",
          tripsCount: 0,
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

  const login = async (email: string, password: string) => {
    try {
      const remoteSession = await signInWithCognito(email, password);
      saveAuthSession(remoteSession);
      setAuth(remoteSession);
      return remoteSession;
    } catch {
      clearAuthSession();
    }

    const normalizedEmail = normalizeEmail(email);
    const user = users.find(
      (candidate) =>
        candidate.active !== false &&
        normalizeEmail(candidate.email) === normalizedEmail &&
        candidate.password === password
    );

    if (!user) return null;

    const session: AuthState = {
      mode: user.mode,
      username: user.username,
      email: user.email,
      clientId: user.clientId,
    };

    clearAuthSession();
    setAuth(session);
    return session;
  };

  const logout = () => {
    clearAuthSession();
    setAuth(null);
  };

  return (
    <AuthContext.Provider value={{ auth, users, createSeller, createClient, login, logout }}>
      <PortalDataProvider auth={auth}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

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
              auth && auth.mode !== "client" ? (
                <AdminLayout />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="trips" element={<AdminTrips />} />
            <Route path="clients" element={<AdminClients />} />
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
            <Route path="settings" element={<AdminSettings />} />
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
