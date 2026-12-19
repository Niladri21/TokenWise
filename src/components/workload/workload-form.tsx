"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Badge, Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  workloadLineSchema,
  type ValidatedWorkloadLine,
} from "@/lib/schemas/workload.schema";
import { cn } from "@/lib/utils";
import type {
  LLMProvider,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "@/types";

const PROVIDER_OPTIONS: ReadonlyArray<{ value: LLMProvider; label: string }> = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "google_gemini", label: "Google Gemini" },
  { value: "mistral", label: "Mistral" },
  { value: "deepseek", label: "DeepSeek" },
  { value: "hosted_open_weight", label: "Hosted Open-Weight" },
];

const TASK_TYPE_OPTIONS: ReadonlyArray<{ value: TaskType; label: string }> = [
  { value: "chat", label: "Chat" },
  {
    value: "classification_extraction",
    label: "Classification & Extraction",
  },
  { value: "summarization", label: "Summarization" },
  { value: "code_generation", label: "Code Generation" },
  { value: "rag_qa", label: "RAG & Q&A" },
  { value: "agentic_multi_step", label: "Agentic / Multi-step" },
];

const QUALITY_OPTIONS: ReadonlyArray<{
  value: QualityRequirement;
  label: string;
}> = [
  { value: "frontier", label: "Frontier" },
  { value: "good_enough", label: "Good Enough" },
  { value: "cheapest_that_works", label: "Cheapest That Works" },
];

interface WorkloadLineDraft {
  id: string;
  provider: LLMProvider;
  modelId: string;
  requestsPerMonth: string;
  inputTokensPerRequest: string;
  outputTokensPerRequest: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  cacheablePrefixShare: string;
  batchEligibleShare: string;
}

type FieldErrors = Partial<Record<keyof WorkloadLine, string>>;

export interface WorkloadFormProps {
  onValidated?: (lines: ValidatedWorkloadLine[]) => void;
  onDraftChange?: () => void;
  /** Optional persisted validated lines used to hydrate initial draft rows once. */
  initialLines?: readonly ValidatedWorkloadLine[];
  /** When true, prevents submitting while persisted session hydration is in progress. */
  isHydrating?: boolean;
}

let fallbackCounter = 0;

function generateLineId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  fallbackCounter += 1;
  return `wl-${Date.now()}-${fallbackCounter}`;
}

function createEmptyLine(id?: string): WorkloadLineDraft {
  return {
    id: id ?? generateLineId(),
    provider: "openai",
    modelId: "",
    requestsPerMonth: "",
    inputTokensPerRequest: "",
    outputTokensPerRequest: "",
    taskType: "chat",
    qualityRequirement: "good_enough",
    cacheablePrefixShare: "0",
    batchEligibleShare: "0",
  };
}

function toDraftLine(line: ValidatedWorkloadLine): WorkloadLineDraft {
  return {
    id: line.id,
    provider: line.provider,
    modelId: line.modelId,
    requestsPerMonth: String(line.requestsPerMonth),
    inputTokensPerRequest: String(line.inputTokensPerRequest),
    outputTokensPerRequest: String(line.outputTokensPerRequest),
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    cacheablePrefixShare: String(line.cacheablePrefixShare),
    batchEligibleShare: String(line.batchEligibleShare),
  };
}

function parseNumericField(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return Number.NaN;
  }
  return Number(trimmed);
}

function toValidationInput(draft: WorkloadLineDraft) {
  return {
    id: draft.id,
    provider: draft.provider,
    modelId: draft.modelId,
    requestsPerMonth: parseNumericField(draft.requestsPerMonth),
    inputTokensPerRequest: parseNumericField(draft.inputTokensPerRequest),
    outputTokensPerRequest: parseNumericField(draft.outputTokensPerRequest),
    taskType: draft.taskType,
    qualityRequirement: draft.qualityRequirement,
    cacheablePrefixShare: parseNumericField(draft.cacheablePrefixShare),
    batchEligibleShare: parseNumericField(draft.batchEligibleShare),
  };
}

const inputBaseClass =
  "w-full rounded-lg border bg-elevated/90 px-3 py-2 text-sm text-foreground placeholder:text-muted transition-colors focus:outline-none focus:ring-2 focus:ring-accent-blue/60";

const inputValidClass = "border-border-default hover:border-border-accent";
const inputErrorClass = "border-rose-500/70 focus:ring-rose-500/50";

export function WorkloadForm({
  onValidated,
  onDraftChange,
  initialLines,
  isHydrating = false,
}: WorkloadFormProps) {
  const formInstanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [lines, setLines] = useState<WorkloadLineDraft[]>(() =>
    initialLines && initialLines.length > 0
      ? initialLines.map(toDraftLine)
      : [createEmptyLine(`wl-${formInstanceId || "init"}-1`)]
  );
  const [errorsByLine, setErrorsByLine] = useState<Record<string, FieldErrors>>(
    {}
  );
  const [validatedLines, setValidatedLines] = useState<
    ValidatedWorkloadLine[] | null
  >(null);

  const hasUserEditedRef = useRef(false);
  const hasHydratedInitialRef = useRef(
    Boolean(initialLines && initialLines.length > 0)
  );

  useEffect(() => {
    if (
      hasHydratedInitialRef.current ||
      hasUserEditedRef.current ||
      !initialLines ||
      initialLines.length === 0
    ) {
      return;
    }

    hasHydratedInitialRef.current = true;
    // Hydrate persisted validated lines once after mount without treating it as a user edit.
    setLines(initialLines.map(toDraftLine));
  }, [initialLines]);

  function updateField<K extends keyof WorkloadLineDraft>(
    lineId: string,
    field: K,
    value: WorkloadLineDraft[K]
  ) {
    hasUserEditedRef.current = true;
    setLines((prev) =>
      prev.map((line) =>
        line.id === lineId ? { ...line, [field]: value } : line
      )
    );
    setValidatedLines(null);
    onDraftChange?.();
    setErrorsByLine((prev) => {
      const existing = prev[lineId];
      if (!existing || !existing[field]) {
        return prev;
      }
      const nextLineErrors = { ...existing };
      delete nextLineErrors[field];
      return { ...prev, [lineId]: nextLineErrors };
    });
  }

  function handleAddLine() {
    hasUserEditedRef.current = true;
    setLines((prev) => [...prev, createEmptyLine()]);
    setValidatedLines(null);
    onDraftChange?.();
  }

  function handleRemoveLine(lineId: string) {
    hasUserEditedRef.current = true;
    setLines((prev) => {
      if (prev.length <= 1) {
        return prev;
      }
      return prev.filter((line) => line.id !== lineId);
    });
    setErrorsByLine((prev) => {
      if (!(lineId in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
    setValidatedLines(null);
    onDraftChange?.();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isHydrating) {
      return;
    }
    hasUserEditedRef.current = true;

    const nextErrors: Record<string, FieldErrors> = {};
    const parsed: ValidatedWorkloadLine[] = [];

    for (const draft of lines) {
      const result = workloadLineSchema.safeParse(toValidationInput(draft));
      if (result.success) {
        parsed.push(result.data);
      } else {
        const fieldErrors: FieldErrors = {};
        for (const issue of result.error.issues) {
          const field = issue.path[0] as keyof WorkloadLine | undefined;
          if (field && !fieldErrors[field]) {
            fieldErrors[field] = issue.message;
          }
        }
        nextErrors[draft.id] = fieldErrors;
      }
    }

    setErrorsByLine(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setValidatedLines(null);
      onDraftChange?.();
      return;
    }

    setValidatedLines(parsed);
    onValidated?.(parsed);
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Workload configuration form"
      className="space-y-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Workload Lines
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Define your monthly LLM usage lines. Add one row per model or
            distinct product workload.
          </p>
        </div>

        <Badge tone="violet" className="w-fit">
          {lines.length} {lines.length === 1 ? "workload line" : "workload lines"}
        </Badge>
      </div>

      <div className="space-y-4">
        {lines.map((line, index) => {
          const lineErrors = errorsByLine[line.id] ?? {};
          const lineNumber = index + 1;

          return (
            <Card key={line.id} data-testid={`workload-line-${index}`}>
              <CardHeader className="flex-row items-center justify-between border-b border-border-subtle pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-accent-blue">
                    LINE {String(lineNumber).padStart(2, "0")}
                  </span>
                  <span className="text-xs text-muted font-mono">
                    ID: {line.id.slice(0, 8)}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  disabled={lines.length <= 1}
                  onClick={() => handleRemoveLine(line.id)}
                  aria-label={`Remove workload line ${lineNumber}`}
                  className="h-8 px-2.5 text-xs text-secondary hover:text-rose-600 dark:hover:text-rose-300"
                >
                  Remove
                </Button>
              </CardHeader>

              <CardContent className="pt-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {/* Provider */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`provider-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Provider
                    </label>
                    <select
                      id={`provider-${line.id}`}
                      name="provider"
                      value={line.provider}
                      onChange={(e) =>
                        updateField(
                          line.id,
                          "provider",
                          e.target.value as LLMProvider
                        )
                      }
                      aria-invalid={Boolean(lineErrors.provider)}
                      aria-describedby={
                        lineErrors.provider
                          ? `provider-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        lineErrors.provider ? inputErrorClass : inputValidClass
                      )}
                    >
                      {PROVIDER_OPTIONS.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                          className="bg-elevated text-foreground"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {lineErrors.provider && (
                      <p
                        id={`provider-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.provider}
                      </p>
                    )}
                  </div>

                  {/* Model ID */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`modelId-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Model ID
                    </label>
                    <input
                      id={`modelId-${line.id}`}
                      name="modelId"
                      type="text"
                      value={line.modelId}
                      onChange={(e) =>
                        updateField(line.id, "modelId", e.target.value)
                      }
                      placeholder="e.g. gpt-4o"
                      aria-invalid={Boolean(lineErrors.modelId)}
                      aria-describedby={
                        lineErrors.modelId
                          ? `modelId-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        "font-mono",
                        lineErrors.modelId ? inputErrorClass : inputValidClass
                      )}
                    />
                    {lineErrors.modelId && (
                      <p
                        id={`modelId-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.modelId}
                      </p>
                    )}
                  </div>

                  {/* Requests per Month */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`requestsPerMonth-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Requests / Month
                    </label>
                    <input
                      id={`requestsPerMonth-${line.id}`}
                      name="requestsPerMonth"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateField(line.id, "requestsPerMonth", e.target.value)
                      }
                      placeholder="e.g. 250000"
                      aria-invalid={Boolean(lineErrors.requestsPerMonth)}
                      aria-describedby={
                        lineErrors.requestsPerMonth
                          ? `requestsPerMonth-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        "font-mono tabular-nums",
                        lineErrors.requestsPerMonth
                          ? inputErrorClass
                          : inputValidClass
                      )}
                    />
                    {lineErrors.requestsPerMonth && (
                      <p
                        id={`requestsPerMonth-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.requestsPerMonth}
                      </p>
                    )}
                  </div>

                  {/* Input Tokens per Request */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`inputTokensPerRequest-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Input Tokens / Request
                    </label>
                    <input
                      id={`inputTokensPerRequest-${line.id}`}
                      name="inputTokensPerRequest"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={line.inputTokensPerRequest}
                      onChange={(e) =>
                        updateField(
                          line.id,
                          "inputTokensPerRequest",
                          e.target.value
                        )
                      }
                      placeholder="e.g. 1200"
                      aria-invalid={Boolean(lineErrors.inputTokensPerRequest)}
                      aria-describedby={
                        lineErrors.inputTokensPerRequest
                          ? `inputTokensPerRequest-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        "font-mono tabular-nums",
                        lineErrors.inputTokensPerRequest
                          ? inputErrorClass
                          : inputValidClass
                      )}
                    />
                    {lineErrors.inputTokensPerRequest && (
                      <p
                        id={`inputTokensPerRequest-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.inputTokensPerRequest}
                      </p>
                    )}
                  </div>

                  {/* Output Tokens per Request */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`outputTokensPerRequest-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Output Tokens / Request
                    </label>
                    <input
                      id={`outputTokensPerRequest-${line.id}`}
                      name="outputTokensPerRequest"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={line.outputTokensPerRequest}
                      onChange={(e) =>
                        updateField(
                          line.id,
                          "outputTokensPerRequest",
                          e.target.value
                        )
                      }
                      placeholder="e.g. 350"
                      aria-invalid={Boolean(lineErrors.outputTokensPerRequest)}
                      aria-describedby={
                        lineErrors.outputTokensPerRequest
                          ? `outputTokensPerRequest-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        "font-mono tabular-nums",
                        lineErrors.outputTokensPerRequest
                          ? inputErrorClass
                          : inputValidClass
                      )}
                    />
                    {lineErrors.outputTokensPerRequest && (
                      <p
                        id={`outputTokensPerRequest-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.outputTokensPerRequest}
                      </p>
                    )}
                  </div>

                  {/* Task Type */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`taskType-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Task Type
                    </label>
                    <select
                      id={`taskType-${line.id}`}
                      name="taskType"
                      value={line.taskType}
                      onChange={(e) =>
                        updateField(
                          line.id,
                          "taskType",
                          e.target.value as TaskType
                        )
                      }
                      aria-invalid={Boolean(lineErrors.taskType)}
                      aria-describedby={
                        lineErrors.taskType
                          ? `taskType-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        lineErrors.taskType ? inputErrorClass : inputValidClass
                      )}
                    >
                      {TASK_TYPE_OPTIONS.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                          className="bg-elevated text-foreground"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {lineErrors.taskType && (
                      <p
                        id={`taskType-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.taskType}
                      </p>
                    )}
                  </div>

                  {/* Quality Requirement */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`qualityRequirement-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Quality Requirement
                    </label>
                    <select
                      id={`qualityRequirement-${line.id}`}
                      name="qualityRequirement"
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateField(
                          line.id,
                          "qualityRequirement",
                          e.target.value as QualityRequirement
                        )
                      }
                      aria-invalid={Boolean(lineErrors.qualityRequirement)}
                      aria-describedby={
                        lineErrors.qualityRequirement
                          ? `qualityRequirement-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        lineErrors.qualityRequirement
                          ? inputErrorClass
                          : inputValidClass
                      )}
                    >
                      {QUALITY_OPTIONS.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                          className="bg-elevated text-foreground"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {lineErrors.qualityRequirement && (
                      <p
                        id={`qualityRequirement-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.qualityRequirement}
                      </p>
                    )}
                  </div>

                  {/* Cacheable Prefix Share */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`cacheablePrefixShare-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Cacheable Prefix Share (0–100%)
                    </label>
                    <input
                      id={`cacheablePrefixShare-${line.id}`}
                      name="cacheablePrefixShare"
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={line.cacheablePrefixShare}
                      onChange={(e) =>
                        updateField(
                          line.id,
                          "cacheablePrefixShare",
                          e.target.value
                        )
                      }
                      aria-invalid={Boolean(lineErrors.cacheablePrefixShare)}
                      aria-describedby={
                        lineErrors.cacheablePrefixShare
                          ? `cacheablePrefixShare-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        "font-mono tabular-nums",
                        lineErrors.cacheablePrefixShare
                          ? inputErrorClass
                          : inputValidClass
                      )}
                    />
                    {lineErrors.cacheablePrefixShare && (
                      <p
                        id={`cacheablePrefixShare-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.cacheablePrefixShare}
                      </p>
                    )}
                  </div>

                  {/* Batch Eligible Share */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`batchEligibleShare-${line.id}`}
                      className="block text-xs font-medium text-secondary"
                    >
                      Batch Eligible Share (0–100%)
                    </label>
                    <input
                      id={`batchEligibleShare-${line.id}`}
                      name="batchEligibleShare"
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={line.batchEligibleShare}
                      onChange={(e) =>
                        updateField(
                          line.id,
                          "batchEligibleShare",
                          e.target.value
                        )
                      }
                      aria-invalid={Boolean(lineErrors.batchEligibleShare)}
                      aria-describedby={
                        lineErrors.batchEligibleShare
                          ? `batchEligibleShare-error-${line.id}`
                          : undefined
                      }
                      className={cn(
                        inputBaseClass,
                        "font-mono tabular-nums",
                        lineErrors.batchEligibleShare
                          ? inputErrorClass
                          : inputValidClass
                      )}
                    />
                    {lineErrors.batchEligibleShare && (
                      <p
                        id={`batchEligibleShare-error-${line.id}`}
                        role="alert"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {lineErrors.batchEligibleShare}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {validatedLines && (
        <div
          role="status"
          className="rounded-xl border border-accent-mint/35 bg-[var(--tw-accent-mint-soft)] px-4 py-3 text-sm font-medium text-[#167d68] dark:text-[#6ee7cf]"
        >
          Validated {validatedLines.length}{" "}
          {validatedLines.length === 1 ? "workload line" : "workload lines"}{" "}
          successfully.
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="secondary"
          onClick={handleAddLine}
          className="w-full sm:w-auto"
        >
          + Add workload line
        </Button>

        <Button
          type="submit"
          variant="primary"
          disabled={isHydrating}
          className="w-full sm:w-auto"
        >
          Validate workload
        </Button>
      </div>
    </form>
  );
}
