import { useState } from "react";
import { ArrowUpDown } from "lucide-react";

import type { ComponentMetrics, DiscoveredComponent, ExecutionRun, EvalScenario } from "../../../shared/eval-types";

interface ReportComponentTableProps {
  metrics: ComponentMetrics[];
  components: DiscoveredComponent[];
  runs?: ExecutionRun[];
  scenarios?: EvalScenario[];
  prevMetrics?: ComponentMetrics[];
}

type SortKey = "name" | "triggerRate" | "accuracy" | "avgQuality" | "lift";

function avgTimeToFirst(componentId: string, metrics: ComponentMetrics[], runs: ExecutionRun[], scenarios: EvalScenario[]): number | null {
  const m = metrics.find((x) => x.componentId === componentId);
  if (!m) return null;
  const times = m.scenarioResults
    .map((sr) => runs.find((r) => r.scenarioId === sr.scenarioId && r.variant === "with_tools")?.timeToFirstToolCall)
    .filter((t): t is number => t !== null && t !== undefined);
  return times.length > 0 ? Math.round(times.reduce((s, t) => s + t, 0) / times.length) : null;
}

export function ReportComponentTable({ metrics, components, runs = [], scenarios = [], prevMetrics }: ReportComponentTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("lift");
  const [sortAsc, setSortAsc] = useState(false);

  const getName = (componentId: string) =>
    components.find((c) => c.id === componentId)?.name || componentId;

  const getAvgLift = (m: ComponentMetrics) => {
    if (m.scenarioResults.length === 0) return 0;
    return m.scenarioResults.reduce((s, r) => s + r.toolLift, 0) / m.scenarioResults.length;
  };

  const sorted = [...metrics].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case "name": cmp = getName(a.componentId).localeCompare(getName(b.componentId)); break;
      case "triggerRate": cmp = a.triggerRate - b.triggerRate; break;
      case "accuracy": cmp = a.accuracy - b.accuracy; break;
      case "avgQuality": cmp = a.avgQuality - b.avgQuality; break;
      case "lift": cmp = getAvgLift(a) - getAvgLift(b); break;
    }
    return sortAsc ? cmp : -cmp;
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  };

  const th: React.CSSProperties = {
    padding: "8px 12px", fontSize: 11, fontWeight: 600, color: "var(--text-muted)",
    textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer",
    userSelect: "none", whiteSpace: "nowrap",
  };
  const td: React.CSSProperties = { padding: "10px 12px", fontSize: 13, color: "var(--text)", borderTop: "1px solid var(--border)" };

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={th} onClick={() => handleSort("name")}>Component <ArrowUpDown size={10} style={{ verticalAlign: "middle" }} /></th>
            <th style={{ ...th, textAlign: "right" }}>Pass</th>
            <th style={{ ...th, textAlign: "right" }} onClick={() => handleSort("triggerRate")}>Trigger Rate <ArrowUpDown size={10} style={{ verticalAlign: "middle" }} /></th>
            <th style={{ ...th, textAlign: "right" }} onClick={() => handleSort("accuracy")}>Accuracy <ArrowUpDown size={10} style={{ verticalAlign: "middle" }} /></th>
            <th style={{ ...th, textAlign: "right" }} onClick={() => handleSort("avgQuality")}>Quality <ArrowUpDown size={10} style={{ verticalAlign: "middle" }} /></th>
            <th style={{ ...th, textAlign: "right" }} onClick={() => handleSort("lift")}>Tool Lift <ArrowUpDown size={10} style={{ verticalAlign: "middle" }} /></th>
            <th style={{ ...th, textAlign: "right" }}>t1 (ms)</th>
            <th style={{ ...th, textAlign: "right" }}>Scenarios</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((m) => {
            const lift = getAvgLift(m);
            const prev = prevMetrics?.find((p) => p.componentId === m.componentId);
            const delta = prev != null ? m.triggerRate - prev.triggerRate : null;
            const t1 = avgTimeToFirst(m.componentId, metrics, runs, scenarios);
            return (
              <tr key={m.componentId}>
                <td style={td}>
                  {getName(m.componentId)}
                  {m.refined && <span style={{ marginLeft: 6, fontSize: 10, color: "var(--accent)", fontWeight: 600 }}>REFINED</span>}
                </td>
                <td style={{ ...td, textAlign: "right" }}>
                  <span style={{ fontSize: 14, color: m.passed ? "var(--success)" : "var(--error)" }}>
                    {m.passed ? "✓" : "✗"}
                  </span>
                </td>
                <td style={{ ...td, textAlign: "right" }}>
                  {(m.triggerRate * 100).toFixed(0)}%
                  {delta != null && (
                    <span style={{ marginLeft: 4, fontSize: 10, color: delta >= 0 ? "var(--success)" : "var(--error)" }}>
                      {delta >= 0 ? "↑" : "↓"}{Math.abs(delta * 100).toFixed(0)}
                    </span>
                  )}
                </td>
                <td style={{ ...td, textAlign: "right" }}>{(m.accuracy * 100).toFixed(0)}%</td>
                <td style={{ ...td, textAlign: "right" }}>{m.avgQuality.toFixed(1)}</td>
                <td style={{ ...td, textAlign: "right", color: lift > 0 ? "var(--success)" : lift < 0 ? "var(--error)" : "var(--text-muted)", fontWeight: 600 }}>
                  {lift > 0 ? "+" : ""}{lift.toFixed(1)}
                </td>
                <td style={{ ...td, textAlign: "right", color: "var(--text-muted)" }}>
                  {t1 != null ? t1.toLocaleString() : "—"}
                </td>
                <td style={{ ...td, textAlign: "right", color: "var(--text-muted)" }}>{m.scenarioResults.length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
