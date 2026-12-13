import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn()
}));

vi.mock("@services/api/apiClient", () => ({
  apiClient: {
    get: mocks.get,
    post: mocks.post
  }
}));

const { adminApi } = await import("./adminApi");

describe("adminApi", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads all client pages from the admin users endpoint", async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: {
          data: {
            users: [{ userId: "client-1", clientId: "client-1", username: "Ana", email: "ana@example.test", role: "CLIENT", active: true, createdAt: "2026-01-01" }],
            nextToken: "page-2"
          }
        }
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            users: [{ userId: "client-2", clientId: "client-2", username: "Bia", email: "bia@example.test", role: "CLIENT", active: true, createdAt: "2026-01-02" }]
          }
        }
      });

    await expect(adminApi.listClients()).resolves.toHaveLength(2);
    expect(mocks.get).toHaveBeenNthCalledWith(1, "/users", { params: { role: "CLIENT", limit: 60 } });
    expect(mocks.get).toHaveBeenNthCalledWith(2, "/users", { params: { role: "CLIENT", limit: 60, nextToken: "page-2" } });
  });

  it("invites a client without an administrator-defined password", async () => {
    const client = {
      userId: "client-3",
      clientId: "client-3",
      username: "Caio",
      email: "caio@example.test",
      role: "CLIENT" as const,
      active: true,
      passwordSetupRequired: true,
      createdAt: "2026-01-03"
    };
    mocks.post.mockResolvedValueOnce({ data: { data: { user: client, invitationSent: true } } });

    await expect(adminApi.createClient({ name: "Caio", email: "caio@example.test" })).resolves.toEqual(client);
    expect(mocks.post).toHaveBeenCalledWith("/users", {
      name: "Caio",
      email: "caio@example.test",
      role: "CLIENT"
    });
  });

  it("does not forward password fields carried by a legacy caller", async () => {
    const legacyInput = { name: "Caio", email: "caio@example.test", password: "NotForwarded#2026" };
    mocks.post.mockResolvedValueOnce({ data: { data: { user: { userId: "client-3" }, invitationSent: true } } });
    await adminApi.createClient(legacyInput);
    expect(mocks.post.mock.calls[0][1]).toEqual({ name: legacyInput.name, email: legacyInput.email, role: "CLIENT" });
  });

  it("does not report an invitation as sent without server confirmation", async () => {
    mocks.post.mockResolvedValueOnce({ data: { data: { user: { userId: "client-3" } } } });
    await expect(adminApi.createClient({ name: "Caio", email: "caio@example.test" })).rejects.toThrow("confirmar o envio");
  });

  it("resends an activation email through the protected client endpoint", async () => {
    mocks.post.mockResolvedValueOnce({ data: { data: { sent: true } } });
    await expect(adminApi.resendActivationEmail("client/3")).resolves.toBeUndefined();
    expect(mocks.post).toHaveBeenCalledWith("/users/client%2F3/activation-email", {});
  });

  it("preserves mail delivery failures for the administrator", async () => {
    const error = new Error("Envio de e-mail indisponível.");
    mocks.post.mockRejectedValueOnce(error);
    await expect(adminApi.createClient({ name: "Caio", email: "caio@example.test" })).rejects.toBe(error);
  });

  it("loads trip pages and sends admin trip assignments to the server", async () => {
    const trip = {
      tripId: "trip-1",
      title: "Férias",
      destination: "Lisboa",
      clientId: "client-1",
      clientName: "Ana",
      sellerId: "seller-1",
      startDate: "2026-08-01",
      endDate: "2026-08-05",
      status: "CONFIRMED" as const
    };
    mocks.get.mockResolvedValueOnce({ data: { data: { trips: [trip] } } });
    mocks.post.mockResolvedValueOnce({ data: { data: { trip } } });

    await expect(adminApi.listTrips()).resolves.toEqual([trip]);
    await expect(adminApi.saveTrip(trip)).resolves.toEqual(trip);
    expect(mocks.post).toHaveBeenCalledWith("/trips", trip);
  });
});
