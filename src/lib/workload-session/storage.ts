import { z } from "zod";
import {
  workloadLineSchema,
  type ValidatedWorkloadLine,
} from "@/lib/schemas/workload.schema";

export const WORKLOAD_SESSION_STORAGE_KEY = "tokenwise.workloadSession.v1";
export const WORKLOAD_SESSION_STORAGE_VERSION = 1 as const;

export const persistedWorkloadSessionSchema = z.object({
  version: z.literal(WORKLOAD_SESSION_STORAGE_VERSION),
  validatedLines: z.array(workloadLineSchema),
});

export type PersistedWorkloadSession = z.infer<
  typeof persistedWorkloadSessionSchema
>;

export type LoadPersistedWorkloadsResult =
  | { status: "loaded"; validatedLines: ValidatedWorkloadLine[] }
  | { status: "empty"; validatedLines: [] }
  | { status: "invalid_discarded"; validatedLines: []; reason: string }
  | { status: "storage_error"; validatedLines: []; reason: string };

export type SavePersistedWorkloadsResult =
  | { status: "saved" }
  | { status: "invalid_input"; reason: string }
  | { status: "storage_error"; reason: string };

export type ClearPersistedWorkloadsResult =
  | { status: "cleared" }
  | { status: "storage_error"; reason: string };

function getBrowserStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeDiscardInvalidStorage(storage: Storage): void {
  try {
    storage.removeItem(WORKLOAD_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors; caller still receives invalid_discarded status.
  }
}

/**
 * Loads and Zod-validates persisted workload lines from `localStorage`.
 * Never throws; invalid or outdated payloads are safely discarded.
 */
export function loadPersistedWorkloads(): LoadPersistedWorkloadsResult {
  const storage = getBrowserStorage();
  if (!storage) {
    return {
      status: "storage_error",
      validatedLines: [],
      reason: "Browser localStorage is unavailable.",
    };
  }

  let raw: string | null;
  try {
    raw = storage.getItem(WORKLOAD_SESSION_STORAGE_KEY);
  } catch {
    return {
      status: "storage_error",
      validatedLines: [],
      reason: "Failed to read persisted workload session from localStorage.",
    };
  }

  if (raw === null) {
    return { status: "empty", validatedLines: [] };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    safeDiscardInvalidStorage(storage);
    return {
      status: "invalid_discarded",
      validatedLines: [],
      reason: "Persisted workload session contained malformed JSON and was discarded.",
    };
  }

  const parsed = persistedWorkloadSessionSchema.safeParse(parsedJson);
  if (!parsed.success) {
    safeDiscardInvalidStorage(storage);
    return {
      status: "invalid_discarded",
      validatedLines: [],
      reason:
        "Persisted workload session had an unsupported version or invalid workload data and was discarded.",
    };
  }

  return {
    status: "loaded",
    validatedLines: parsed.data.validatedLines,
  };
}

/**
 * Persists only the versioned envelope of validated workload lines.
 * Never persists raw form drafts or derived analysis results, and never throws.
 */
export function savePersistedWorkloads(
  lines: readonly ValidatedWorkloadLine[]
): SavePersistedWorkloadsResult {
  const envelope: PersistedWorkloadSession = {
    version: WORKLOAD_SESSION_STORAGE_VERSION,
    validatedLines: [...lines],
  };

  const validated = persistedWorkloadSessionSchema.safeParse(envelope);
  if (!validated.success) {
    return {
      status: "invalid_input",
      reason: "Workload lines failed schema validation and were not persisted.",
    };
  }

  const storage = getBrowserStorage();
  if (!storage) {
    return {
      status: "storage_error",
      reason: "Browser localStorage is unavailable.",
    };
  }

  try {
    storage.setItem(
      WORKLOAD_SESSION_STORAGE_KEY,
      JSON.stringify(validated.data)
    );
    return { status: "saved" };
  } catch {
    return {
      status: "storage_error",
      reason: "Failed to persist workload session to localStorage.",
    };
  }
}

/**
 * Clears the persisted workload session from `localStorage`. Never throws.
 */
export function clearPersistedWorkloads(): ClearPersistedWorkloadsResult {
  const storage = getBrowserStorage();
  if (!storage) {
    return {
      status: "storage_error",
      reason: "Browser localStorage is unavailable.",
    };
  }

  try {
    storage.removeItem(WORKLOAD_SESSION_STORAGE_KEY);
    return { status: "cleared" };
  } catch {
    return {
      status: "storage_error",
      reason: "Failed to clear persisted workload session from localStorage.",
    };
  }
}
