import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { ulid } from "ulid";
import { z } from "zod";
import { authenticate, hasRole } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { resolveDestinationImage } from "../domain/destinationImages.js";
import { toTripDto, type Trip, type TripStatus } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { created, errorResponse, HttpError, ok } from "../shared/http.js";

const tripStatuses = [
  "DRAFT",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "BLOCKED"
] as const satisfies readonly TripStatus[];

const optionalText = z.string().trim().max(180).optional();

const upsertTripSchema = z.object({
  tripId: z.string().trim().min(1).max(80).optional(),
  title: z.string().trim().min(1).max(180),
  destination: z.string().trim().min(1).max(180),
  destinationImageKey: optionalText,
  imageKey: optionalText,
  imageUrl: z.string().trim().url().optional(),
  airportName: optionalText,
  airline: optionalText,
  boardingDate: optionalText,
  boardingTime: optionalText,
  flightNumber: optionalText,
  seat: optionalText,
  boardingGate: optionalText,
  flightStatus: optionalText,
  roomNumber: optionalText,
  floor: optionalText,
  hotelName: optionalText,
  checkInDate: optionalText,
  checkOutDate: optionalText,
  startDate: z.string().trim().min(1).max(20),
  endDate: z.string().trim().min(1).max(20),
  status: z.enum(tripStatuses),
  clientId: z.string().trim().min(1).max(120),
  clientName: optionalText,
  sellerId: z.string().trim().min(1).max(120).optional()
});

const parseJsonBody = (body?: string) => {
  if (!body) {
    throw new HttpError(400, "Request body is required");
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);

    if (!hasRole(user, "ADMIN") && !hasRole(user, "SELLER")) {
      throw new HttpError(403, "User is not allowed to manage trips");
    }

    const payload = upsertTripSchema.parse(parseJsonBody(event.body));
    const now = new Date().toISOString();
    const tripId = payload.tripId ?? ulid();
    const existingTrip = payload.tripId
      ? ((await dynamo.send(
          new GetCommand({
            TableName: config.tableName,
            Key: {
              PK: `TRIP#${tripId}`,
              SK: "META"
            }
          })
        )).Item as Trip | undefined)
      : undefined;
    const sellerId = hasRole(user, "SELLER")
      ? user.userId
      : payload.sellerId ?? existingTrip?.sellerId;
    const destinationImage = resolveDestinationImage(payload);
    const destinationImageKey =
      payload.destinationImageKey ?? payload.imageKey ?? destinationImage?.key;
    const imageUrl = payload.imageUrl ?? destinationImage?.imageUrl;

    if (payload.tripId && (!existingTrip || existingTrip.entityType !== "Trip")) {
      throw new HttpError(404, "Trip not found");
    }

    if (payload.tripId && hasRole(user, "SELLER") && existingTrip?.sellerId !== user.userId) {
      throw new HttpError(403, "Seller cannot update trips assigned to another seller");
    }

    if (hasRole(user, "SELLER") && payload.sellerId && payload.sellerId !== user.userId) {
      throw new HttpError(403, "Seller cannot assign trips to another seller");
    }

    const trip: Trip = {
      PK: `TRIP#${tripId}`,
      SK: "META",
      entityType: "Trip",
      tripId,
      title: payload.title,
      destination: payload.destination,
      destinationImageKey,
      imageKey: destinationImageKey,
      imageUrl,
      airportName: payload.airportName,
      airline: payload.airline,
      boardingDate: payload.boardingDate,
      boardingTime: payload.boardingTime,
      flightNumber: payload.flightNumber,
      seat: payload.seat,
      boardingGate: payload.boardingGate,
      flightStatus: payload.flightStatus,
      roomNumber: payload.roomNumber,
      floor: payload.floor,
      hotelName: payload.hotelName,
      checkInDate: payload.checkInDate,
      checkOutDate: payload.checkOutDate,
      startDate: payload.startDate,
      endDate: payload.endDate,
      status: payload.status,
      clientId: payload.clientId,
      clientName: payload.clientName,
      sellerId,
      createdAt: existingTrip?.createdAt ?? now,
      updatedAt: now,
      GSI1PK: `USER#${payload.clientId}`,
      GSI1SK: `TRIP#${payload.startDate}#${tripId}`,
      ...(sellerId
        ? {
            GSI2PK: `SELLER#${sellerId}`,
            GSI2SK: `TRIP#${payload.startDate}#${tripId}`
          }
        : {}),
      GSI3PK: `STATUS#${payload.status}`,
      GSI3SK: `TRIP#${payload.startDate}#${tripId}`
    };

    await dynamo.send(
      new PutCommand({
        TableName: config.tableName,
        Item: trip
      })
    );

    const response = { trip: toTripDto(trip) };

    return payload.tripId ? ok(response, requestId) : created(response, requestId);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(new HttpError(400, "Invalid request payload", error.flatten()), requestId);
    }

    return errorResponse(error, requestId);
  }
};
