import type { TravelDocument } from "./types";

export type RequiredDocumentCategory = {
  key: string;
  label: string;
  terms: string[];
};

export const requiredDocumentCategories: RequiredDocumentCategory[] = [
  { key: "passport", label: "Passaporte", terms: ["passaporte", "passport"] },
  { key: "visa", label: "Vistos", terms: ["visto", "visa"] },
  { key: "insurance", label: "Seguro viagem", terms: ["seguro", "insurance", "apolice"] },
  { key: "transfer", label: "Transfer", terms: ["transfer", "transfe", "traslado", "translado"] },
  { key: "flight", label: "Voo", terms: ["voo", "flight", "aereo", "passagem", "bilhete", "e-ticket", "eticket"] },
  { key: "hotel", label: "Hotel", terms: ["hotel", "hospedagem", "check-in", "checkin"] },
  { key: "cruise", label: "Cruzeiro", terms: ["cruzeiro", "cruseiro", "cruise", "navio"] },
  { key: "voucher", label: "Vouchers", terms: ["voucher"] }
];

const normalizeDocumentText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export const getDocumentCategory = (document: Pick<TravelDocument, "documentType" | "fileName">) => {
  const searchable = normalizeDocumentText(`${document.documentType ?? ""} ${document.fileName}`);

  return requiredDocumentCategories.find((category) =>
    category.terms.some((term) => searchable.includes(term))
  );
};

export const groupTravelDocuments = (documents: TravelDocument[]) => {
  const grouped = new Map<string, TravelDocument[]>(
    requiredDocumentCategories.map((category) => [category.key, []])
  );
  const otherDocuments: TravelDocument[] = [];

  documents.forEach((document) => {
    const category = getDocumentCategory(document);

    if (!category) {
      otherDocuments.push(document);
      return;
    }

    grouped.get(category.key)?.push(document);
  });

  return {
    required: requiredDocumentCategories.map((category) => ({
      category,
      documents: grouped.get(category.key) ?? []
    })),
    otherDocuments
  };
};
