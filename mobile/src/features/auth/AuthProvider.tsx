import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authService, getSignInStepMessage } from "@services/auth/authService";

export type MfaChallenge = {
  type: "totp";
  setupUri?: string;
  sharedSecret?: string;
};

export type AuthRole = "ADMIN" | "SELLER" | "CLIENT";

type AuthContextValue = {
  isLoading: boolean;
  isAuthenticated: boolean;
  role?: AuthRole;
  username?: string;
  mfaChallenge: MfaChallenge | null;
  signIn: (username: string, password: string) => Promise<void>;
  confirmMfaCode: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [username, setUsername] = useState<string | undefined>();
  const [role, setRole] = useState<AuthRole | undefined>();
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);

  useEffect(() => {
    authService
      .getCurrentUser()
      .then((user) => {
        setUsername(user.username);
        setRole(user.role);
      })
      .catch(() => {
        setUsername(undefined);
        setRole(undefined);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isLoading,
      isAuthenticated: Boolean(username),
      role,
      username,
      mfaChallenge,
      async signIn(login, password) {
        const output = await authService.signIn({ username: login, password });

        if (output.isSignedIn) {
          const user = await authService.getCurrentUser();
          setMfaChallenge(null);
          setUsername(user.username);
          setRole(user.role);
          return;
        }

        const step = output.nextStep;
        if (step.signInStep === "CONFIRM_SIGN_IN_WITH_TOTP_CODE") {
          setMfaChallenge({ type: "totp" });
          return;
        }

        if (step.signInStep === "CONTINUE_SIGN_IN_WITH_TOTP_SETUP") {
          setMfaChallenge({
            type: "totp",
            setupUri: step.totpSetupDetails.getSetupUri("Casa Forte Turismo").toString(),
            sharedSecret: step.totpSetupDetails.sharedSecret
          });
          return;
        }

        await authService.signOut();
        throw new Error(getSignInStepMessage(step.signInStep));
      },
      async confirmMfaCode(code) {
        const output = await authService.confirmMfaCode(code);

        if (!output.isSignedIn) {
          const step = output.nextStep;
          if (step.signInStep === "CONFIRM_SIGN_IN_WITH_TOTP_CODE") {
            setMfaChallenge({ type: "totp" });
            return;
          }
          if (step.signInStep === "CONTINUE_SIGN_IN_WITH_TOTP_SETUP") {
            setMfaChallenge({
              type: "totp",
              setupUri: step.totpSetupDetails.getSetupUri("Casa Forte Turismo").toString(),
              sharedSecret: step.totpSetupDetails.sharedSecret
            });
            return;
          }
          throw new Error(getSignInStepMessage(step.signInStep));
        }

        const user = await authService.getCurrentUser();
        setMfaChallenge(null);
        setUsername(user.username);
        setRole(user.role);
      },
      async signOut() {
        await authService.signOut();
        setMfaChallenge(null);
        setUsername(undefined);
        setRole(undefined);
      }
    }),
    [isLoading, mfaChallenge, role, username]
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
