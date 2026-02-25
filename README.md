# Simulab

<div align="center">
<p align="center">

<!-- prettier-ignore -->
<img src="https://user-images.githubusercontent.com/25985824/106288517-2422e000-6216-11eb-871d-26ad2e7b1e59.png" height="55px"> &nbsp;
<img src="https://user-images.githubusercontent.com/25985824/106288518-24bb7680-6216-11eb-8f10-60052c519586.png" height="50px">

</p>

**Standalone eval platform for Claude Code tools, MCP servers, hooks, and skills**

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-30+-47848F.svg)](https://www.electronjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-3178C6.svg)](https://www.typescriptlang.org)
[![Colmena](https://img.shields.io/badge/Part%20of-Colmena-f59e0b.svg)](https://github.com/adonaivera/colmena)

</div>

## What is Simulab?

Simulab measures whether your Claude Code tools, MCP servers, hooks, and skills
actually work. It runs a four-stage automated pipeline against a target project
directory and produces a scored report showing trigger rate, accuracy, quality,
and tool lift per component.

```
"Does my MCP server get invoked when it should?"
"Do my hooks fire correctly across different scenarios?"
"How much does this skill improve Claude's task completion?"
```

The pipeline runs entirely via Claude Code PTY sessions — no extra API keys,
no separate infrastructure.

## Pipeline

| Stage | What it does |
|-------|-------------|
| **Analysis** | Scans the target directory and discovers all hooks, MCP servers, slash commands, skills, and tools |
| **Generation** | Synthesizes test scenarios per component: direct, paraphrased, edge case, and negative variants |
| **Execution** | Runs each scenario twice — once with the component enabled, once without — and captures transcripts |
| **Report** | Scores trigger rate, accuracy, quality (LLM judge), and tool lift per component |

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org) 20+
- [Claude Code](https://claude.ai/code) installed and authenticated

### Install

```bash
git clone https://github.com/adonaivera/simulab
cd simulab
npm install
npx electron-builder install-app-deps
```

### Run

```bash
npm run dev
```

The app opens with an experiment wizard. Point it at any project directory that
contains Claude Code tools and click **Run** to start the pipeline.

### Build

```bash
npm run build
```

## Metrics

Each component in the report receives:

| Metric | Description |
|--------|-------------|
| **Trigger Rate** | Percentage of scenarios where the component was correctly invoked |
| **Accuracy** | Percentage of runs where the task completed successfully |
| **Quality** | LLM judge score (0–10) averaged across all runs |
| **Tool Lift** | Score delta between `with_tools` and `without_tools` runs |
| **False Positives** | Runs where the tool was invoked but should not have been |
| **False Negatives** | Runs where the tool was not invoked but should have been |

## Project Structure

```
simulab/
├── src/
│   ├── main/                     # Electron main process
│   │   ├── index.ts              # App entry, window creation
│   │   ├── ipc.ts                # IPC handler registration
│   │   ├── pty-manager.ts        # PTY session management
│   │   ├── eval-analysis.ts      # Component discovery
│   │   ├── eval-generation.ts    # Scenario synthesis
│   │   ├── eval-execution.ts     # Run orchestration
│   │   ├── eval-pty-runner.ts    # Single run execution
│   │   ├── eval-claude-turn.ts   # Claude streaming
│   │   ├── eval-persona.ts       # Persona simulation
│   │   ├── eval-evaluation.ts    # Scoring + LLM judge
│   │   ├── eval-worktree.ts      # Git worktree setup
│   │   ├── eval-store.ts         # Experiment persistence
│   │   └── eval-ipc.ts           # Eval IPC handlers
│   ├── renderer/                 # React renderer
│   │   ├── components/evals/     # Experiment UI (wizard, grid, report)
│   │   └── hooks/                # useExperimentStore, useEvalStep
│   ├── shared/
│   │   └── eval-types.ts         # Shared types (Experiment, Run, Report)
│   └── preload/
│       └── index.ts              # Context bridge
└── STYLE_GUIDE.md
```

## Tech Stack

- **Electron 30** + **electron-vite**
- **React 19** + **TypeScript 5**
- **shadcn/ui** + **Tailwind CSS v4**
- **electron-store** for experiment persistence
- **node-pty** for Claude Code PTY sessions

## Contributing

1. **Fork** this repository
2. **Read** [STYLE_GUIDE.md](STYLE_GUIDE.md) for code conventions
3. **Create** a branch for your change
4. **Test** with `npm run dev`
5. **Submit** a Pull Request

Keep each file under 200 lines. Use named exports only. No inline comments
between lines of code — the code should be self-explanatory.

---

<div align="center">

Copyright 2025-2026, Adonai Vera · [Apache 2.0 License](LICENSE)

</div>
