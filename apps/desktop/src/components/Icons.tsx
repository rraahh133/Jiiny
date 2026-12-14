type IconProps = { size?: number; className?: string };

const svgProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
});

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#141821" stroke="#4c8dff" strokeWidth="2.5" />
      <path
        d="M39 17v23c0 7-4.5 11.5-11.5 11.5-4.5 0-8-1.9-10-5l4.5-3.3c1.2 1.9 3 3 5.2 3 3.5 0 5.8-2.2 5.8-6.2V17h6z"
        fill="#eef2f7"
      />
      <circle cx="23" cy="20" r="3" fill="#4c8dff" />
    </svg>
  );
}

export const ChatIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.4-4.1-1L3 21l1.5-5.1A8.5 8.5 0 1 1 21 12Z" />
  </svg>
);

export const OrchestraIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <circle cx="12" cy="5" r="2.5" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="18.5" r="2.5" />
    <path d="M12 7.5v4.5M12 12l-5 4.2M12 12l5 4.2" />
  </svg>
);

export const BoardIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <rect x="3" y="4" width="5" height="16" rx="1" />
    <rect x="10" y="4" width="5" height="10" rx="1" />
    <rect x="17" y="4" width="4" height="13" rx="1" />
  </svg>
);

export const MemoryIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <ellipse cx="12" cy="6" rx="8" ry="3" />
    <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6" />
    <path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
  </svg>
);

export const ScheduleIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </svg>
);

export const SettingsIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M4 7h16M4 17h16" />
    <circle cx="9" cy="7" r="2.5" fill="var(--bg-rail)" />
    <circle cx="15" cy="17" r="2.5" fill="var(--bg-rail)" />
  </svg>
);

export const PlusIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const TrashIcon = ({ size = 14, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

export const FolderIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
  </svg>
);

export const SendIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" />
  </svg>
);

export const StopIcon = ({ size = 14, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />
  </svg>
);

export const PlayIcon = ({ size = 14, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <polygon points="6,4 20,12 6,20" fill="currentColor" stroke="none" />
  </svg>
);

export const ActivityIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);

export const SunIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const MoonIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
  </svg>
);

export const ChevronIcon = ({ size = 14, open }: { size?: number; open: boolean }) => (
  <svg
    {...svgProps(size)}
    style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.12s ease" }}
  >
    <polyline points="9 6 15 12 9 18" />
  </svg>
);

export const AlertIcon = ({ size = 14, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M10.3 3.9 1.8 18.5A2 2 0 0 0 3.5 21.5h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4M12 17h.01" />
  </svg>
);

export const LockIcon = ({ size = 13, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const CloseIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const RefreshIcon = ({ size = 14, className }: IconProps) => (
  <svg {...svgProps(size, className)}>
    <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);
