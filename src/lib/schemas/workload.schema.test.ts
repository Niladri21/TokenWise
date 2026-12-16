import { describe, expect, it } from "vitest";
import {
  workloadLineSchema,
  type ValidatedWorkloadLine,
} from "@/lib/schemas/workload.schema";

const validWorkloadLine: ValidatedWorkloadLine = {
  id: "wl-support-copilot",
  provider: "openai",
  modelId: "gpt-4o",
  requestsPerMonth: 250_000,
  inputTokensPerRequest: 1_200,
  outputTokensPerRequest: 350,
  taskType: "rag_qa",
  qualityRequirement: "good_enough",
  cacheablePrefixShare: 60,
  batchEligibleShare: 20,
};

describe("workloadLineSchema", () => {
  it("accepts a valid workload line", () => {
    const result = workloadLineSchema.safeParse(validWorkloadLine);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(validWorkloadLine);
    }
  });

  it("rejects an invalid provider", () => {
    const result = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      provider: "unsupported_provider",
    });

    expect(result.success).toBe(false);
  });

  it("rejects negative request volume", () => {
    const result = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      requestsPerMonth: -1,
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid token counts (negative or non-integer)", () => {
    const negativeInput = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      inputTokensPerRequest: -50,
    });
    const fractionalOutput = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      outputTokensPerRequest: 120.5,
    });

    expect(negativeInput.success).toBe(false);
    expect(fractionalOutput.success).toBe(false);
  });

  it("rejects a cacheable prefix percentage above 100", () => {
    const result = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      cacheablePrefixShare: 101,
    });

    expect(result.success).toBe(false);
  });

  it("rejects a negative batch eligible percentage", () => {
    const result = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      batchEligibleShare: -5,
    });

    expect(result.success).toBe(false);
  });

  it("rejects an empty or whitespace-only model ID", () => {
    const emptyModel = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      modelId: "",
    });
    const whitespaceModel = workloadLineSchema.safeParse({
      ...validWorkloadLine,
      modelId: "   ",
    });

    expect(emptyModel.success).toBe(false);
    expect(whitespaceModel.success).toBe(false);
  });
});
