type ArtProps = { className?: string };

export function CloudBank({ className }: ArtProps) {
  return (
    <svg className={className} viewBox="0 0 520 200" fill="none" aria-hidden="true">
      <path
        className="art-cloud-back"
        d="M40 170c-22 0-36-14-36-32 0-20 17-34 38-32 6-30 33-50 64-46 15-30 50-46 85-36 26 7 44 27 50 50 30-6 58 14 62 42 26 2 43 22 41 46-2 18-17 30-36 30H40Z"
      />
      <path
        className="art-cloud-front"
        d="M150 196c-18 0-30-11-30-26 0-16 14-28 31-26 5-24 27-40 52-37 12-24 40-37 68-29 21 6 35 22 40 40 25-5 47 11 50 34 21 1 35 18 33 37H150Z"
      />
    </svg>
  );
}

export function AgentBot({ className }: ArtProps) {
  return (
    <svg className={className} viewBox="0 0 200 210" fill="none" aria-hidden="true">
      <path className="art-rack-top" d="M40 172l60-17 60 17-60 17-60-17Z" />
      <path className="art-rack-left" d="M40 172v8l60 17v-8l-60-17Z" />
      <path className="art-rack-right" d="M160 172v8l-60 17v-8l60-17Z" />
      <path className="art-pad-ring" d="M64 172l36-10 36 10-36 10-36-10Z" />
      <path className="art-beam" d="M48 116l52 18 52-18 8 56-60 17-60-17 8-56Z" />
      <g className="art-agent-head">
        <path className="art-antenna" d="M100 50V18" />
        <circle className="art-eye" cx={100} cy={13} r={6} />
        <path className="art-rack-top" d="M30 50l70-20 70 20-70 20-70-20Z" />
        <path className="art-rack-left" d="M30 50v60l70 20V70L30 50Z" />
        <path className="art-rack-right" d="M170 50v60l-70 20V70l70-20Z" />
        <path className="art-visor" d="M40 66l50 14v26L40 92V66Z" />
        <ellipse className="art-eye" cx={55} cy={82} rx={4.5} ry={6} />
        <ellipse className="art-eye" cx={75} cy={88} rx={4.5} ry={6} />
        <path className="art-slot" d="M116 86l40-11M116 98l40-11M116 110l24-6.5" />
      </g>
    </svg>
  );
}

export function AgentNodes({ className }: ArtProps) {
  const satellites = [
    { x: 18, y: 22 },
    { x: 122, y: 26 },
    { x: 70, y: 108 },
  ];
  return (
    <svg className={className} viewBox="0 0 140 124" fill="none" aria-hidden="true">
      {satellites.map((n) => (
        <path key={`l${n.x}`} className="art-link" d={`M70 58L${n.x} ${n.y}`} />
      ))}
      {satellites.map((n) => (
        <g key={`n${n.x}`}>
          <circle className="art-box-top" cx={n.x} cy={n.y} r={9} />
          <circle className="art-eye" cx={n.x} cy={n.y} r={3} />
        </g>
      ))}
      <rect className="art-box-left" x={50} y={42} width={40} height={32} rx={9} />
      <rect className="art-visor" x={56} y={50} width={28} height={14} rx={5} />
      <circle className="art-eye" cx={64} cy={57} r={2.6} />
      <circle className="art-eye" cx={76} cy={57} r={2.6} />
    </svg>
  );
}

const DOTS = [
  { x: 8, y: 22, s: 10, d: 0 },
  { x: 22, y: 70, s: 6, d: 1.2 },
  { x: 47, y: 12, s: 7, d: 2.4 },
  { x: 71, y: 64, s: 12, d: 0.6 },
  { x: 88, y: 18, s: 8, d: 1.8 },
  { x: 94, y: 78, s: 5, d: 3 },
];

export function FloatingDots() {
  return (
    <div className="art-dots" aria-hidden="true">
      {DOTS.map((dot) => (
        <span
          key={`${dot.x}-${dot.y}`}
          className="art-dot"
          style={{
            left: `${dot.x}%`,
            top: `${dot.y}%`,
            width: dot.s,
            height: dot.s,
            animationDelay: `${dot.d}s`,
          }}
        />
      ))}
    </div>
  );
}

export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <CloudBank className="art-clouds art-clouds-left" />
      <CloudBank className="art-clouds art-clouds-right" />
      <AgentBot className="art-stack art-stack-left" />
      <AgentNodes className="art-box art-box-right" />
      <FloatingDots />
    </div>
  );
}
