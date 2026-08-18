import React, { useState } from "react";
import {
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { getDisplayErrorMessage } from "@shared/errors";
import { useAuth } from "./AuthProvider";

type AsyncState = {
  isLoading: boolean;
  message?: string;
  error?: string;
};

const initialAsyncState: AsyncState = {
  isLoading: false
};

const colors = {
  wine: "#330908",
  burgundy: "#4D0C0B",
  gold: "#BBA374",
  beige: "#F5E8CB",
  white: "#FFFFFF"
};

const loginBackground = require("../../../assets/login-travel-photo.png");
const brandSymbol = require("../../../assets/casa-forte-symbol.png");

const AuthButton = ({
  label,
  onPress,
  disabled,
  variant = "primary"
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary";
}) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.authButton,
      variant === "primary" ? styles.primaryButton : styles.secondaryButton,
      pressed && !disabled ? styles.pressedButton : undefined,
      disabled ? styles.disabledButton : undefined
    ]}
  >
    <Text
      style={[
        styles.authButtonText,
        variant === "secondary" ? styles.secondaryButtonText : undefined
      ]}
    >
      {label}
    </Text>
  </Pressable>
);

export const LoginScreen = () => {
  const auth = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showCredentials, setShowCredentials] = useState(false);
  const [state, setState] = useState<AsyncState>(initialAsyncState);

  const canSubmit = username.trim().length > 0 && password.length > 0 && !state.isLoading;

  const handleSignIn = async () => {
    if (!showCredentials) {
      setShowCredentials(true);
      setState(initialAsyncState);
      return;
    }

    if (!canSubmit) {
      return;
    }

    setState({ isLoading: true });

    try {
      await auth.signIn(username.trim(), password);
      setPassword("");
      setState(initialAsyncState);
    } catch (caught) {
      setState({
        isLoading: false,
        error: getDisplayErrorMessage(caught, {
          fallback: "Nao foi possivel entrar agora. Confira seu e-mail e senha e tente novamente."
        })
      });
    }
  };

  const handleCreateAccount = () => {
    setState({
      isLoading: false,
      message: "Cadastro em breve. Fale com a equipe Casa Forte para criar seu acesso."
    });
  };

  return (
    <ImageBackground resizeMode="cover" source={loginBackground} style={styles.background}>
      <StatusBar backgroundColor="transparent" barStyle="dark-content" translucent />
      <View style={styles.lightVeil} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 18 : 0}
        style={styles.keyboardView}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.scrollView}
        >
          <View style={styles.brandBlock}>
            <Image resizeMode="contain" source={brandSymbol} style={styles.brandSymbol} />
            <Text style={styles.brandKicker}>MINHA VIAGEM</Text>
            <Text style={styles.brandName}>CASA FORTE</Text>
            <Text style={styles.brandSuffix}>TURISMO</Text>
          </View>

          <View style={styles.copyBlock}>
            <Text style={styles.title}>Tudo da sua viagem em um so lugar.</Text>
            <Text style={styles.subtitle}>
              Organizacao, seguranca e tranquilidade em cada etapa da sua jornada.
            </Text>
          </View>

          <View style={styles.bottomBlock}>
            {showCredentials ? (
              <View style={styles.credentialsBlock}>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onChangeText={(value) => {
                    setUsername(value);
                    setState(initialAsyncState);
                  }}
                  placeholder="E-mail"
                  placeholderTextColor="rgba(51, 9, 8, 0.46)"
                  returnKeyType="next"
                  style={styles.input}
                  textContentType="emailAddress"
                  value={username}
                />
                <TextInput
                  autoCapitalize="none"
                  onChangeText={(value) => {
                    setPassword(value);
                    setState(initialAsyncState);
                  }}
                  onSubmitEditing={handleSignIn}
                  placeholder="Senha"
                  placeholderTextColor="rgba(51, 9, 8, 0.46)"
                  returnKeyType="go"
                  secureTextEntry
                  style={styles.input}
                  textContentType="password"
                  value={password}
                />
              </View>
            ) : null}

            {state.error ? <Text style={styles.feedbackText}>{state.error}</Text> : null}
            {state.message ? <Text style={styles.feedbackText}>{state.message}</Text> : null}

            <AuthButton
              disabled={showCredentials ? !canSubmit : false}
              label={state.isLoading ? "Entrando..." : "Entrar"}
              onPress={handleSignIn}
            />
            <AuthButton label="Criar conta" onPress={handleCreateAccount} variant="secondary" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1
  },
  lightVeil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 248, 239, 0.36)"
  },
  keyboardView: {
    flex: 1
  },
  scrollView: {
    flex: 1
  },
  scrollContent: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "space-between",
    minHeight: "100%",
    paddingBottom: 28,
    paddingHorizontal: 28,
    paddingTop: 34
  },
  brandBlock: {
    alignItems: "center",
    width: "100%"
  },
  brandSymbol: {
    height: 64,
    width: 86
  },
  brandKicker: {
    color: colors.wine,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
    marginTop: 6
  },
  brandName: {
    color: colors.wine,
    fontSize: 27,
    fontWeight: "600",
    lineHeight: 33,
    textAlign: "center"
  },
  brandSuffix: {
    color: colors.wine,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    textAlign: "center"
  },
  copyBlock: {
    alignItems: "center",
    marginBottom: 16,
    width: "100%"
  },
  title: {
    color: colors.wine,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34,
    maxWidth: 292,
    textAlign: "center"
  },
  subtitle: {
    color: colors.wine,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17,
    marginTop: 18,
    maxWidth: 244,
    textAlign: "center"
  },
  bottomBlock: {
    alignSelf: "center",
    gap: 10,
    maxWidth: 390,
    width: "100%"
  },
  credentialsBlock: {
    gap: 10
  },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderColor: "rgba(51, 9, 8, 0.18)",
    borderRadius: 28,
    borderWidth: 1,
    color: colors.wine,
    fontSize: 15,
    minHeight: 52,
    paddingHorizontal: 18
  },
  feedbackText: {
    color: colors.wine,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
    textAlign: "center"
  },
  authButton: {
    alignItems: "center",
    borderRadius: 28,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 18,
    width: "100%"
  },
  primaryButton: {
    backgroundColor: colors.burgundy,
    borderColor: "rgba(187, 163, 116, 0.72)"
  },
  secondaryButton: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderColor: colors.gold
  },
  pressedButton: {
    opacity: 0.84,
    transform: [{ scale: 0.99 }]
  },
  disabledButton: {
    opacity: 0.48
  },
  authButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  secondaryButtonText: {
    color: colors.white,
    fontWeight: "800"
  }
});
