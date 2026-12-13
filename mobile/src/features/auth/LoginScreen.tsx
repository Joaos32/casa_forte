import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Linking,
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
import { env } from "@config/env";
import { buildWhatsAppUrl } from "@features/support/whatsapp";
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
  wine: "#351B1A",
  burgundy: "#5A1B1A",
  gold: "#8C6B36",
  beige: "#F5F1EA",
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
    accessibilityLabel={label}
    accessibilityRole="button"
    accessibilityState={{ disabled: Boolean(disabled) }}
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.authButton,
      variant === "primary" ? styles.primaryButton : styles.secondaryButton,
      pressed && !disabled ? styles.pressedButton : undefined,
      disabled ? styles.disabledButton : undefined
    ]}
  >
    {label === "Validando..." ? (
      <View style={styles.loadingButtonContent}>
        <ActivityIndicator color={colors.white} size="small" />
        <Text style={styles.authButtonText}>{label}</Text>
      </View>
    ) : (
      <Text
        style={[
          styles.authButtonText,
          variant === "secondary" ? styles.secondaryButtonText : undefined
        ]}
      >
        {label}
      </Text>
    )}
  </Pressable>
);

export const LoginScreen = () => {
  const auth = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [state, setState] = useState<AsyncState>(initialAsyncState);

  const canSubmit = auth.mfaChallenge
    ? /^\d{6}$/.test(mfaCode.replace(/\s/g, "")) && !state.isLoading
    : username.trim().length > 0 && password.length > 0 && !state.isLoading;

  const handleSignIn = async () => {
    if (!canSubmit) {
      return;
    }

    setState({ isLoading: true });

    try {
      if (auth.mfaChallenge) {
        await auth.confirmMfaCode(mfaCode);
        setMfaCode("");
      } else {
        await auth.signIn(username.trim(), password);
        setPassword("");
      }
      setState(initialAsyncState);
    } catch (caught) {
      setState({
        isLoading: false,
        error: getDisplayErrorMessage(caught, {
          fallback: "Não foi possível entrar agora. Confira seu e-mail e senha e tente novamente."
        })
      });
    }
  };

  const handleAccessHelp = async () => {
    const url = buildWhatsAppUrl({
      phoneNumber: env.supportWhatsAppPhone,
      message: "Olá, preciso de ajuda para acessar o app Casa Forte."
    });

    try {
      await Linking.openURL(url);
    } catch {
      setState({
        isLoading: false,
        message: "Não foi possível abrir o atendimento. Fale com a equipe Casa Forte pelos canais habituais."
      });
    }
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
              Organização, segurança e tranquilidade em cada etapa da sua jornada.
            </Text>
          </View>

          <View style={styles.bottomBlock}>
            {!auth.mfaChallenge ? (
              <View style={styles.credentialsBlock}>
                <Text style={styles.fieldLabel}>E-mail</Text>
                <TextInput
                  accessibilityLabel="E-mail"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onChangeText={(value) => {
                    setUsername(value);
                    setState(initialAsyncState);
                  }}
                  placeholder="voce@exemplo.com"
                  placeholderTextColor="rgba(51, 9, 8, 0.46)"
                  returnKeyType="next"
                  style={styles.input}
                  textContentType="emailAddress"
                  value={username}
                />
                <Text style={styles.fieldLabel}>Senha</Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput
                    accessibilityLabel="Senha"
                    autoCapitalize="none"
                    autoComplete="current-password"
                    onChangeText={(value) => {
                      setPassword(value);
                      setState(initialAsyncState);
                    }}
                    onSubmitEditing={handleSignIn}
                    placeholder="Digite sua senha"
                    placeholderTextColor="rgba(51, 9, 8, 0.46)"
                    returnKeyType="go"
                    secureTextEntry={!isPasswordVisible}
                    style={[styles.input, styles.passwordInput]}
                    textContentType="password"
                    value={password}
                  />
                  <Pressable
                    accessibilityLabel={isPasswordVisible ? "Ocultar senha" : "Mostrar senha"}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isPasswordVisible }}
                    hitSlop={4}
                    onPress={() => setIsPasswordVisible((visible) => !visible)}
                    style={styles.passwordToggle}
                  >
                    <Text style={styles.passwordToggleText}>
                      {isPasswordVisible ? "Ocultar" : "Mostrar"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {auth.mfaChallenge ? (
              <View style={styles.mfaBlock}>
                <Text style={styles.mfaInstructions}>
                  {auth.mfaChallenge.setupUri
                    ? "Adicione esta conta ao seu aplicativo autenticador usando o segredo abaixo. Depois informe o código de seis dígitos."
                    : "Informe o código de seis dígitos exibido no seu aplicativo autenticador."}
                </Text>
                {auth.mfaChallenge.sharedSecret ? (
                  <Text selectable style={styles.mfaSecret}>
                    Segredo de configuração: {auth.mfaChallenge.sharedSecret}
                  </Text>
                ) : null}
                <TextInput
                  accessibilityLabel="Código do aplicativo autenticador"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="number-pad"
                  maxLength={6}
                  onChangeText={(value) => {
                    setMfaCode(value.replace(/\D/g, "").slice(0, 6));
                    setState(initialAsyncState);
                  }}
                  onSubmitEditing={handleSignIn}
                  placeholder="Código de seis dígitos"
                  placeholderTextColor="rgba(51, 9, 8, 0.46)"
                  returnKeyType="go"
                  style={styles.input}
                  textContentType="oneTimeCode"
                  value={mfaCode}
                />
              </View>
            ) : null}

            {state.error ? (
              <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.feedbackError}>
                {state.error}
              </Text>
            ) : null}
            {state.message ? (
              <Text accessibilityLiveRegion="polite" style={styles.feedbackText}>
                {state.message}
              </Text>
            ) : null}

            <AuthButton
              disabled={!canSubmit}
              label={
                state.isLoading
                  ? "Validando..."
                  : auth.mfaChallenge
                    ? "Confirmar código"
                    : "Entrar"
              }
              onPress={handleSignIn}
            />
            <Pressable
              accessibilityLabel="Ajuda para solicitar acesso ou recuperar a senha"
              accessibilityRole="button"
              hitSlop={4}
              onPress={() => {
                void handleAccessHelp();
              }}
              style={styles.accessHelpButton}
            >
              <Text style={styles.accessHelpText}>
                Precisa de acesso ou esqueceu a senha? Fale com a equipe
              </Text>
            </Pressable>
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
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 33,
    maxWidth: 310,
    textAlign: "center"
  },
  subtitle: {
    color: colors.wine,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 21,
    marginTop: 12,
    maxWidth: 290,
    textAlign: "center"
  },
  bottomBlock: {
    alignSelf: "center",
    backgroundColor: "rgba(255, 252, 247, 0.9)",
    borderColor: "rgba(228, 217, 207, 0.92)",
    borderRadius: 22,
    borderWidth: 1,
    gap: 10,
    maxWidth: 390,
    padding: 18,
    width: "100%"
  },
  credentialsBlock: {
    gap: 8
  },
  fieldLabel: {
    color: colors.wine,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 2
  },
  passwordInputWrap: {
    justifyContent: "center"
  },
  passwordInput: {
    paddingRight: 96
  },
  passwordToggle: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 8,
    position: "absolute",
    right: 10
  },
  passwordToggleText: {
    color: colors.burgundy,
    fontSize: 13,
    fontWeight: "700"
  },
  mfaBlock: {
    gap: 10
  },
  mfaInstructions: {
    color: colors.wine,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19
  },
  mfaSecret: {
    color: colors.burgundy,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19
  },
  input: {
    backgroundColor: colors.white,
    borderColor: "rgba(53, 27, 26, 0.18)",
    borderRadius: 16,
    borderWidth: 1,
    color: colors.wine,
    fontSize: 15,
    minHeight: 52,
    paddingHorizontal: 18
  },
  feedbackText: {
    color: colors.wine,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    textAlign: "center"
  },
  feedbackError: {
    backgroundColor: "rgba(255, 255, 255, 0.84)",
    borderColor: "rgba(146, 59, 53, 0.38)",
    borderRadius: 14,
    borderWidth: 1,
    color: "#7B2D28",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    padding: 12,
    textAlign: "center"
  },
  authButton: {
    alignItems: "center",
    borderRadius: 16,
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
  loadingButtonContent: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10
  },
  accessHelpButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  accessHelpText: {
    color: colors.wine,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    textAlign: "center",
    textDecorationLine: "underline"
  },
  secondaryButtonText: {
    color: colors.white,
    fontWeight: "800"
  }
});
