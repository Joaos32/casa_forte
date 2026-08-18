import { useCallback, useState } from "react";
import { itineraryApi } from "./itineraryApi";
import type { CreateItineraryInput, Itinerary } from "./types";

export const useCreateItinerary = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const createItinerary = useCallback(async (input: CreateItineraryInput): Promise<Itinerary> => {
    setIsLoading(true);
    setError(null);

    try {
      return await itineraryApi.create(input);
    } catch (caught) {
      const normalizedError =
        caught instanceof Error ? caught : new Error("Nao foi possivel criar o roteiro agora.");
      setError(normalizedError);
      throw normalizedError;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    createItinerary,
    isLoading,
    error
  };
};
