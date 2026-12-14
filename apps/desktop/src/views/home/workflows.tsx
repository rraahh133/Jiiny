import type { ReactNode } from "react";
import {
  CodeScanIcon,
  FlaskIcon,
  KanbanIcon,
  LayersIcon,
  ReportIcon,
  ResearchIcon,
} from "./HomeIcons";

export type WorkflowAction = "prompt" | "schedules" | "board";

export interface Workflow {
  id: string;
  title: string;
  description: string;
  hint: string;
  icon: ReactNode;
  action: WorkflowAction;
  prompt: string;
}

export const WORKFLOWS: Workflow[] = [
  {
    id: "review",
    title: "Review a codebase",
    description: "Map the structure, spot risks and summarize the architecture.",
    hint: "read_file · search",
    icon: <CodeScanIcon />,
    action: "prompt",
    prompt:
      "Review this codebase: map its folder structure and main modules, point out the riskiest code and missing tests, and finish with a short architecture summary.",
  },
  {
    id: "research",
    title: "Research & summarize",
    description: "Read sources from the web and write a cited brief.",
    hint: "fetch_url · memory_add",
    icon: <ResearchIcon />,
    action: "prompt",
    prompt:
      "Research the following topic using fetch_url, compare at least three sources and write a concise brief with citations into notes/research.md: ",
  },
  {
    id: "refactor",
    title: "Refactor with subagents",
    description: "A coordinator splits the work and delegates in parallel.",
    hint: "delegate · claim_paths",
    icon: <LayersIcon />,
    action: "prompt",
    prompt:
      "Act as a coordinator. Split this refactor into independent parts, delegate each part to a subagent with a clear role, make every subagent claim the paths it edits, then verify and summarize the result: ",
  },
  {
    id: "tests",
    title: "Write tests",
    description: "Find untested code, add tests and run them until green.",
    hint: "write_file · run_shell",
    icon: <FlaskIcon />,
    action: "prompt",
    prompt:
      "Find the most important untested functions in this workspace, write tests for them, run the test command and fix failures until the suite passes. Report what you covered.",
  },
  {
    id: "report",
    title: "Daily report",
    description: "Schedule an agent that writes a status report every day.",
    hint: "scheduler",
    icon: <ReportIcon />,
    action: "schedules",
    prompt: "",
  },
  {
    id: "board",
    title: "Plan a task board",
    description: "Break a goal into tasks the agents can run one by one.",
    hint: "board · task_run",
    icon: <KanbanIcon />,
    action: "board",
    prompt: "",
  },
];
