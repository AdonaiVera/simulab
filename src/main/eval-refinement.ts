import { spawn } from "child_process";
import os from "os";
import crypto from "crypto";
import type { BrowserWindow } from "electron";

import { getLoginShellPath } from "./pty-manager";
import { loadTranscript } from "./eval-store";
import { runExecution } from "./eval-execution";
import { EVAL_THRESHOLDS, type DiscoveredComponent, type EvalScenario, type ExecutionRun, type EvalReport, type ScenarioType } from "../shared/eval-types";

const MAX_REFINE_ATTEMPTS = 2;

function buildRefinementPrompt(
  component: DiscoveredComponent,
  failedScenarios: EvalScenario[],
  transcripts: string[],
): string {
  const pairs = failedScenarios
    .map((s, i) => `Failed prompt: "${s.prompt}"\nTranscript: ${(transcripts[i] || "").slice(0, 600)}`)
    .join("\n---\n");

  return (
    `You are improving test scenarios for Claude Code tool evaluation.\n` +
    `Component: [${component.type}] "${component.name}" (triggers: ${component.triggers.join(", ")})\n\n` +
    `These scenarios FAILED to trigger the component:\n${pairs}\n\n` +
    `Generate 3 improved scenarios. Each prompt must:\n` +
    `- Use natural language only — no tool names, slash commands, or component names\n` +
    `- Describe WHAT the user wants, not HOW\n` +
    `- Be clearly different from the failed prompts above\n\n` +
    `Return ONLY a JSON array:\n[{"type":"direct","prompt":"...","expectedBehavior":"..."},...]`
  );
}

function parseRefined(output: string, component: DiscoveredComponent): EvalScenario[] {
  const m = output.match(/\[[\s\S]*\]/);
  if (!m) return [];
  try {
    const raw = JSON.parse(m[0]) as Array<{ type: string; prompt: string; expectedBehavior: string }>;
    return raw.filter((r) => r.prompt).map((r) => ({
      id: crypto.randomUUID(),
      componentId: component.id,
      type: (["direct", "paraphrased", "edge_case", "negative"].includes(r.type) ? r.type : "direct") as ScenarioType,
      prompt: r.prompt,
      expectedBehavior: r.expectedBehavior || "",
      enabled: true,
      componentName: component.name,
      componentToolNames: component.triggers,
    }));
  } catch {
    return [];
  }
}

async function refineComponent(
  window: BrowserWindow,
  component: DiscoveredComponent,
  scenarios: EvalScenario[],
  runs: ExecutionRun[],
  experimentId: string,
  workingDir: string,
): Promise<EvalScenario[]> {
  const compScenarios = scenarios.filter((s) => s.componentId === component.id && s.enabled);
  const failed = compScenarios.filter((s) => {
    const run = runs.find((r) => r.scenarioId === s.id && r.variant === "with_tools");
    return !run || run.status !== "completed";
  });

  if (failed.length === 0) return [];

  const transcripts = failed.map((s) => {
    const run = runs.find((r) => r.scenarioId === s.id && r.variant === "with_tools");
    return run ? loadTranscript(experimentId, run.id) : "";
  });

  const prompt = buildRefinementPrompt(component, failed, transcripts);
  const env: NodeJS.ProcessEnv = { ...process.env, PATH: getLoginShellPath() };
  delete env.CLAUDECODE;

  return new Promise((resolve) => {
    const child = spawn("claude", ["-p", "--output-format", "text"], {
      env, stdio: ["pipe", "pipe", "pipe"], shell: true, cwd: workingDir || os.homedir(),
    });

    let output = "";
    child.stdout?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      if (!window.isDestroyed()) window.webContents.send("eval:refinement:data", chunk.toString());
    });
    child.stderr?.on("data", () => {});
    child.on("close", () => resolve(parseRefined(output, component)));
    child.on("error", () => resolve([]));
    child.stdin?.write(prompt);
    child.stdin?.end();
  });
}

export async function runRefinement(
  window: BrowserWindow,
  experimentId: string,
  scenarios: EvalScenario[],
  runs: ExecutionRun[],
  components: DiscoveredComponent[],
  report: EvalReport,
  workingDir: string,
): Promise<{ newScenarios: EvalScenario[]; newRuns: ExecutionRun[]; refinedIds: string[] }> {
  const failing = report.componentMetrics.filter((m) => m.triggerRate < EVAL_THRESHOLDS.triggerRate);
  if (failing.length === 0) return { newScenarios: [], newRuns: [], refinedIds: [] };

  const allNewScenarios: EvalScenario[] = [];
  const allNewRuns: ExecutionRun[] = [];
  const refinedIds = new Set<string>();

  for (let attempt = 0; attempt < MAX_REFINE_ATTEMPTS; attempt++) {
    const currentRuns = [...runs, ...allNewRuns];
    const refined: EvalScenario[] = [];

    for (const metrics of failing) {
      const comp = components.find((c) => c.id === metrics.componentId);
      if (!comp) continue;
      const newScenarios = await refineComponent(window, comp, scenarios, currentRuns, experimentId, workingDir);
      if (newScenarios.length > 0) {
        refined.push(...newScenarios);
        refinedIds.add(comp.id);
      }
    }

    if (refined.length === 0) break;
    allNewScenarios.push(...refined);

    const { runs: newRuns } = await runExecution(window, refined, workingDir, experimentId, "sequential");
    allNewRuns.push(...newRuns);
  }

  return { newScenarios: allNewScenarios, newRuns: allNewRuns, refinedIds: [...refinedIds] };
}
