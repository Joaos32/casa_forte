type ErrorPresentationOptions = {
  fallback?: string;
};

type ErrorLike = {
  code?: unknown;
  message?: unknown;
  name?: unknown;
  response?: {
    status?: number;
    data?: {
      error?: string | { message?: string };
      message?: string;
    };
  };
};

const defaultFallback = "Nao foi possivel concluir a acao agora. Tente novamente em instantes.";

const messagesByCode: Record<string, string> = {
  CodeMismatchException: "Codigo de confirmacao invalido.",
  ExpiredCodeException: "Codigo expirado. Solicite um novo codigo.",
  ForbiddenException: "Voce nao tem permissao para realizar esta acao.",
  InvalidParameterException: "Dados invalidos. Revise as informacoes e tente novamente.",
  LimitExceededException: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
  NetworkError: "Nao foi possivel conectar. Verifique sua internet e tente novamente.",
  NotAuthorizedException: "E-mail ou senha invalidos. Confira os dados e tente novamente.",
  PasswordResetRequiredException: "E necessario redefinir sua senha antes de entrar.",
  TooManyRequestsException: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
  UserAlreadyAuthenticatedException: "Voce ja esta conectado.",
  UserNotConfirmedException: "Seu cadastro ainda nao foi confirmado. Verifique seu e-mail ou fale com a Casa Forte.",
  UserNotFoundException: "E-mail ou senha invalidos. Confira os dados e tente novamente."
};

const messageRules: Array<{ pattern: RegExp; message: string }> = [
  {
    pattern: /incorrect username or password|user does not exist|not authorized/i,
    message: "E-mail ou senha invalidos. Confira os dados e tente novamente."
  },
  {
    pattern: /network error|network request failed|timeout/i,
    message: "Nao foi possivel conectar. Verifique sua internet e tente novamente."
  },
  {
    pattern: /missing bearer token|invalid or expired token|token does not contain/i,
    message: "Sua sessao expirou. Entre novamente para continuar."
  },
  {
    pattern: /user does not have a supported role|user is not allowed/i,
    message: "Voce nao tem permissao para realizar esta acao."
  },
  {
    pattern: /trip not found/i,
    message: "Viagem nao encontrada."
  },
  {
    pattern: /document not found/i,
    message: "Documento nao encontrado."
  },
  {
    pattern: /flight not found/i,
    message: "Voo nao encontrado."
  },
  {
    pattern: /flight number is invalid/i,
    message: "Numero do voo invalido."
  },
  {
    pattern: /query parameter date/i,
    message: "A data do voo deve estar no formato AAAA-MM-DD."
  },
  {
    pattern: /flight provider is not configured/i,
    message: "Consulta de voos ainda nao configurada."
  },
  {
    pattern: /flight provider authentication failed/i,
    message: "Nao foi possivel autenticar no provedor de voos."
  },
  {
    pattern: /flight provider rate limit exceeded/i,
    message: "Limite de consultas de voo atingido. Tente novamente em instantes."
  },
  {
    pattern: /flight provider request failed/i,
    message: "Nao foi possivel consultar o status do voo agora."
  },
  {
    pattern: /airport search query is required/i,
    message: "Digite pelo menos 2 caracteres para buscar aeroportos."
  },
  {
    pattern: /locale is invalid/i,
    message: "Idioma da busca invalido."
  },
  {
    pattern: /limit is invalid/i,
    message: "Limite da busca invalido."
  },
  {
    pattern: /flight search provider is not configured/i,
    message: "Busca de voos ainda nao configurada."
  },
  {
    pattern: /flight search provider authentication failed/i,
    message: "Nao foi possivel autenticar no provedor de busca de voos."
  },
  {
    pattern: /flight search provider rate limit exceeded/i,
    message: "Limite de buscas de voo atingido. Tente novamente em instantes."
  },
  {
    pattern: /flight search provider request failed/i,
    message: "Nao foi possivel consultar aeroportos e companhias agora."
  },
  {
    pattern: /invalid query parameters|invalid request payload|request body/i,
    message: "Dados invalidos. Revise as informacoes e tente novamente."
  },
  {
    pattern: /some documents do not belong/i,
    message: "Alguns documentos nao pertencem a esta viagem."
  },
  {
    pattern: /could not load all documents/i,
    message: "Nao foi possivel carregar todos os documentos. Tente novamente."
  },
  {
    pattern: /trip changed while/i,
    message: "A viagem foi atualizada durante a operacao. Atualize os dados e tente novamente."
  },
  {
    pattern: /trip status .+ does not allow/i,
    message: "O status atual da viagem nao permite esta acao."
  },
  {
    pattern: /internal server error/i,
    message: defaultFallback
  }
];

const messagesByStatus: Record<number, string> = {
  400: "Dados invalidos. Revise as informacoes e tente novamente.",
  401: "Sua sessao expirou. Entre novamente para continuar.",
  403: "Voce nao tem permissao para realizar esta acao.",
  404: "Nao encontramos o recurso solicitado.",
  409: "Nao foi possivel salvar porque os dados mudaram. Atualize e tente novamente.",
  429: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente."
};

const getString = (value: unknown) => (typeof value === "string" ? value.trim() : undefined);

const getApiMessage = (caught: ErrorLike) => {
  const error = caught.response?.data?.error;

  if (typeof error === "string") {
    return error.trim();
  }

  return getString(error?.message) ?? getString(caught.response?.data?.message);
};

const translateMessage = (message: string) =>
  messageRules.find((rule) => rule.pattern.test(message))?.message;

const isLikelyPortugueseOrLocalMessage = (message: string) =>
  /[áàâãéêíóôõúç]/i.test(message) ||
  /\b(nao|não|voce|você|senha|email|e-mail|configure|dados|viagem|documento)\b/i.test(message);

export const getDisplayErrorMessage = (
  caught: unknown,
  options: ErrorPresentationOptions = {}
) => {
  const error = caught as ErrorLike;
  const code = getString(error.name) ?? getString(error.code);

  if (code && messagesByCode[code]) {
    return messagesByCode[code];
  }

  const rawMessage =
    getApiMessage(error) ??
    (caught instanceof Error ? caught.message.trim() : undefined) ??
    getString(error.message);

  if (rawMessage) {
    if (/an unknown error has occurred/i.test(rawMessage)) {
      return options.fallback ?? defaultFallback;
    }

    const translatedMessage = translateMessage(rawMessage);

    if (translatedMessage) {
      return translatedMessage;
    }
  }

  const status = error.response?.status;

  if (status) {
    return status >= 500 ? defaultFallback : messagesByStatus[status] ?? defaultFallback;
  }

  if (rawMessage && isLikelyPortugueseOrLocalMessage(rawMessage)) {
    return rawMessage;
  }

  return options.fallback ?? defaultFallback;
};
