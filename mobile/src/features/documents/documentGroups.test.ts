import { describe, expect, it } from "vitest";
import { getDocumentCategory, groupTravelDocuments } from "./documentGroups";
import type { TravelDocument } from "./types";

const buildDocument = (
  documentId: string,
  fileName: string,
  documentType?: string
): TravelDocument => ({
  documentId,
  tripId: "trip_001",
  fileName,
  documentType,
  contentType: "application/pdf",
  sizeBytes: 1234,
  status: "AVAILABLE",
  createdAt: "2026-06-04T12:00:00.000Z",
  updatedAt: "2026-06-04T12:00:00.000Z"
});

describe("documentGroups", () => {
  it("recognizes travel service documents by type or file name", () => {
    expect(getDocumentCategory(buildDocument("doc_transfer", "recibo.pdf", "TRANSFER"))?.key).toBe(
      "transfer"
    );
    expect(getDocumentCategory(buildDocument("doc_flight", "bilhete-voo.pdf"))?.key).toBe(
      "flight"
    );
    expect(getDocumentCategory(buildDocument("doc_hotel", "hotel-voucher.pdf"))?.key).toBe(
      "hotel"
    );
    expect(getDocumentCategory(buildDocument("doc_cruise", "cruzeiro-douro.pdf"))?.key).toBe(
      "cruise"
    );
  });

  it("keeps documents with unknown categories as additional seller attachments", () => {
    const grouped = groupTravelDocuments([
      buildDocument("doc_hotel", "hotel-voucher.pdf"),
      buildDocument("doc_ticket", "ingresso-museu.pdf", "TICKET")
    ]);

    expect(
      grouped.required.find(({ category }) => category.key === "hotel")?.documents
    ).toHaveLength(1);
    expect(grouped.otherDocuments).toEqual([
      expect.objectContaining({
        documentId: "doc_ticket"
      })
    ]);
  });
});
