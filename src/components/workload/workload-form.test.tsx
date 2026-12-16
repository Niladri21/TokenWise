import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkloadForm } from "@/components/workload/workload-form";

describe("WorkloadForm", () => {
  it("renders initially with one workload line and all required fields", () => {
    render(<WorkloadForm />);

    expect(screen.getByText("LINE 01")).toBeInTheDocument();
    expect(screen.getByLabelText("Provider")).toBeInTheDocument();
    expect(screen.getByLabelText("Model ID")).toBeInTheDocument();
    expect(screen.getByLabelText("Requests / Month")).toBeInTheDocument();
    expect(screen.getByLabelText("Input Tokens / Request")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Output Tokens / Request")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Task Type")).toBeInTheDocument();
    expect(screen.getByLabelText("Quality Requirement")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Cacheable Prefix Share (0–100%)")
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Batch Eligible Share (0–100%)")
    ).toBeInTheDocument();
  });

  it("adds a new workload line with a unique ID", () => {
    render(<WorkloadForm />);

    fireEvent.click(screen.getByRole("button", { name: /\+ add workload line/i }));

    expect(screen.getByTestId("workload-line-0")).toBeInTheDocument();
    expect(screen.getByTestId("workload-line-1")).toBeInTheDocument();
    expect(screen.getByText("2 workload lines")).toBeInTheDocument();

    const firstIdInput = within(
      screen.getByTestId("workload-line-0")
    ).getByLabelText("Model ID");
    const secondIdInput = within(
      screen.getByTestId("workload-line-1")
    ).getByLabelText("Model ID");
    expect(firstIdInput.id).not.toBe(secondIdInput.id);
  });

  it("removes a workload line when multiple lines exist", () => {
    render(<WorkloadForm />);

    fireEvent.click(screen.getByRole("button", { name: /\+ add workload line/i }));
    expect(screen.getByTestId("workload-line-1")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /remove workload line 2/i })
    );

    expect(screen.queryByTestId("workload-line-1")).not.toBeInTheDocument();
    expect(screen.getByText("1 workload line")).toBeInTheDocument();
  });

  it("displays field-level validation errors for invalid input", () => {
    const onValidated = vi.fn();
    render(<WorkloadForm onValidated={onValidated} />);

    fireEvent.change(screen.getByLabelText("Model ID"), {
      target: { value: "   " },
    });
    fireEvent.change(screen.getByLabelText("Requests / Month"), {
      target: { value: "-10" },
    });
    fireEvent.change(screen.getByLabelText("Input Tokens / Request"), {
      target: { value: "500" },
    });
    fireEvent.change(screen.getByLabelText("Output Tokens / Request"), {
      target: { value: "120.5" },
    });
    fireEvent.change(screen.getByLabelText("Cacheable Prefix Share (0–100%)"), {
      target: { value: "125" },
    });
    fireEvent.change(screen.getByLabelText("Batch Eligible Share (0–100%)"), {
      target: { value: "-5" },
    });

    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));

    expect(screen.getByText("Model ID is required")).toBeInTheDocument();
    expect(
      screen.getByText("Requests per month must be non-negative")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Output tokens per request must be an integer")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Cacheable prefix share must be between 0 and 100")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Batch eligible share must be between 0 and 100")
    ).toBeInTheDocument();
    expect(onValidated).not.toHaveBeenCalled();
  });

  it("validates a complete, valid workload line and invokes onValidated", () => {
    const onValidated = vi.fn();
    render(<WorkloadForm onValidated={onValidated} />);

    fireEvent.change(screen.getByLabelText("Provider"), {
      target: { value: "anthropic" },
    });
    fireEvent.change(screen.getByLabelText("Model ID"), {
      target: { value: "claude-3-7-sonnet" },
    });
    fireEvent.change(screen.getByLabelText("Requests / Month"), {
      target: { value: "120000" },
    });
    fireEvent.change(screen.getByLabelText("Input Tokens / Request"), {
      target: { value: "1800" },
    });
    fireEvent.change(screen.getByLabelText("Output Tokens / Request"), {
      target: { value: "450" },
    });
    fireEvent.change(screen.getByLabelText("Task Type"), {
      target: { value: "code_generation" },
    });
    fireEvent.change(screen.getByLabelText("Quality Requirement"), {
      target: { value: "frontier" },
    });
    fireEvent.change(screen.getByLabelText("Cacheable Prefix Share (0–100%)"), {
      target: { value: "40" },
    });
    fireEvent.change(screen.getByLabelText("Batch Eligible Share (0–100%)"), {
      target: { value: "15" },
    });

    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));

    expect(
      screen.getByText(/validated 1 workload line successfully\./i)
    ).toBeInTheDocument();
    expect(onValidated).toHaveBeenCalledTimes(1);
    expect(onValidated).toHaveBeenCalledWith([
      expect.objectContaining({
        id: expect.any(String),
        provider: "anthropic",
        modelId: "claude-3-7-sonnet",
        requestsPerMonth: 120_000,
        inputTokensPerRequest: 1_800,
        outputTokensPerRequest: 450,
        taskType: "code_generation",
        qualityRequirement: "frontier",
        cacheablePrefixShare: 40,
        batchEligibleShare: 15,
      }),
    ]);
  });
});
