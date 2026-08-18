import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authService } from "@services/auth/authService";

type AuthContextValue = {
  isLoading: boolean;
  isAuthenticated: boolean;
  username?: string;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [username, setUsername] = useState<string | undefined>();

  useEffect(() => {
    authService
      .getCurrentUser()
      .then((user) => setUsername(user.username))
      .catch(() => setUsername(undefined))
      .finally(() => setIsLoading(false));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isLoading,
      isAuthenticated: Boolean(username),
      username,
      async signIn(login, password) {
        await authService.signIn({ username: login, password });
        const user = await authService.getCurrentUser();
        setUsername(user.username);
      },
      async signOut() {
        await authService.signOut();
        setUsername(undefined);
      }
    }),
    [isLoading, username]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
