import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";
import {
  clearPersistedWorkloads,
  loadPersistedWorkloads,
  persistedWorkloadSessionSchema,
  savePersistedWorkloads,
  WORKLOAD_SESSION_STORAGE_KEY,
} from "@/lib/workload-session/storage";

function makeLine(
  overrides: Partial<ValidatedWorkloadLine> = {}
): ValidatedWorkloadLine {
  return {
    id: "line-1",
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 1_000,
    inputTokensPerRequest: 1_000,
    outputTokensPerRequest: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    cacheablePrefixShare: 20,
    batchEligibleShare: 10,
    ...overrides,
  };
}

describe("workload-session storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("saves and loads a valid v1 workload session envelope", () => {
    const line = makeLine();
    const saveResult = savePersistedWorkloads([line]);
    expect(saveResult).toEqual({ status: "saved" });

    const raw = window.localStorage.getItem(WORKLOAD_SESSION_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(persistedWorkloadSessionSchema.safeParse(JSON.parse(raw!)).success).toBe(
      true
    );

    const loadResult = loadPersistedWorkloads();
    expect(loadResult).toEqual({
      status: "loaded",
      validatedLines: [line],
    });
  });

  it("returns empty status when no persisted session exists", () => {
    expect(loadPersistedWorkloads()).toEqual({
      status: "empty",
      validatedLines: [],
    });
  });

  it("discards malformed JSON safely without throwing", () => {
    window.localStorage.setItem(WORKLOAD_SESSION_STORAGE_KEY, "{not valid json");

    const result = loadPersistedWorkloads();
    expect(result.status).toBe("invalid_discarded");
    expect(result.validatedLines).toEqual([]);
    expect(window.localStorage.getItem(WORKLOAD_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("discards unsupported schema versions safely", () => {
    window.localStorage.setItem(
      WORKLOAD_SESSION_STORAGE_KEY,
      JSON.stringify({ version: 2, validatedLines: [makeLine()] })
    );

    const result = loadPersistedWorkloads();
    expect(result.status).toBe("invalid_discarded");
    expect(result.validatedLines).toEqual([]);
    expect(window.localStorage.getItem(WORKLOAD_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("discards persisted sessions containing an invalid workload line", () => {
    window.localStorage.setItem(
      WORKLOAD_SESSION_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        validatedLines: [makeLine({ requestsPerMonth: -50 })],
      })
    );

    const result = loadPersistedWorkloads();
    expect(result.status).toBe("invalid_discarded");
    expect(result.validatedLines).toEqual([]);
    expect(window.localStorage.getItem(WORKLOAD_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("handles localStorage read, write, and remove exceptions without throwing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Quota / security error");
    });
    expect(loadPersistedWorkloads().status).toBe("storage_error");

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(savePersistedWorkloads([makeLine()]).status).toBe("storage_error");

    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("Remove blocked");
    });
    expect(clearPersistedWorkloads().status).toBe("storage_error");
  });

  it("clears persisted workloads cleanly", () => {
    savePersistedWorkloads([makeLine()]);
    expect(clearPersistedWorkloads()).toEqual({ status: "cleared" });
    expect(loadPersistedWorkloads()).toEqual({
      status: "empty",
      validatedLines: [],
    });
  });
});
