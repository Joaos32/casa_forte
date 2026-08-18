import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { createReadStream, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createHash, pbkdf2Sync, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

type Role = "CLIENT" | "SELLER" | "ADMIN";
type Mode = "client" | "seller" | "admin";
type TripStatus = "DRAFT" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "BLOCKED";
type DocumentStatus = "PENDING_UPLOAD" | "AVAILABLE" | "ARCHIVED";

type LocalUser = {
  userId: string;
  mode: Mode;
  role: Role;
  username: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  active: boolean;
  createdAt: string;
};

type LocalSession = {
  token: string;
  userId: string;
  expiresAt: number;
};

type LocalTrip = {
  tripId: string;
  title: string;
  destination: string;
  destinationImageKey?: string;
  imageKey?: string;
  imageUrl?: string;
  airportName?: string;
  airline?: string;
  boardingDate?: string;
  boardingTime?: string;
  flightNumber?: string;
  seat?: string;
  boardingGate?: string;
  flightStatus?: string;
  roomNumber?: string;
  floor?: string;
  hotelName?: string;
  checkInDate?: string;
  checkOutDate?: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  clientId: string;
  clientName?: string;
  sellerId?: string;
  createdAt: string;
  updatedAt: string;
};

type LocalDocument = {
  documentId: string;
  tripId: string;
  fileName: string;
  documentType: string;
  contentType: "application/pdf";
  sizeBytes: number;
  status: DocumentStatus;
  localPath?: string;
  createdAt: string;
  updatedAt: string;
  createdByUserId: string;
};

type LocalUpload = {
  uploadId: string;
  documentId: string;
  tripId: string;
  expiresAt: number;
};

type LocalDownload = {
  downloadId: string;
  documentId: string;
  expiresAt: number;
};

type LocalDb = {
  users: LocalUser[];
  sessions: LocalSession[];
  trips: LocalTrip[];
  documents: LocalDocument[];
  uploads: LocalUpload[];
  downloads: LocalDownload[];
};

type AuthenticatedRequest = {
  token: string;
  user: LocalUser;
};

const port = Number(process.env.LOCAL_API_PORT ?? 3333);
const dataDir = resolve(process.env.LOCAL_DATA_DIR ?? join(process.cwd(), "..", "local-data"));
const dbPath = join(dataDir, "db.json");
const uploadsDir = join(dataDir, "uploads");
const webDistDir = resolve(process.env.LOCAL_WEB_DIR ?? join(process.cwd(), "..", "..", "web", "dist"));
const sessionTtlMs = 7 * 24 * 60 * 60 * 1000;
const transientTokenTtlMs = 10 * 60 * 1000;

const roleToMode = (role: Role): Mode => role.toLowerCase() as Mode;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const hashPassword = (password: string, salt = randomBytes(16).toString("hex")) => ({
  hash: pbkdf2Sync(password, salt, 120_000, 32, "sha256").toString("hex"),
  salt
});

const verifyPassword = (password: string, user: LocalUser) => {
  const expected = Buffer.from(user.passwordHash, "hex");
  const actual = Buffer.from(hashPassword(password, user.passwordSalt).hash, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const publicUser = (user: LocalUser) => ({
  userId: user.userId,
  clientId: user.userId,
  username: user.username,
  email: user.email,
  role: user.role,
  mode: user.mode,
  active: user.active,
  createdAt: user.createdAt
});

const makeUser = (input: {
  userId: string;
  role: Role;
  username: string;
  email: string;
  password: string;
  createdAt?: string;
}): LocalUser => {
  const password = hashPassword(input.password);

  return {
    userId: input.userId,
    mode: roleToMode(input.role),
    role: input.role,
    username: input.username,
    email: normalizeEmail(input.email),
    passwordHash: password.hash,
    passwordSalt: password.salt,
    active: true,
    createdAt: input.createdAt ?? new Date().toISOString()
  };
};

const buildSeedDb = (): LocalDb => {
  const now = new Date().toISOString();

  return {
    users: [
      makeUser({
        userId: "c1",
        role: "CLIENT",
        username: "Maria Silva",
        email: "maria.silva@email.com",
        password: "CasaForte#2026",
        createdAt: "2026-01-01T00:00:00.000Z"
      }),
      makeUser({
        userId: "demo-client-test-web",
        role: "CLIENT",
        username: "Cliente Teste",
        email: "cliente.teste@example.com",
        password: "CasaForte#2026",
        createdAt: "2026-01-01T00:00:00.000Z"
      }),
      makeUser({
        userId: "admin-george",
        role: "ADMIN",
        username: "George Lira",
        email: "george.lira@casaforteturismo.com.br",
        password: "CasaForte#2026",
        createdAt: "2026-01-01T00:00:00.000Z"
      }),
      makeUser({
        userId: "seller-casa-forte",
        role: "SELLER",
        username: "Consultor Casa Forte",
        email: "vendedor@casaforteturismo.com.br",
        password: "CasaForte#2026",
        createdAt: "2026-01-01T00:00:00.000Z"
      })
    ],
    sessions: [],
    trips: [
      {
        tripId: "local-lisbon-2026",
        title: "Experiencia Lisboa Premium",
        destination: "Lisboa - Portugal",
        destinationImageKey: "lisbon",
        imageKey: "lisbon",
        airportName: "Aeroporto Internacional do Recife (REC)",
        airline: "TAP Air Portugal",
        boardingDate: "2026-07-10",
        boardingTime: "21:45",
        flightNumber: "TP012",
        seat: "12A",
        boardingGate: "08",
        flightStatus: "Confirmado",
        roomNumber: "804",
        floor: "8",
        hotelName: "Avenida Palace Lisboa",
        checkInDate: "2026-07-10",
        checkOutDate: "2026-07-20",
        startDate: "2026-07-10",
        endDate: "2026-07-20",
        status: "CONFIRMED",
        clientId: "c1",
        clientName: "Maria Silva",
        sellerId: "seller-casa-forte",
        createdAt: now,
        updatedAt: now
      }
    ],
    documents: [],
    uploads: [],
    downloads: []
  };
};

const ensureStorage = async () => {
  await mkdir(dataDir, { recursive: true });
  await mkdir(uploadsDir, { recursive: true });

  if (!existsSync(dbPath)) {
    await writeDb(buildSeedDb());
  }
};

const readDb = async (): Promise<LocalDb> => {
  await ensureStorage();
  const raw = await readFile(dbPath, "utf8");
  const parsed = JSON.parse(raw) as Partial<LocalDb>;

  return {
    users: parsed.users ?? [],
    sessions: parsed.sessions ?? [],
    trips: parsed.trips ?? [],
    documents: parsed.documents ?? [],
    uploads: parsed.uploads ?? [],
    downloads: parsed.downloads ?? []
  };
};

const writeDb = async (db: LocalDb) => {
  await mkdir(dirname(dbPath), { recursive: true });
  const tmpPath = `${dbPath}.${process.pid}.tmp`;
  await writeFile(tmpPath, JSON.stringify(db, null, 2));
  await rename(tmpPath, dbPath);
};

const readBodyBuffer = async (request: IncomingMessage) =>
  new Promise<Buffer>((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];

    request.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    request.on("end", () => resolveBody(Buffer.concat(chunks)));
    request.on("error", rejectBody);
  });

const readJsonBody = async <T>(request: IncomingMessage): Promise<T> => {
  const buffer = await readBodyBuffer(request);

  if (buffer.length === 0) {
    return {} as T;
  }

  return JSON.parse(buffer.toString("utf8")) as T;
};

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
  "access-control-allow-headers": "authorization,content-type",
  "access-control-max-age": "86400"
};

const sendJson = (response: ServerResponse, statusCode: number, data: unknown, requestId = randomUUID()) => {
  response.writeHead(statusCode, {
    ...corsHeaders,
    "content-type": "application/json"
  });
  response.end(JSON.stringify({ success: statusCode < 400, data, requestId }));
};

const sendError = (
  response: ServerResponse,
  statusCode: number,
  message: string,
  details?: unknown,
  requestId = randomUUID()
) => {
  response.writeHead(statusCode, {
    ...corsHeaders,
    "content-type": "application/json"
  });
  response.end(
    JSON.stringify({
      success: false,
      error: { message, details },
      requestId
    })
  );
};

const getHeader = (request: IncomingMessage, name: string) => {
  const value = request.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
};

const requireAuth = (request: IncomingMessage, db: LocalDb): AuthenticatedRequest => {
  const authorization = getHeader(request, "authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    throw Object.assign(new Error("Missing Bearer token"), { statusCode: 401 });
  }

  const now = Date.now();
  const session = db.sessions.find((candidate) => candidate.token === token && candidate.expiresAt > now);
  const user = session ? db.users.find((candidate) => candidate.userId === session.userId) : undefined;

  if (!session || !user?.active) {
    throw Object.assign(new Error("Invalid or expired token"), { statusCode: 401 });
  }

  return { token, user };
};

const requireRole = (user: LocalUser, role: Role) => {
  if (user.role !== role) {
    throw Object.assign(new Error(`Only ${role} users can perform this action`), { statusCode: 403 });
  }
};

const canAccessTrip = (user: LocalUser, trip: LocalTrip) => {
  if (user.role === "ADMIN") {
    return true;
  }

  if (user.role === "SELLER") {
    return trip.sellerId === user.userId;
  }

  return trip.clientId === user.userId;
};

const canManageTrip = (user: LocalUser, trip: LocalTrip) =>
  user.role === "ADMIN" || (user.role === "SELLER" && trip.sellerId === user.userId);

const inferImageKey = (trip: { destination?: string; title?: string }) => {
  const text = `${trip.destination ?? ""} ${trip.title ?? ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const rules: Array<{ key: string; terms: string[] }> = [
    { key: "lisbon", terms: ["lisboa", "lisbon", "portugal"] },
    { key: "rio-de-janeiro", terms: ["rio de janeiro", "rio -"] },
    { key: "gramado", terms: ["gramado", "serra gaucha"] },
    { key: "buenos-aires", terms: ["buenos aires", "argentina"] },
    { key: "rome", terms: ["roma", "rome", "italia", "italy"] },
    { key: "santiago", terms: ["santiago", "chile"] },
    { key: "paris", terms: ["paris", "franca", "france"] },
    { key: "cancun", terms: ["cancun", "mexico", "caribe"] },
    { key: "orlando", terms: ["orlando", "estados unidos", "florida", "usa"] }
  ];

  return rules.find((rule) => rule.terms.some((term) => text.includes(term)))?.key ?? "lisbon";
};

const getBaseUrl = (request: IncomingMessage) => {
  const configured = process.env.LOCAL_PUBLIC_BASE_URL?.replace(/\/+$/, "");

  if (configured) {
    return configured;
  }

  const host = getHeader(request, "host") ?? `127.0.0.1:${port}`;
  return `http://${host}`;
};

const sanitizePdfFileName = (fileName: string) => {
  const withoutPath = fileName.replaceAll("\\", "/").split("/").at(-1) ?? "documento.pdf";
  const clean = withoutPath.replace(/[^a-zA-Z0-9._ -]/g, "_").trim() || "documento.pdf";
  return clean.toLowerCase().endsWith(".pdf") ? clean : `${clean}.pdf`;
};

const handleAuthLogin = async (request: IncomingMessage, response: ServerResponse, db: LocalDb) => {
  const body = await readJsonBody<{ email?: string; username?: string; password?: string }>(request);
  const email = normalizeEmail(body.email ?? body.username ?? "");
  const password = body.password ?? "";
  const user = db.users.find((candidate) => candidate.email === email && candidate.active);

  if (!user || !verifyPassword(password, user)) {
    sendError(response, 401, "E-mail ou senha invalidos");
    return;
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + sessionTtlMs;

  db.sessions = db.sessions.filter((session) => session.expiresAt > Date.now());
  db.sessions.push({ token, userId: user.userId, expiresAt });
  await writeDb(db);

  sendJson(response, 200, {
    user: publicUser(user),
    accessToken: token,
    idToken: token,
    expiresAt
  });
};

const handleCreateUser = async (request: IncomingMessage, response: ServerResponse, db: LocalDb) => {
  const auth = requireAuth(request, db);
  requireRole(auth.user, "ADMIN");
  const body = await readJsonBody<{
    name?: string;
    username?: string;
    email?: string;
    password?: string;
    role?: Role;
  }>(request);
  const name = (body.name ?? body.username ?? "").trim();
  const email = normalizeEmail(body.email ?? "");
  const role = body.role;
  const password = body.password ?? "";

  if (!name || !email || !password || !role || !["CLIENT", "SELLER", "ADMIN"].includes(role)) {
    sendError(response, 400, "Informe nome, e-mail, senha e perfil valido");
    return;
  }

  if (db.users.some((user) => user.email === email)) {
    sendError(response, 409, "Usuario ja existe");
    return;
  }

  const user = makeUser({
    userId: randomUUID(),
    role,
    username: name,
    email,
    password
  });

  db.users.push(user);
  await writeDb(db);
  sendJson(response, 201, { user: publicUser(user) });
};

const handleListTrips = (request: IncomingMessage, response: ServerResponse, db: LocalDb) => {
  const auth = requireAuth(request, db);
  const trips = db.trips.filter((trip) => canAccessTrip(auth.user, trip));

  sendJson(response, 200, { trips });
};

const handleUpsertTrip = async (request: IncomingMessage, response: ServerResponse, db: LocalDb) => {
  const auth = requireAuth(request, db);

  if (auth.user.role !== "ADMIN" && auth.user.role !== "SELLER") {
    sendError(response, 403, "Usuario nao pode gerenciar viagens");
    return;
  }

  const body = await readJsonBody<Partial<LocalTrip>>(request);
  const destination = body.destination?.trim();
  const title = body.title?.trim() || (destination ? `Viagem para ${destination}` : "");
  const clientId = body.clientId?.trim();
  const startDate = body.startDate?.trim();
  const endDate = body.endDate?.trim();
  const status = body.status ?? "DRAFT";

  if (!destination || !title || !clientId || !startDate || !endDate) {
    sendError(response, 400, "Informe destino, titulo, cliente, inicio e fim");
    return;
  }

  const tripId = body.tripId || randomUUID();
  const existingIndex = db.trips.findIndex((trip) => trip.tripId === tripId);
  const existingTrip = existingIndex >= 0 ? db.trips[existingIndex] : undefined;

  if (existingTrip && !canManageTrip(auth.user, existingTrip)) {
    sendError(response, 403, "Usuario nao pode alterar esta viagem");
    return;
  }

  const now = new Date().toISOString();
  const imageKey = body.destinationImageKey ?? body.imageKey ?? existingTrip?.imageKey ?? inferImageKey({ destination, title });
  const sellerId = auth.user.role === "SELLER" ? auth.user.userId : body.sellerId ?? existingTrip?.sellerId;
  const trip: LocalTrip = {
    ...existingTrip,
    ...body,
    tripId,
    title,
    destination,
    destinationImageKey: imageKey,
    imageKey,
    startDate,
    endDate,
    status,
    clientId,
    clientName: body.clientName ?? existingTrip?.clientName,
    sellerId,
    createdAt: existingTrip?.createdAt ?? now,
    updatedAt: now
  };

  if (existingIndex >= 0) {
    db.trips[existingIndex] = trip;
  } else {
    db.trips.unshift(trip);
  }

  await writeDb(db);
  sendJson(response, existingTrip ? 200 : 201, { trip });
};

const getTripOr404 = (db: LocalDb, tripId: string) => {
  const trip = db.trips.find((candidate) => candidate.tripId === tripId);

  if (!trip) {
    throw Object.assign(new Error("Viagem nao encontrada"), { statusCode: 404 });
  }

  return trip;
};

const handleListDocuments = (request: IncomingMessage, response: ServerResponse, db: LocalDb, tripId: string) => {
  const auth = requireAuth(request, db);
  const trip = getTripOr404(db, tripId);

  if (!canAccessTrip(auth.user, trip)) {
    sendError(response, 403, "Usuario nao pode acessar esta viagem");
    return;
  }

  sendJson(response, 200, {
    documents: db.documents.filter((document) => document.tripId === tripId)
  });
};

const handleCreateUploadUrl = async (
  request: IncomingMessage,
  response: ServerResponse,
  db: LocalDb,
  tripId: string
) => {
  const auth = requireAuth(request, db);
  const trip = getTripOr404(db, tripId);

  if (!canManageTrip(auth.user, trip)) {
    sendError(response, 403, "Usuario nao pode gerenciar documentos desta viagem");
    return;
  }

  const body = await readJsonBody<{
    fileName?: string;
    documentType?: string;
    contentType?: string;
    sizeBytes?: number;
    status?: DocumentStatus;
  }>(request);

  if (!body.fileName || body.contentType !== "application/pdf") {
    sendError(response, 400, "Envie um PDF valido");
    return;
  }

  const now = new Date().toISOString();
  const documentId = randomUUID();
  const uploadId = randomUUID();
  const document: LocalDocument = {
    documentId,
    tripId,
    fileName: sanitizePdfFileName(body.fileName),
    documentType: body.documentType ?? "OTHER",
    contentType: "application/pdf",
    sizeBytes: body.sizeBytes ?? 0,
    status: body.status ?? "PENDING_UPLOAD",
    createdAt: now,
    updatedAt: now,
    createdByUserId: auth.user.userId
  };

  db.documents.unshift(document);
  db.uploads.push({
    uploadId,
    documentId,
    tripId,
    expiresAt: Date.now() + transientTokenTtlMs
  });
  await writeDb(db);

  sendJson(response, 201, {
    document,
    upload: {
      method: "PUT",
      url: `${getBaseUrl(request)}/uploads/${uploadId}`,
      expiresAt: new Date(Date.now() + transientTokenTtlMs).toISOString(),
      headers: {
        "content-type": "application/pdf"
      }
    }
  });
};

const handleUpload = async (request: IncomingMessage, response: ServerResponse, db: LocalDb, uploadId: string) => {
  const upload = db.uploads.find((candidate) => candidate.uploadId === uploadId && candidate.expiresAt > Date.now());

  if (!upload) {
    sendError(response, 404, "Upload expirado ou invalido");
    return;
  }

  const document = db.documents.find((candidate) => candidate.documentId === upload.documentId);

  if (!document) {
    sendError(response, 404, "Documento nao encontrado");
    return;
  }

  const buffer = await readBodyBuffer(request);
  const localPath = join(uploadsDir, `${document.documentId}.pdf`);

  await writeFile(localPath, buffer);
  document.localPath = localPath;
  document.sizeBytes = buffer.length;
  document.updatedAt = new Date().toISOString();
  db.uploads = db.uploads.filter((candidate) => candidate.uploadId !== uploadId);
  await writeDb(db);
  sendJson(response, 200, { document });
};

const handleCreateDownloadUrl = async (
  request: IncomingMessage,
  response: ServerResponse,
  db: LocalDb,
  tripId: string,
  documentId: string
) => {
  const auth = requireAuth(request, db);
  const trip = getTripOr404(db, tripId);

  if (!canAccessTrip(auth.user, trip)) {
    sendError(response, 403, "Usuario nao pode acessar esta viagem");
    return;
  }

  const document = db.documents.find((candidate) => candidate.tripId === tripId && candidate.documentId === documentId);

  if (!document) {
    sendError(response, 404, "Documento nao encontrado");
    return;
  }

  const downloadId = randomUUID();
  const expiresAt = Date.now() + transientTokenTtlMs;
  db.downloads.push({ downloadId, documentId, expiresAt });
  await writeDb(db);

  sendJson(response, 200, {
    document,
    download: {
      method: "GET",
      url: `${getBaseUrl(request)}/downloads/${downloadId}`,
      expiresAt: new Date(expiresAt).toISOString()
    }
  });
};

const handleDownload = async (_request: IncomingMessage, response: ServerResponse, db: LocalDb, downloadId: string) => {
  const download = db.downloads.find(
    (candidate) => candidate.downloadId === downloadId && candidate.expiresAt > Date.now()
  );
  const document = download
    ? db.documents.find((candidate) => candidate.documentId === download.documentId)
    : undefined;

  if (!download || !document?.localPath || !existsSync(document.localPath)) {
    sendError(response, 404, "Download expirado ou documento nao encontrado");
    return;
  }

  response.writeHead(200, {
    ...corsHeaders,
    "content-type": document.contentType,
    "content-disposition": `attachment; filename="${document.fileName.replaceAll("\"", "_")}"`
  });
  createReadStream(document.localPath).pipe(response);
};

const handleDeleteDocument = async (
  request: IncomingMessage,
  response: ServerResponse,
  db: LocalDb,
  tripId: string,
  documentId: string
) => {
  const auth = requireAuth(request, db);
  const trip = getTripOr404(db, tripId);

  if (!canManageTrip(auth.user, trip)) {
    sendError(response, 403, "Usuario nao pode excluir documentos desta viagem");
    return;
  }

  const document = db.documents.find((candidate) => candidate.tripId === tripId && candidate.documentId === documentId);

  if (!document) {
    sendError(response, 404, "Documento nao encontrado");
    return;
  }

  db.documents = db.documents.filter((candidate) => candidate.documentId !== documentId);
  db.uploads = db.uploads.filter((candidate) => candidate.documentId !== documentId);
  db.downloads = db.downloads.filter((candidate) => candidate.documentId !== documentId);
  await writeDb(db);

  if (document.localPath && existsSync(document.localPath)) {
    await unlink(document.localPath);
  }

  sendJson(response, 200, { documentId });
};

const notFound = (response: ServerResponse) => sendError(response, 404, "Rota nao encontrada");

const contentTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

const getContentType = (filePath: string) => {
  const extension = filePath.match(/\.[a-z0-9]+$/i)?.[0]?.toLowerCase() ?? "";
  return contentTypes[extension] ?? "application/octet-stream";
};

const serveStaticWeb = async (url: URL, response: ServerResponse) => {
  let filePath = resolve(webDistDir, `.${decodeURIComponent(url.pathname)}`);

  if (!filePath.startsWith(webDistDir)) {
    notFound(response);
    return;
  }

  try {
    const fileStat = existsSync(filePath) ? await stat(filePath) : null;

    if (!fileStat || fileStat.isDirectory()) {
      filePath = join(webDistDir, "index.html");
    }

    const file = await readFile(filePath);
    response.writeHead(200, {
      ...corsHeaders,
      "content-type": getContentType(filePath)
    });
    response.end(file);
  } catch {
    notFound(response);
  }
};

const server = createServer(async (request, response) => {
  const requestId = randomUUID();

  try {
    if (request.method === "OPTIONS") {
      response.writeHead(204, corsHeaders);
      response.end();
      return;
    }

    const url = new URL(request.url ?? "/", `http://${getHeader(request, "host") ?? "localhost"}`);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const db = await readDb();

    if (request.method === "GET" && url.pathname === "/health") {
      sendJson(response, 200, { status: "ok", dataDir });
      return;
    }

    if (request.method === "POST" && url.pathname === "/auth/login") {
      await handleAuthLogin(request, response, db);
      return;
    }

    if (request.method === "POST" && url.pathname === "/users") {
      await handleCreateUser(request, response, db);
      return;
    }

    if (request.method === "GET" && url.pathname === "/trips") {
      handleListTrips(request, response, db);
      return;
    }

    if (request.method === "POST" && url.pathname === "/trips") {
      await handleUpsertTrip(request, response, db);
      return;
    }

    if (request.method === "GET" && pathParts[0] === "trips" && pathParts[2] === "documents" && pathParts.length === 3) {
      handleListDocuments(request, response, db, pathParts[1]);
      return;
    }

    if (
      request.method === "POST" &&
      pathParts[0] === "trips" &&
      pathParts[2] === "documents" &&
      pathParts[3] === "upload-url" &&
      pathParts.length === 4
    ) {
      await handleCreateUploadUrl(request, response, db, pathParts[1]);
      return;
    }

    if (
      request.method === "POST" &&
      pathParts[0] === "trips" &&
      pathParts[2] === "documents" &&
      pathParts[4] === "download-url" &&
      pathParts.length === 5
    ) {
      await handleCreateDownloadUrl(request, response, db, pathParts[1], pathParts[3]);
      return;
    }

    if (
      request.method === "DELETE" &&
      pathParts[0] === "trips" &&
      pathParts[2] === "documents" &&
      pathParts.length === 4
    ) {
      await handleDeleteDocument(request, response, db, pathParts[1], pathParts[3]);
      return;
    }

    if (request.method === "PUT" && pathParts[0] === "uploads" && pathParts.length === 2) {
      await handleUpload(request, response, db, pathParts[1]);
      return;
    }

    if (request.method === "GET" && pathParts[0] === "downloads" && pathParts.length === 2) {
      await handleDownload(request, response, db, pathParts[1]);
      return;
    }

    if (request.method === "GET") {
      await serveStaticWeb(url, response);
      return;
    }

    notFound(response);
  } catch (error) {
    const statusCode =
      typeof error === "object" && error !== null && "statusCode" in error
        ? Number(error.statusCode)
        : 500;
    const message = error instanceof Error ? error.message : "Erro interno";

    if (statusCode >= 500) {
      console.error(error);
    }

    sendError(response, Number.isFinite(statusCode) ? statusCode : 500, message, undefined, requestId);
  }
});

await ensureStorage();
server.listen(port, "0.0.0.0", () => {
  const fingerprint = createHash("sha256").update(dbPath).digest("hex").slice(0, 8);
  console.log(`Casa Forte local API running on http://0.0.0.0:${port}`);
  console.log(`Data directory: ${dataDir} (${fingerprint})`);
});
