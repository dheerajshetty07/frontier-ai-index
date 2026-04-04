import { Cpu, Shield, Code2, Brain, Layers } from "lucide-react";

export const AXES = [
  { key: "compute", label: "Compute", icon: Cpu, color: "#6272f1" },
  { key: "safety", label: "Safety", icon: Shield, color: "#34d399" },
  { key: "openness", label: "Openness", icon: Code2, color: "#22d3ee" },
  { key: "modality", label: "Modality", icon: Brain, color: "#f59e0b" },
  { key: "research", label: "Research", icon: Layers, color: "#a78bfa" },
] as const;
