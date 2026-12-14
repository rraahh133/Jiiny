import { AgentWorkerIcon, LockIcon, OrchestraIcon } from "../../components/Icons";
import { ArrowRightIcon, UserIcon } from "./HomeIcons";

const STEPS = [
  {
    icon: <UserIcon size={16} />,
    title: "You",
    text: "Describe the goal once, in plain language.",
  },
  {
    icon: <OrchestraIcon size={16} />,
    title: "Coordinator",
    text: "Plans the work and delegates parts with a role each.",
  },
  {
    icon: <AgentWorkerIcon size={16} />,
    title: "Subagents",
    text: "Run in parallel, up to the limit you set.",
    roles: ["researcher", "coder", "tester"],
  },
];

export function HowItWorks({ onOpenOrchestra }: { onOpenOrchestra: () => void }) {
  return (
    <section className="card home-panel how-panel" aria-label="How Jiiny orchestrates">
      <div className="home-panel-head">
        <span className="eyebrow">How Jiiny orchestrates</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenOrchestra}>
          Open Orchestra
          <ArrowRightIcon size={14} />
        </button>
      </div>

      <ol className="how-pipeline">
        {STEPS.map((step, i) => (
          <li className="how-node" key={step.title}>
            <div className="how-node-head">
              <div className="icon-tile icon-tile-sm">{step.icon}</div>
              <span className="mono how-node-num">0{i + 1}</span>
            </div>
            <div className="how-step-title">{step.title}</div>
            <div className="how-step-text">{step.text}</div>
            {step.roles ? (
              <div className="how-roles">
                {step.roles.map((role) => (
                  <span key={role} className="how-role mono">
                    <span className="how-role-dot" />
                    {role}
                  </span>
                ))}
              </div>
            ) : null}
            {i < STEPS.length - 1 ? (
              <span className="how-arrow" aria-hidden="true">
                <ArrowRightIcon size={14} />
              </span>
            ) : null}
          </li>
        ))}
      </ol>

      <div className="how-claims">
        <LockIcon size={13} />
        <span>
          Every subagent claims the files it writes. A second writer is blocked and the conflict is
          shown live, so parallel agents never overwrite each other.
        </span>
      </div>
    </section>
  );
}
