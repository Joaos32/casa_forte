import { z } from "zod";

export const touristDestinationSchema = z
  .object({
    destinationId: z.string().trim().min(1).max(80),
    name: z.string().trim().min(1).max(160),
    address: z.string().trim().min(1).max(300),
    latitude: z.number().finite().min(-90).max(90).optional(),
    longitude: z.number().finite().min(-180).max(180).optional()
  })
  .strict()
  .refine(
    ({ latitude, longitude }) => (latitude === undefined) === (longitude === undefined),
    "Latitude and longitude must be provided together"
  );

export const touristDestinationsSchema = z
  .array(touristDestinationSchema)
  .max(50)
  .refine(
    (destinations) =>
      new Set(destinations.map(({ destinationId }) => destinationId)).size === destinations.length,
    "Destination IDs must be unique"
  );

export type TouristDestination = z.infer<typeof touristDestinationSchema>;
