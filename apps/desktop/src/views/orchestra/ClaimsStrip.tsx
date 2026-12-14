import { AlertIcon, LockIcon } from "../../components/Icons";
import type { PathConflictRecord } from "../../types";

interface ClaimsStripProps {
  claims: Record<string, string[]>;
  conflicts: PathConflictRecord[];
  sessionLabels: Record<string, string>;
}

export function ClaimsStrip({ claims, conflicts, sessionLabels }: ClaimsStripProps) {
  const claimEntries = Object.entries(claims).filter(([, paths]) => paths.length > 0);
  const labelFor = (id: string) => sessionLabels[id] ?? id.slice(0, 10);

  return (
    <div className="claims-strip" aria-label="Path claims and conflicts">
      <div className="claims-group">
        <span className="eyebrow">Active Claims</span>
        {claimEntries.length === 0 ? (
          <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
            none
          </span>
        ) : (
          claimEntries.flatMap(([sid, paths]) =>
            paths.map((p) => (
              <span key={`${sid}:${p}`} className="claim-pill">
                <LockIcon size={12} />
                <span>{p}</span>
                <span className="claim-owner">({labelFor(sid)})</span>
              </span>
            ))
          )
        )}
      </div>

      {conflicts.length > 0 ? (
        <div className="claims-group">
          <span className="eyebrow-pill">Conflicts</span>
          {conflicts.slice(-5).map((c) => (
            <span key={c.id} className="claim-pill conflict">
              <AlertIcon size={12} />
              <span>{c.paths.join(", ")}</span>
              <span>
                {labelFor(c.sessionId)} blocked by {labelFor(c.heldBy)}
              </span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
