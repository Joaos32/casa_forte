import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl, sanitizeWhatsAppPhoneNumber } from "./whatsapp";

describe("WhatsApp support links", () => {
  it("keeps only digits in the configured support phone", () => {
    expect(sanitizeWhatsAppPhoneNumber("+55 (81) 99999-9999")).toBe("5581999999999");
  });

  it("builds a direct wa.me link when the support phone is configured", () => {
    expect(
      buildWhatsAppUrl({
        phoneNumber: "+55 (81) 99999-9999",
        message: "Ola, preciso de ajuda"
      })
    ).toBe("https://wa.me/5581999999999?text=Ola%2C%20preciso%20de%20ajuda");
  });

  it("falls back to the generic WhatsApp share URL without a configured phone", () => {
    expect(
      buildWhatsAppUrl({
        message: "Ola"
      })
    ).toBe("https://wa.me/?text=Ola");
  });
});
