import { config } from "../shared/config.js";

export type DestinationImageKey =
  | "buenos-aires"
  | "cancun"
  | "gramado"
  | "lisbon"
  | "orlando"
  | "paris"
  | "rio-de-janeiro"
  | "rome"
  | "santiago";

type TripDestinationFields = {
  destination?: string;
  title?: string;
};

const destinationImageRules: Array<{ key: DestinationImageKey; terms: string[] }> = [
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

const normalizeDestinationText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const buildDestinationImageUrl = (key: DestinationImageKey) => {
  const baseUrl = config.destinationImagesBaseUrl?.replace(/\/+$/, "");

  return baseUrl ? `${baseUrl}/${key}.jpg` : undefined;
};

export const resolveDestinationImage = (trip: TripDestinationFields) => {
  const destination = normalizeDestinationText(`${trip.destination ?? ""} ${trip.title ?? ""}`);
  const rule = destinationImageRules.find(({ terms }) =>
    terms.some((term) => destination.includes(term))
  );

  if (!rule) {
    return null;
  }

  return {
    key: rule.key,
    imageUrl: buildDestinationImageUrl(rule.key)
  };
};
