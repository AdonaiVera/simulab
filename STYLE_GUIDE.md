# Simulab Style Guide

This document defines the coding conventions for Simulab — a TypeScript/React/Electron project.

> When in doubt, follow the existing style in the file you are editing.

## General

- **Indentation**: 2 spaces. No tabs.
- **Quotes**: Double quotes for strings.
- **Semicolons**: Omit (enforced by the formatter).
- **Max file length**: 200 lines. Split into smaller modules if exceeded.
- **Trailing commas**: Yes, in multiline objects and arrays.
- **No comments between lines of code.** If a comment is needed to explain what the code does, rename the variable or function instead.

## Naming

| Kind | Convention | Example |
|------|-----------|---------|
| React component files | PascalCase `.tsx` | `ExecutionStep.tsx` |
| Utility/module files | kebab-case `.ts` | `eval-execution.ts` |
| Variables and functions | camelCase | `activeProcess`, `handleRun` |
| Constants | UPPER_SNAKE_CASE | `MAX_TURNS`, `THROTTLE_MS` |
| Types and interfaces | PascalCase | `Experiment`, `RunVariant` |
| Props interfaces | `ComponentNameProps` | `ExecutionStepProps` |
| Event handlers | `handle` prefix | `handleRun`, `handleAbort` |
| Callback props | `on` prefix | `onRun`, `onDelete`, `onToggle` |

## Exports

Use named exports only. No default exports.

```typescript
// Good
export function runExecution(scenarios: EvalScenario[]): Promise<ExecutionRun[]> { ... }
export interface EvalWorktreeResult { ... }
export type RunVariant = "with_tools" | "without_tools"

// Bad
export default function runExecution() { ... }
```

Export types with `export type`:

```typescript
export type { Experiment, ExecutionRun }
import type { BrowserWindow } from "electron"
```

## Imports

Order imports in three groups separated by a blank line:

1. External packages and Node built-ins
2. Internal relative imports
3. Type-only imports (use `import type`)

```typescript
import os from "os"
import { spawn } from "child_process"

import { saveTranscript } from "./eval-store"
import { askPersona } from "./eval-persona"

import type { BrowserWindow } from "electron"
import type { EvalScenario, ExecutionRun } from "../shared/eval-types"
```

## TypeScript

- Always declare return types on exported functions.
- Use interfaces for object shapes, union types for constrained values.
- Prefer `interface` for props and domain models; use `type` for unions and aliases.
- No implicit `any`. Use `unknown` and narrow with type guards.

```typescript
// Domain unions
type EvalStepId = "analysis" | "generation" | "execution" | "report"
type RunVariant = "with_tools" | "without_tools"

// Interface for structured data
interface EvalWorktreeResult {
  success: boolean
  worktreePath: string
  repoRoot: string
  branchName: string
  error?: string
}

// Type narrowing
const msg = err instanceof Error ? err.message : "Unknown error"
```

## React Components

- Functional components only. No class components.
- Destructure props in the function signature.
- Define a `ComponentNameProps` interface above the component.

```typescript
interface GenerationStepProps {
  experiment: Experiment
  store: ReturnType<typeof useExperimentStore>
}

export function GenerationStep({ experiment, store }: GenerationStepProps) {
  ...
}
```

- Use `useCallback` for all event handlers passed as props or used in effects.
- Use `useRef` for mutable values that should not trigger re-renders.
- Extract business logic into custom hooks under `src/renderer/hooks/`.

## Styling

Use inline styles with CSS custom properties. Do not add Tailwind classes to
application components — Tailwind is reserved for the shadcn UI library only.

```typescript
style={{
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "12px 16px",
  backgroundColor: "var(--surface)",
  borderBottom: "1px solid var(--border)",
}}
```

Design tokens (defined in `src/renderer/styles/globals.css`):

| Token | Value | Use |
|-------|-------|-----|
| `--bg` | `#0a0a0a` | Page background |
| `--surface` | `#141414` | Cards, panels |
| `--border` | `#262626` | Dividers |
| `--text` | `#fafafa` | Primary text |
| `--text-secondary` | `#a1a1aa` | Secondary text |
| `--text-muted` | `#71717a` | Disabled / hints |
| `--accent` | `#f59e0b` | Primary action |
| `--accent-hover` | `#d97706` | Hover state |
| `--success` | `#10b981` | Completed state |
| `--error` | `#ef4444` | Error state |
| `--transition` | `150ms ease` | All transitions |

Typography scale:

```typescript
// Section heading
{ fontSize: 13, fontWeight: 600, color: "var(--text)" }
// Body
{ fontSize: 13, color: "var(--text-secondary)" }
// Label / meta
{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase" }
```

## IPC

Channels follow the pattern `domain:action` or `domain:entity:action`.

**Main process** — register handlers in `eval-ipc.ts`:

```typescript
ipcMain.handle("eval:listExperiments", () => listExperiments())
ipcMain.handle("eval:saveExperiment", (_event, experiment: Experiment) => {
  saveExperiment(experiment)
})
```

**Preload** — expose via context bridge in `src/preload/index.ts`:

```typescript
contextBridge.exposeInMainWorld("colmena", {
  eval: {
    listExperiments: (): Promise<Experiment[]> =>
      ipcRenderer.invoke("eval:listExperiments"),
    onGenerationData: (cb: (chunk: string) => void) => {
      const handler = (_e: IpcRendererEvent, chunk: string) => cb(chunk)
      ipcRenderer.on("eval:generation:data", handler)
      return () => ipcRenderer.removeListener("eval:generation:data", handler)
    },
  },
})
```

**Renderer** — always clean up listeners in the `useEffect` return:

```typescript
useEffect(() => {
  const unsub = window.colmena.eval.onGenerationData((chunk) => { ... })
  return () => unsub()
}, [])
```

## Error handling

Use `try/catch` with type discrimination. Never swallow errors silently unless
the failure is expected and harmless.

```typescript
// Expected failure — explicit empty catch
try { p.kill() } catch {}

// Unexpected failure — discriminate and surface
try {
  const result = await window.colmena.eval.executionStart(...)
  store.setRuns(experiment.id, result.runs)
} catch (err) {
  setError(err instanceof Error ? err.message : "Execution failed")
  store.setStepStatus(experiment.id, "execution", "error")
}
```

Prefer graceful defaults over throwing for environment values:

```typescript
const shell = process.env.SHELL || "/bin/zsh"
```

## Async

Wrap callback-based processes in `Promise`. Always handle the `error` event.

```typescript
function spawnClaude(prompt: string, cwd: string): Promise<string> {
  return new Promise((resolve) => {
    const child = spawn("claude", ["-p", "--output-format", "text"], { cwd })
    let out = ""
    child.stdout?.on("data", (c: Buffer) => { out += c.toString() })
    child.on("close", () => resolve(out.trim()))
    child.on("error", () => resolve(""))
  })
}
```

For concurrent execution use a worker-queue pattern with explicit concurrency:

```typescript
async function runQueue<T>(tasks: T[], concurrency: number, run: (t: T) => Promise<void>) {
  let idx = 0
  async function next(): Promise<void> {
    if (idx >= tasks.length) return
    await run(tasks[idx++])
    return next()
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, next))
}
```

## State management

Business logic lives in custom hooks under `src/renderer/hooks/`. Components
receive store handles as props — do not call hooks directly inside deeply nested
components.

Debounce persistence writes with a 500 ms delay using `useRef` for the timer:

```typescript
const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

useEffect(() => {
  if (!state.restored) return
  clearTimeout(saveTimer.current)
  saveTimer.current = setTimeout(() => {
    for (const exp of state.experiments) window.colmena.eval.saveExperiment(exp)
  }, 500)
  return () => clearTimeout(saveTimer.current)
}, [state.experiments, state.restored])
```
