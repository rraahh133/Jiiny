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

export function ServerStack({ className }: ArtProps) {
  const rows = [0, 1, 2];
  return (
    <svg className={className} viewBox="0 0 200 210" fill="none" aria-hidden="true">
      {rows.map((i) => {
        const y = 30 + i * 52;
        return (
          <g key={i} className="art-rack">
            <path className="art-rack-top" d={`M20 ${y}l80-22 80 22-80 22-80-22Z`} />
            <path className="art-rack-left" d={`M20 ${y}v30l80 22v-30L20 ${y}Z`} />
            <path className="art-rack-right" d={`M180 ${y}v30l-80 22v-30l80-22Z`} />
            <circle className="art-led" cx={36} cy={y + 18} r={3} />
            <circle className="art-led art-led-dim" cx={48} cy={y + 21.5} r={3} />
            <circle className="art-led art-led-dim" cx={60} cy={y + 25} r={3} />
            <path className="art-slot" d={`M112 ${y + 30}l52-14`} />
          </g>
        );
      })}
    </svg>
  );
}

export function IsoBox({ className }: ArtProps) {
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path className="art-box-top" d="M60 14l44 18-44 18-44-18 44-18Z" />
      <path className="art-box-left" d="M16 32v46l44 20V50L16 32Z" />
      <path className="art-box-right" d="M104 32v46L60 98V50l44-18Z" />
      <path className="art-box-line" d="M38 41v46M82 41v46" />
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
      <ServerStack className="art-stack art-stack-left" />
      <IsoBox className="art-box art-box-right" />
      <FloatingDots />
    </div>
  );
}
