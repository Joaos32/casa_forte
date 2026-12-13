import { z } from "zod";

const requiredText = z.string().trim().min(1).max(180);
const shortText = z.string().trim().min(1).max(80);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split("-").map(Number);
  return year >= 1900 && year <= 2200
    && month >= 1 && month <= 12
    && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
});
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const phone = z.string().trim().min(6).max(40).regex(/^\+?[0-9(). -]+$/).refine(
  (value) => value.replace(/\D/g, "").length >= 6
);

const flightSegment = z.object({
  airline: shortText.optional(),
  flightNumber: z.string().trim().min(2).max(20).regex(/^[A-Z0-9 -]+$/i).optional(),
  origin: shortText.optional(),
  destination: shortText.optional(),
  departureDate: date.optional(),
  departureTime: time.optional(),
  arrivalDate: date.optional(),
  arrivalTime: time.optional(),
  departureTerminal: shortText.optional(),
  arrivalTerminal: shortText.optional()
}).strict().refine((segment) => Object.values(segment).some(
  (value) => typeof value === "string" && value.trim()
), "Flight segment must contain at least one recognized detail");
export type FlightSegment = z.infer<typeof flightSegment>;

export const travelDocumentTypeSchema = z.enum(["FLIGHT", "HOTEL", "TRANSFER", "INSURANCE"]);
export type TravelDocumentType = z.infer<typeof travelDocumentTypeSchema>;

export const travelDetailsSchemas = {
  FLIGHT: z.object({
    airportName: requiredText.optional(),
    airline: requiredText.optional(),
    flightNumber: z.string().trim().min(2).max(20).regex(/^[A-Z0-9 -]+$/i).optional(),
    boardingDate: date.optional(),
    boardingTime: time.optional(),
    seat: z.string().trim().min(1).max(12).regex(/^\d{1,2}[A-Z]$/i).optional(),
    boardingGate: z.string().trim().min(1).max(12).optional(),
    flightStatus: requiredText.optional(),
    flightLocator: z.string().trim().min(4).max(20).regex(/^[A-Z0-9-]+$/i).optional(),
    flightSegments: z.array(flightSegment).min(1).max(10).optional(),
    carryOnBaggage: shortText.optional(),
    checkedBaggage: shortText.optional()
  }).strict(),
  HOTEL: z.object({
    hotelName: requiredText.optional(),
    roomNumber: z.string().trim().min(1).max(20).optional(),
    floor: z.string().trim().min(1).max(20).optional(),
    checkInDate: date.optional(),
    checkOutDate: date.optional(),
    hotelAddress: requiredText.optional(),
    hotelPhone: phone.optional(),
    hotelReservationCode: z.string().trim().min(1).max(40).regex(/^[A-Z0-9 -]+$/i).optional(),
    hotelRoomType: shortText.optional(),
    hotelRoomCount: z.string().trim().min(1).max(3).regex(/^\d+$/).optional(),
    checkInTime: time.optional(),
    checkOutTime: time.optional()
  }).strict(),
  TRANSFER: z.object({
    transferProvider: requiredText.optional(),
    transferDate: date.optional(),
    transferTime: time.optional(),
    transferPickupLocation: requiredText.optional(),
    transferDropoffLocation: requiredText.optional(),
    transferContact: requiredText.optional(),
    transferReference: requiredText.optional()
  }).strict(),
  INSURANCE: z.object({
    insuranceProvider: requiredText.optional(),
    insurancePlan: requiredText.optional(),
    insuranceStartDate: date.optional(),
    insuranceEndDate: date.optional(),
    insuranceEmergencyPhone: phone.optional(),
    insuranceCoverageSummary: z.string().trim().min(1).max(500).optional()
  }).strict()
};

export const parseTravelDetails = (documentType: TravelDocumentType, fields: unknown) => {
  const parsedFields = travelDetailsSchemas[documentType].parse(fields);
  return Object.fromEntries(
    Object.entries(parsedFields).filter(([, value]) =>
      (typeof value === "string" && value.trim().length > 0)
      || (Array.isArray(value) && value.length > 0)
    )
  );
};
