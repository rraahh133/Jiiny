export interface JiinyMarkProps {
  size?: number;
  className?: string;
}

export function JiinyMark({ size = 36, className }: JiinyMarkProps) {
  const compact = size <= 20;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      stroke="currentColor"
      strokeWidth={compact ? 13 : 10}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M138 18 L92 31 L92 180 L58 170 L58 130 L22 140 L22 205 L138 238 Z" />
      <path d="M138 18 L234 45 L234 211 L138 238" />
      {compact ? (
        <line x1="186" y1="32" x2="186" y2="224" />
      ) : (
        <>
          <path d="M138 46 L170 55 L170 201 L138 210" />
          <line x1="202" y1="36" x2="202" y2="220" />
        </>
      )}
    </svg>
  );
}

export function JiinyAvatar({ size = 28 }: { size?: number }) {
  const markSize = Math.round(size * 0.66);
  return (
    <span className="jiiny-avatar" style={{ width: size, height: size }} aria-hidden="true">
      <JiinyMark size={markSize} />
    </span>
  );
}
