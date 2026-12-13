import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  View
} from "react-native";
import { adminApi, tripStatusOptions, type AdminClient, type AdminSeller } from "./adminApi";
import type { Trip, TripStatus } from "@features/trips/types";

type AdminTab = "home" | "clients" | "trips";
type TripForm = {
  tripId?: string;
  title: string;
  destination: string;
  clientId: string;
  sellerId: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
};

const emptyTripForm = (): TripForm => ({
  title: "",
  destination: "",
  clientId: "",
  sellerId: "",
  startDate: "",
  endDate: "",
  status: "DRAFT"
});

const formatTripDate = (value?: string) => {
  if (!value) return "Data a confirmar";
  const parts = value.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
};

const getApiError = (error: unknown, fallback: string) =>
  typeof error === "object" && error !== null && "response" in error
    ? String((error as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message ?? fallback)
    : error instanceof Error ? error.message : fallback;

export const AdminHomeScreen = ({ username, onSignOut }: { username?: string; onSignOut: () => void }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>("home");
  const [clients, setClients] = useState<AdminClient[]>([]);
  const [sellers, setSellers] = useState<AdminSeller[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clientFormOpen, setClientFormOpen] = useState(false);
  const [clientForm, setClientForm] = useState({ name: "", email: "" });
  const [sendingClientId, setSendingClientId] = useState<string | null>(null);
  const [tripFormOpen, setTripFormOpen] = useState(false);
  const [tripForm, setTripForm] = useState<TripForm>(emptyTripForm);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [nextClients, nextSellers, nextTrips] = await Promise.all([
        adminApi.listClients(),
        adminApi.listSellers(),
        adminApi.listTrips()
      ]);
      setClients(nextClients);
      setSellers(nextSellers);
      setTrips(nextTrips);
    } catch (caughtError) {
      setError(getApiError(caughtError, "Não foi possível carregar os dados administrativos."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const clientsWithTripCount = useMemo(() => {
    const tripCountByClient = new Map<string, number>();
    trips.forEach((trip) => {
      tripCountByClient.set(trip.clientId, (tripCountByClient.get(trip.clientId) ?? 0) + 1);
    });
    return clients.map((client) => ({
      ...client,
      tripCount: tripCountByClient.get(client.clientId) ?? 0
    }));
  }, [clients, trips]);
  const assignableClients = useMemo(() => clients.filter((client) => client.active), [clients]);

  const openNewTrip = () => {
    setTripForm(emptyTripForm());
    setTripFormOpen(true);
    setError("");
  };

  const openEditTrip = (trip: Trip) => {
    setTripForm({
      tripId: trip.tripId,
      title: trip.title ?? "",
      destination: trip.destination ?? "",
      clientId: trip.clientId,
      sellerId: trip.sellerId ?? "",
      startDate: trip.startDate ?? "",
      endDate: trip.endDate ?? "",
      status: trip.status
    });
    setTripFormOpen(true);
    setError("");
  };

  const saveClient = async () => {
    const name = clientForm.name.trim();
    const email = clientForm.email.trim().toLowerCase();
    if (!name || !email) {
      setError("Preencha nome e e-mail do cliente.");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await adminApi.createClient({ name, email });
      setClientForm({ name: "", email: "" });
      setClientFormOpen(false);
      setNotice("Cliente cadastrado. Enviamos um e-mail para ele definir a própria senha.");
      await refresh();
    } catch (caughtError) {
      setError(getApiError(caughtError, "Não foi possível cadastrar o cliente."));
    } finally {
      setIsSaving(false);
    }
  };

  const resendInvitation = async (client: AdminClient) => {
    if (sendingClientId) return;
    setSendingClientId(client.userId);
    setError("");
    setNotice("");
    try {
      await adminApi.resendActivationEmail(client.userId);
      setNotice(`Convite reenviado para ${client.email}.`);
    } catch (caughtError) {
      setError(getApiError(caughtError, "Não foi possível reenviar o convite."));
    } finally {
      setSendingClientId(null);
    }
  };

  const saveTrip = async () => {
    const client = assignableClients.find((item) => item.clientId === tripForm.clientId);
    if (!tripForm.title.trim() || !tripForm.destination.trim() || !tripForm.startDate || !tripForm.endDate || !client) {
      setError("Informe título, destino, datas e selecione um cliente cadastrado.");
      return;
    }
    if (tripForm.endDate < tripForm.startDate) {
      setError("A data final deve ser igual ou posterior à data inicial.");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await adminApi.saveTrip({
        ...(tripForm.tripId ? { tripId: tripForm.tripId } : {}),
        title: tripForm.title.trim(),
        destination: tripForm.destination.trim(),
        clientId: client.clientId,
        ...(tripForm.sellerId ? { sellerId: tripForm.sellerId } : {}),
        clientName: client.username,
        startDate: tripForm.startDate,
        endDate: tripForm.endDate,
        status: tripForm.status
      });
      setTripFormOpen(false);
      setTripForm(emptyTripForm());
      setNotice(tripForm.tripId ? "Viagem atualizada com sucesso." : "Viagem cadastrada com sucesso.");
      await refresh();
    } catch (caughtError) {
      setError(getApiError(caughtError, "Não foi possível salvar a viagem."));
    } finally {
      setIsSaving(false);
    }
  };

  const setTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setNotice("");
    setError("");
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.kicker}>CASA FORTE · ADMINISTRAÇÃO</Text>
          <Text style={styles.title}>Olá, {username?.trim() || "administrador"}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => Alert.alert("Sair", "Deseja sair do painel?", [
          { text: "Cancelar", style: "cancel" },
          { text: "Sair", style: "destructive", onPress: onSignOut }
        ])} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Sair</Text>
        </Pressable>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {([
          ["home", "Visão geral"],
          ["clients", "Clientes"],
          ["trips", "Viagens"]
        ] as const).map(([tab, label]) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === tab }}
            key={tab}
            onPress={() => setTab(tab)}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {error ? (
          <View accessibilityRole="alert" style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retryButton}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : null}
        {notice ? <Text accessibilityRole="alert" style={styles.successCard}>{notice}</Text> : null}

        {activeTab === "home" ? (
          <>
            <Text style={styles.sectionTitle}>Resumo da operação</Text>
            <View style={styles.statsRow}>
              <View style={styles.statCard}><Text style={styles.statValue}>{isLoading ? "—" : clients.length}</Text><Text style={styles.statLabel}>Clientes</Text></View>
              <View style={styles.statCard}><Text style={styles.statValue}>{isLoading ? "—" : trips.length}</Text><Text style={styles.statLabel}>Viagens</Text></View>
              <View style={styles.statCard}><Text style={styles.statValue}>{isLoading ? "—" : trips.filter((trip) => trip.status === "IN_PROGRESS").length}</Text><Text style={styles.statLabel}>Em viagem</Text></View>
            </View>
            <Text style={styles.sectionTitle}>Acessos rápidos</Text>
            <View style={styles.actionRow}>
              <Pressable accessibilityRole="button" onPress={() => { setTab("clients"); setClientFormOpen(true); }} style={styles.actionCard}>
                <Text style={styles.actionTitle}>Novo cliente</Text>
                <Text style={styles.actionCaption}>Criar conta e liberar acesso</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { setTab("trips"); openNewTrip(); }} style={styles.actionCard}>
                <Text style={styles.actionTitle}>Nova viagem</Text>
                <Text style={styles.actionCaption}>Vincular a um cliente</Text>
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>Próximas viagens</Text>
            {isLoading ? <LoadingState label="Carregando viagens..." /> : null}
            {!isLoading && trips.length === 0 ? <EmptyState label="Ainda não há viagens cadastradas." /> : null}
            {[...trips].sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? "")).slice(0, 5).map((trip) => (
              <TripCard key={trip.tripId} trip={trip} onEdit={() => { setTab("trips"); openEditTrip(trip); }} />
            ))}
          </>
        ) : null}

        {activeTab === "clients" ? (
          <>
            <View style={styles.sectionHeader}>
              <View><Text style={styles.sectionTitle}>Clientes</Text><Text style={styles.sectionCaption}>{clients.length} contas cadastradas</Text></View>
              <Pressable accessibilityRole="button" onPress={() => { setClientFormOpen((open) => { if (open) setClientForm({ name: "", email: "" }); return !open; }); setError(""); }} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>{clientFormOpen ? "Fechar" : "Novo cliente"}</Text>
              </Pressable>
            </View>
            {clientFormOpen ? (
              <View style={styles.formCard}>
                <Text style={styles.formTitle}>Cadastrar cliente</Text>
                <LabeledInput label="Nome" value={clientForm.name} onChangeText={(name) => setClientForm((current) => ({ ...current, name }))} />
                <LabeledInput label="E-mail" keyboardType="email-address" autoCapitalize="none" value={clientForm.email} onChangeText={(email) => setClientForm((current) => ({ ...current, email }))} />
                <Text style={styles.helperText}>O cliente receberá um e-mail para definir a própria senha e acessar o app ou o portal.</Text>
                <FormButtons onCancel={() => { setClientFormOpen(false); setClientForm({ name: "", email: "" }); }} onSave={() => void saveClient()} isSaving={isSaving} saveLabel="Cadastrar e enviar convite" />
              </View>
            ) : null}
            {isLoading ? <LoadingState label="Carregando clientes..." /> : null}
            {!isLoading && !error && clients.length === 0 ? <EmptyState label="Nenhum cliente cadastrado." /> : null}
            {clientsWithTripCount.map((client) => (
              <View key={client.userId} style={styles.clientCard}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{client.username.charAt(0).toUpperCase()}</Text></View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{client.username}</Text>
                  <Text style={styles.cardCaption}>{client.email}</Text>
                  <Text style={styles.clientMeta}>{client.tripCount} {client.tripCount === 1 ? "viagem" : "viagens"} · {client.active ? "Ativo" : "Inativo"}</Text>
                  {client.passwordSetupRequired ? <Text style={styles.helperText}>Aguardando definição de senha</Text> : null}
                  {client.passwordSetupRequired && client.active ? (
                    <Pressable accessibilityRole="button" accessibilityState={{ disabled: sendingClientId !== null }} disabled={sendingClientId !== null} onPress={() => void resendInvitation(client)} style={styles.primaryButton}>
                      <Text style={styles.primaryButtonText}>{sendingClientId === client.userId ? "Enviando..." : "Reenviar e-mail de ativação"}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}
          </>
        ) : null}

        {activeTab === "trips" ? (
          <>
            <View style={styles.sectionHeader}>
              <View><Text style={styles.sectionTitle}>Viagens</Text><Text style={styles.sectionCaption}>{trips.length} viagens cadastradas</Text></View>
              <Pressable accessibilityRole="button" onPress={openNewTrip} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>Nova viagem</Text>
              </Pressable>
            </View>
            {tripFormOpen ? (
              <View style={styles.formCard}>
                <Text style={styles.formTitle}>{tripForm.tripId ? "Editar viagem" : "Cadastrar viagem"}</Text>
                <LabeledInput label="Título" value={tripForm.title} onChangeText={(title) => setTripForm((current) => ({ ...current, title }))} />
                <LabeledInput label="Destino" value={tripForm.destination} onChangeText={(destination) => setTripForm((current) => ({ ...current, destination }))} />
                <Text style={styles.inputLabel}>Cliente vinculado</Text>
                {assignableClients.length === 0 ? (
                  <View style={styles.inlineNotice}>
                    <Text style={styles.inlineNoticeText}>Não há clientes ativos disponíveis para vincular a uma viagem.</Text>
                    <Pressable accessibilityRole="button" onPress={() => { setActiveTab("clients"); setClientFormOpen(true); }}><Text style={styles.inlineLink}>Cadastrar cliente</Text></Pressable>
                  </View>
                ) : (
                  <View style={styles.clientChoices}>
                    {assignableClients.map((client) => (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ selected: tripForm.clientId === client.clientId }}
                        key={client.clientId}
                        onPress={() => setTripForm((current) => ({ ...current, clientId: client.clientId }))}
                        style={[styles.clientChoice, tripForm.clientId === client.clientId && styles.clientChoiceSelected]}
                      >
                        <Text style={[styles.clientChoiceText, tripForm.clientId === client.clientId && styles.clientChoiceTextSelected]}>{client.username}</Text>
                        <Text style={[styles.clientChoiceEmail, tripForm.clientId === client.clientId && styles.clientChoiceTextSelected]}>{client.email}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                <Text style={styles.inputLabel}>Vendedor responsável</Text>
                <View style={styles.clientChoices}>
                  {(!tripForm.tripId || !tripForm.sellerId) ? (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected: !tripForm.sellerId }}
                      onPress={() => setTripForm((current) => ({ ...current, sellerId: "" }))}
                      style={[styles.clientChoice, !tripForm.sellerId && styles.clientChoiceSelected]}
                    >
                      <Text style={[styles.clientChoiceText, !tripForm.sellerId && styles.clientChoiceTextSelected]}>Sem vendedor atribuído</Text>
                      <Text style={[styles.clientChoiceEmail, !tripForm.sellerId && styles.clientChoiceTextSelected]}>A viagem não fará parte de uma carteira de vendedor.</Text>
                    </Pressable>
                  ) : null}
                  {sellers.map((seller) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected: tripForm.sellerId === seller.userId }}
                      key={seller.userId}
                      onPress={() => setTripForm((current) => ({ ...current, sellerId: seller.userId }))}
                      style={[styles.clientChoice, tripForm.sellerId === seller.userId && styles.clientChoiceSelected]}
                    >
                      <Text style={[styles.clientChoiceText, tripForm.sellerId === seller.userId && styles.clientChoiceTextSelected]}>{seller.username}</Text>
                      <Text style={[styles.clientChoiceEmail, tripForm.sellerId === seller.userId && styles.clientChoiceTextSelected]}>{seller.email}</Text>
                    </Pressable>
                  ))}
                  {sellers.length === 0 ? <Text style={styles.helperText}>Não há vendedores cadastrados. Você pode deixar a viagem sem vendedor atribuído.</Text> : null}
                </View>
                <View style={styles.dateRow}>
                  <LabeledInput label="Início (AAAA-MM-DD)" value={tripForm.startDate} onChangeText={(startDate) => setTripForm((current) => ({ ...current, startDate }))} />
                  <LabeledInput label="Fim (AAAA-MM-DD)" value={tripForm.endDate} onChangeText={(endDate) => setTripForm((current) => ({ ...current, endDate }))} />
                </View>
                <Text style={styles.inputLabel}>Status</Text>
                <View style={styles.statusChoices}>
                  {tripStatusOptions.map((status) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected: tripForm.status === status.value }}
                      key={status.value}
                      onPress={() => setTripForm((current) => ({ ...current, status: status.value }))}
                      style={[styles.statusChoice, tripForm.status === status.value && styles.statusChoiceSelected]}
                    >
                      <Text style={[styles.statusChoiceText, tripForm.status === status.value && styles.statusChoiceTextSelected]}>{status.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <FormButtons onCancel={() => setTripFormOpen(false)} onSave={() => void saveTrip()} isSaving={isSaving} saveLabel={tripForm.tripId ? "Salvar alterações" : "Cadastrar viagem"} disabled={assignableClients.length === 0} />
              </View>
            ) : null}
            {isLoading ? <LoadingState label="Carregando viagens..." /> : null}
            {!isLoading && !error && trips.length === 0 ? <EmptyState label="Nenhuma viagem cadastrada." /> : null}
            {[...trips].sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? "")).map((trip) => (
              <TripCard key={trip.tripId} trip={trip} onEdit={() => openEditTrip(trip)} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

export const SellerAccessScreen = ({ username, onSignOut }: { username?: string; onSignOut: () => void }) => (
  <View style={styles.screen}>
    <View style={styles.header}><View style={styles.headerText}><Text style={styles.kicker}>CASA FORTE · ACESSO WEB</Text><Text style={styles.title}>Olá, {username?.trim() || "vendedor"}</Text></View></View>
    <View style={styles.sellerNotice}>
      <Text style={styles.sectionTitle}>Use o painel web</Text>
      <Text style={styles.sectionCaption}>O app mobile está disponível para clientes e administradores. Vendedores devem acessar suas viagens pelo painel web.</Text>
      <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Sair</Text></Pressable>
    </View>
  </View>
);

const LoadingState = ({ label }: { label: string }) => (
  <View accessibilityRole="progressbar" style={styles.stateCard}><ActivityIndicator color="#5A1B1A" /><Text style={styles.stateText}>{label}</Text></View>
);

const EmptyState = ({ label }: { label: string }) => <Text style={styles.stateCard}>{label}</Text>;

const LabeledInput = ({
  label,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
  secureTextEntry
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: "default" | "email-address";
  autoCapitalize?: "none" | "sentences";
  secureTextEntry?: boolean;
}) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      accessibilityLabel={label}
      autoCapitalize={autoCapitalize ?? "sentences"}
      autoCorrect={false}
      keyboardType={keyboardType ?? "default"}
      onChangeText={onChangeText}
      secureTextEntry={secureTextEntry}
      style={styles.input}
      value={value}
    />
  </View>
);

const FormButtons = ({
  onCancel,
  onSave,
  isSaving,
  saveLabel,
  disabled = false
}: {
  onCancel: () => void;
  onSave: () => void;
  isSaving: boolean;
  saveLabel: string;
  disabled?: boolean;
}) => (
  <View style={styles.formActions}>
    <Pressable accessibilityRole="button" disabled={isSaving} onPress={onCancel} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Cancelar</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || isSaving }} disabled={disabled || isSaving} onPress={onSave} style={[styles.primaryButton, (disabled || isSaving) && styles.disabledButton]}>
      {isSaving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.primaryButtonText}>{saveLabel}</Text>}
    </Pressable>
  </View>
);

const TripCard = ({ trip, onEdit }: { trip: Trip; onEdit: () => void }) => {
  const statusLabel = tripStatusOptions.find((status) => status.value === trip.status)?.label ?? trip.status;
  return (
    <View style={styles.tripCard}>
      <View style={styles.tripCardTop}>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{trip.destination || "Destino a confirmar"}</Text>
          <Text style={styles.cardCaption}>{trip.title}</Text>
        </View>
        <Text style={styles.statusBadge}>{statusLabel}</Text>
      </View>
      <Text style={styles.tripClient}>{trip.clientName || trip.clientId}</Text>
      <Text style={styles.tripDate}>{formatTripDate(trip.startDate)} a {formatTripDate(trip.endDate)}</Text>
      <Pressable accessibilityRole="button" onPress={onEdit} style={styles.editButton}><Text style={styles.editButtonText}>Editar viagem</Text></Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { backgroundColor: "#F5F1EA", flex: 1 },
  header: { alignItems: "center", backgroundColor: "#FFFCF7", borderBottomColor: "#E4D9CF", borderBottomWidth: 1, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16 },
  headerText: { flex: 1, minWidth: 0 },
  kicker: { color: "#8C6B36", fontSize: 10, fontWeight: "800", letterSpacing: 1.2 },
  title: { color: "#2B211F", fontSize: 20, fontWeight: "900", marginTop: 5 },
  signOutButton: { backgroundColor: "#F5F1EA", borderRadius: 12, marginLeft: 10, paddingHorizontal: 14, paddingVertical: 10 },
  signOutText: { color: "#5A1B1A", fontSize: 13, fontWeight: "800" },
  tabs: { backgroundColor: "#FFFCF7", flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingVertical: 10 },
  tab: { alignItems: "center", borderRadius: 12, flex: 1, paddingHorizontal: 6, paddingVertical: 11 },
  activeTab: { backgroundColor: "#5A1B1A" },
  tabText: { color: "#635750", fontSize: 12, fontWeight: "800" },
  activeTabText: { color: "#FFFFFF" },
  content: { padding: 16, paddingBottom: 30 },
  sectionTitle: { color: "#2B211F", fontSize: 17, fontWeight: "900", marginBottom: 12 },
  sectionCaption: { color: "#635750", fontSize: 12, fontWeight: "600", lineHeight: 18 },
  statsRow: { flexDirection: "row", gap: 9, marginBottom: 24 },
  statCard: { backgroundColor: "#FFFCF7", borderColor: "#E4D9CF", borderRadius: 16, borderWidth: 1, flex: 1, minHeight: 86, padding: 13 },
  statValue: { color: "#5A1B1A", fontSize: 24, fontWeight: "900" },
  statLabel: { color: "#635750", fontSize: 11, fontWeight: "700", marginTop: 5 },
  actionRow: { flexDirection: "row", gap: 10, marginBottom: 24 },
  actionCard: { backgroundColor: "#5A1B1A", borderRadius: 16, flex: 1, minHeight: 100, padding: 14 },
  actionTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
  actionCaption: { color: "#F2DFD4", fontSize: 11, fontWeight: "600", lineHeight: 16, marginTop: 7 },
  sectionHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 14 },
  primaryButton: { alignItems: "center", backgroundColor: "#5A1B1A", borderRadius: 12, justifyContent: "center", minHeight: 42, paddingHorizontal: 14, paddingVertical: 10 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", textAlign: "center" },
  formCard: { backgroundColor: "#FFFCF7", borderColor: "#E4D9CF", borderRadius: 18, borderWidth: 1, marginBottom: 16, padding: 15 },
  formTitle: { color: "#2B211F", fontSize: 16, fontWeight: "900", marginBottom: 12 },
  inputGroup: { flex: 1, marginBottom: 12 },
  inputLabel: { color: "#635750", fontSize: 11, fontWeight: "800", marginBottom: 6 },
  input: { backgroundColor: "#FFFFFF", borderColor: "#E4D9CF", borderRadius: 11, borderWidth: 1, color: "#2B211F", fontSize: 14, minHeight: 45, paddingHorizontal: 12, paddingVertical: 10 },
  helperText: { color: "#635750", fontSize: 11, lineHeight: 16, marginBottom: 12, marginTop: -4 },
  formActions: { flexDirection: "row", gap: 9, justifyContent: "flex-end", marginTop: 4 },
  secondaryButton: { alignItems: "center", backgroundColor: "#F5F1EA", borderRadius: 12, justifyContent: "center", minHeight: 42, paddingHorizontal: 14 },
  secondaryButtonText: { color: "#5A1B1A", fontSize: 12, fontWeight: "800" },
  disabledButton: { opacity: 0.55 },
  clientCard: { alignItems: "center", backgroundColor: "#FFFCF7", borderColor: "#E4D9CF", borderRadius: 16, borderWidth: 1, flexDirection: "row", marginBottom: 10, padding: 13 },
  avatar: { alignItems: "center", backgroundColor: "#5A1B1A", borderRadius: 22, height: 44, justifyContent: "center", marginRight: 12, width: 44 },
  avatarText: { color: "#FFFFFF", fontSize: 17, fontWeight: "900" },
  cardBody: { flex: 1, minWidth: 0 },
  cardTitle: { color: "#2B211F", fontSize: 14, fontWeight: "900" },
  cardCaption: { color: "#635750", fontSize: 11, fontWeight: "600", marginTop: 3 },
  clientMeta: { color: "#5A1B1A", fontSize: 10, fontWeight: "800", marginTop: 6 },
  tripCard: { backgroundColor: "#FFFCF7", borderColor: "#E4D9CF", borderRadius: 16, borderWidth: 1, marginBottom: 10, padding: 14 },
  tripCardTop: { alignItems: "flex-start", flexDirection: "row", gap: 8, justifyContent: "space-between" },
  statusBadge: { backgroundColor: "#F5F1EA", borderRadius: 20, color: "#5A1B1A", fontSize: 9, fontWeight: "900", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 5 },
  tripClient: { color: "#2B211F", fontSize: 11, fontWeight: "800", marginTop: 10 },
  tripDate: { color: "#635750", fontSize: 11, fontWeight: "600", marginTop: 4 },
  editButton: { alignSelf: "flex-start", marginTop: 11, paddingVertical: 5 },
  editButtonText: { color: "#5A1B1A", fontSize: 11, fontWeight: "900" },
  stateCard: { alignItems: "center", backgroundColor: "#FFFCF7", borderColor: "#E4D9CF", borderRadius: 15, borderWidth: 1, color: "#635750", flexDirection: "row", gap: 9, justifyContent: "center", marginBottom: 10, padding: 17, textAlign: "center" },
  stateText: { color: "#635750", fontSize: 12, fontWeight: "700" },
  errorCard: { backgroundColor: "#FFF1F0", borderColor: "#E8C6C2", borderRadius: 15, borderWidth: 1, marginBottom: 14, padding: 12 },
  errorText: { color: "#923B35", fontSize: 12, fontWeight: "700", lineHeight: 18 },
  retryButton: { alignSelf: "flex-start", marginTop: 8, paddingVertical: 4 },
  retryText: { color: "#5A1B1A", fontSize: 12, fontWeight: "900" },
  successCard: { backgroundColor: "#EAF4EE", borderRadius: 12, color: "#276A4B", fontSize: 12, fontWeight: "800", marginBottom: 12, padding: 12 },
  inlineNotice: { backgroundColor: "#F5F1EA", borderRadius: 12, marginBottom: 12, padding: 12 },
  inlineNoticeText: { color: "#635750", fontSize: 12, lineHeight: 18 },
  inlineLink: { color: "#5A1B1A", fontSize: 12, fontWeight: "900", marginTop: 8 },
  clientChoices: { gap: 7, marginBottom: 12, maxHeight: 190 },
  clientChoice: { backgroundColor: "#FFFFFF", borderColor: "#E4D9CF", borderRadius: 12, borderWidth: 1, padding: 10 },
  clientChoiceSelected: { backgroundColor: "#5A1B1A", borderColor: "#5A1B1A" },
  clientChoiceText: { color: "#2B211F", fontSize: 12, fontWeight: "900" },
  clientChoiceEmail: { color: "#635750", fontSize: 10, fontWeight: "600", marginTop: 3 },
  clientChoiceTextSelected: { color: "#FFFFFF" },
  dateRow: { flexDirection: "row", gap: 8 },
  statusChoices: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 14 },
  statusChoice: { backgroundColor: "#F5F1EA", borderColor: "#E4D9CF", borderRadius: 20, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8 },
  statusChoiceSelected: { backgroundColor: "#5A1B1A", borderColor: "#5A1B1A" },
  statusChoiceText: { color: "#635750", fontSize: 10, fontWeight: "800" },
  statusChoiceTextSelected: { color: "#FFFFFF" },
  sellerNotice: { backgroundColor: "#FFFCF7", borderColor: "#E4D9CF", borderRadius: 18, borderWidth: 1, margin: 16, padding: 18 }
});
