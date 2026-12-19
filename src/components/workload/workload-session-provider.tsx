"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  analyzeWorkloads,
  type WorkloadAnalysisResult,
} from "@/lib/cost-engine/analyze-workloads";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";
import {
  clearPersistedWorkloads,
  loadPersistedWorkloads,
  savePersistedWorkloads,
} from "@/lib/workload-session/storage";

export interface WorkloadSessionState {
  /** False during SSR and initial client render; true after storage hydration completes. */
  isHydrated: boolean;
  /** Last successfully validated workload lines. */
  validatedLines: ValidatedWorkloadLine[];
  /** Deterministically derived via `analyzeWorkloads(validatedLines)`. */
  analysis: WorkloadAnalysisResult | null;
  /** Non-null if portfolio aggregation throws a safe-numeric error. */
  aggregateError: string | null;
  /** True when form drafts changed or failed validation after the last analysis. */
  hasUnappliedChanges: boolean;
}

export interface WorkloadSessionContextValue extends WorkloadSessionState {
  saveValidatedWorkloads: (lines: ValidatedWorkloadLine[]) => void;
  markDraftDirty: () => void;
  clearWorkloads: () => void;
}

const WorkloadSessionContext =
  createContext<WorkloadSessionContextValue | null>(null);

function computeAnalysisState(lines: readonly ValidatedWorkloadLine[]): {
  analysis: WorkloadAnalysisResult | null;
  aggregateError: string | null;
} {
  if (lines.length === 0) {
    return { analysis: null, aggregateError: null };
  }

  try {
    return {
      analysis: analyzeWorkloads(lines),
      aggregateError: null,
    };
  } catch (error) {
    return {
      analysis: null,
      aggregateError:
        error instanceof Error && error.message.trim().length > 0
          ? error.message.trim()
          : "Unable to aggregate monthly workload costs.",
    };
  }
}

export interface WorkloadSessionProviderProps {
  children: ReactNode;
}

export function WorkloadSessionProvider({
  children,
}: WorkloadSessionProviderProps) {
  const [state, setState] = useState<WorkloadSessionState>({
    isHydrated: false,
    validatedLines: [],
    analysis: null,
    aggregateError: null,
    hasUnappliedChanges: false,
  });

  // Tracks hydration synchronously so pre-hydration save/clear calls cannot
  // overwrite persisted storage before initial load completes.
  const isHydratedRef = useRef(false);

  useEffect(() => {
    const loaded = loadPersistedWorkloads();
    const lines = loaded.status === "loaded" ? loaded.validatedLines : [];
    const { analysis, aggregateError } = computeAnalysisState(lines);

    isHydratedRef.current = true;
    // Hydrate from browser storage strictly after mount to avoid SSR hydration mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({
      isHydrated: true,
      validatedLines: lines,
      analysis,
      aggregateError,
      hasUnappliedChanges: false,
    });
  }, []);

  const saveValidatedWorkloads = useCallback(
    (lines: ValidatedWorkloadLine[]) => {
      if (!isHydratedRef.current) {
        return;
      }

      const nextLines = [...lines];
      const { analysis, aggregateError } = computeAnalysisState(nextLines);

      setState({
        isHydrated: true,
        validatedLines: nextLines,
        analysis,
        aggregateError,
        hasUnappliedChanges: false,
      });

      // Best-effort persistence; if storage fails, in-memory session remains usable.
      savePersistedWorkloads(nextLines);
    },
    []
  );

  const markDraftDirty = useCallback(() => {
    setState((prev) => {
      if (prev.hasUnappliedChanges) {
        return prev;
      }
      return {
        ...prev,
        hasUnappliedChanges: true,
      };
    });
  }, []);

  const clearWorkloads = useCallback(() => {
    if (!isHydratedRef.current) {
      return;
    }

    setState({
      isHydrated: true,
      validatedLines: [],
      analysis: null,
      aggregateError: null,
      hasUnappliedChanges: false,
    });

    clearPersistedWorkloads();
  }, []);

  const value = useMemo<WorkloadSessionContextValue>(
    () => ({
      ...state,
      saveValidatedWorkloads,
      markDraftDirty,
      clearWorkloads,
    }),
    [state, saveValidatedWorkloads, markDraftDirty, clearWorkloads]
  );

  return (
    <WorkloadSessionContext.Provider value={value}>
      {children}
    </WorkloadSessionContext.Provider>
  );
}

export function useOptionalWorkloadSession(): WorkloadSessionContextValue | null {
  return useContext(WorkloadSessionContext);
}

export function useWorkloadSession(): WorkloadSessionContextValue {
  const context = useContext(WorkloadSessionContext);
  if (!context) {
    throw new Error(
      "useWorkloadSession must be used within a WorkloadSessionProvider"
    );
  }
  return context;
}
