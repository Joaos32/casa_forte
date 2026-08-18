import type { Trip } from "./types";

const fallbackDurationDays = 15;
const millisecondsPerDay = 1000 * 60 * 60 * 24;

const getDateOnlyTimestamp = (value?: string) => {
  if (!value) {
    return null;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return null;
  }

  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
};

export const getTripDurationDays = (trip: Pick<Trip, "startDate" | "endDate">) => {
  const start = getDateOnlyTimestamp(trip.startDate);
  const end = getDateOnlyTimestamp(trip.endDate);

  if (start === null || end === null) {
    return fallbackDurationDays;
  }

  const diff = Math.floor((end - start) / millisecondsPerDay) + 1;

  if (!Number.isFinite(diff) || diff <= 0) {
    return fallbackDurationDays;
  }

  return diff;
};
