import type { CSSProperties, ReactNode } from "react";

/** Drawings for "How one tap works". They use only the brand colours; the movement is in motion.css. */
const i = (n: number) => ({ "--i": n }) as CSSProperties;

function Scene({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 320" role="img" aria-label={label} className="h-auto w-full">
      <circle cx="200" cy="160" r="158" fill="url(#g-halo)" />
      {children}
    </svg>
  );
}

/** The colours of the drawings, once per page: every drawing is there twice (computer and phone), and a hidden copy's colours don't work. */
export function SceneColours() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        <linearGradient id="g-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--deep-blue)" />
          <stop offset="0.55" stopColor="var(--electric-blue)" />
          <stop offset="1" stopColor="var(--sky-blue)" />
        </linearGradient>
        <radialGradient id="g-halo">
          <stop offset="0" stopColor="var(--electric-blue)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--electric-blue)" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function QrBlock({ x, y, s }: { x: number; y: number; s: number }) {
  const u = s / 9;
  const on = ["eee.x.eee", "e.e.x.e.e", "eee...eee", "..x.xx.x.", "xx.x..x.x", ".x.xx.xx.", "eee.x..x.", "e.e..xx.x", "eee.x.x.."];
  return (
    <g fill="var(--deep-blue)">
      <rect x={x - u} y={y - u} width={s + 2 * u} height={s + 2 * u} rx={u * 1.4} fill="#fff" />
      {on.flatMap((row, r) => [...row].map((c, k) => (c === "." ? null : <rect key={`${r}-${k}`} x={x + k * u} y={y + r * u} width={u * 0.96} height={u * 0.96} rx={u * 0.2} />)))}
    </g>
  );
}

const PhoneBody = ({ children, x, y, turn = 0 }: { children?: ReactNode; x: number; y: number; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect width="112" height="212" rx="20" fill="var(--night)" stroke="var(--night-line)" strokeWidth="2" />
    <rect x="7" y="7" width="98" height="198" rx="14" fill="#fff" />
    <rect x="41" y="12" width="30" height="7" rx="3.5" fill="var(--night)" />
    {children}
  </g>
);

export function TapScene() {
  return (
    <Scene label="A phone is held to a card, and the card answers">
      <ellipse cx="196" cy="284" rx="140" ry="14" fill="#000" opacity="0.35" />
      <g transform="rotate(-8 130 190)">
        <rect x="52" y="120" width="186" height="120" rx="14" fill="url(#g-card)" />
        <rect x="52" y="120" width="186" height="120" rx="14" fill="none" stroke="#fff" strokeOpacity="0.35" />
        <QrBlock x={72} y={148} s={60} />
        <rect x="154" y="144" width="62" height="8" rx="4" fill="#fff" opacity="0.95" />
        <rect x="154" y="160" width="44" height="6" rx="3" fill="#fff" opacity="0.6" />
      </g>
      {[0, 1, 2].map((n) => (
        <path key={n} className="wave" style={i(n)} d={`M ${206 + n * 15} ${166 - n * 11} a ${34 + n * 15} ${34 + n * 15} 0 0 1 ${20 + n * 7} ${36 + n * 15}`} fill="none" stroke="var(--sky-blue)" strokeWidth="6" strokeLinecap="round" />
      ))}
      <g className="nudge">
        <PhoneBody x={262} y={36} turn={14}>
          <circle cx="56" cy="92" r="26" fill="var(--mist)" />
          <path d="M44 92l9 9 17-18" pathLength={1} className="draw" fill="none" stroke="var(--electric-blue)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="24" y="134" width="64" height="9" rx="4.5" fill="var(--blue-pale)" />
          <rect x="34" y="150" width="44" height="7" rx="3.5" fill="var(--mist)" />
        </PhoneBody>
      </g>
    </Scene>
  );
}

export function CheckScene() {
  return (
    <Scene label="TapFX checks that the card is active and counts the scan">
      <g>
        <rect x="58" y="76" width="140" height="168" rx="18" fill="var(--night)" stroke="var(--night-line)" strokeWidth="2" />
        <QrBlock x={83} y={102} s={90} />
        <rect x="76" y="98" width="104" height="5" rx="2.5" fill="var(--sky-blue)" className="scan-bar" />
        <rect x="88" y="216" width="80" height="9" rx="4.5" fill="var(--night-soft)" />
      </g>
      <g transform="translate(226 58)">
        <path d="M62 0l56 20v44c0 38-24 62-56 76C30 126 6 102 6 64V20z" fill="url(#g-card)" stroke="#fff" strokeOpacity="0.4" strokeWidth="2" />
        <path d="M38 66l17 18 32-36" pathLength={1} className="draw" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g transform="translate(226 216)">
        <rect width="126" height="58" rx="14" fill="#fff" />
        <text x="14" y="22" fontSize="11" fontWeight="600" fill="var(--night-soft)">
          Scans this week
        </text>
        {[16, 24, 14, 28, 20, 30].map((h, n) => (
          <rect key={n} x={14 + n * 17} y={52 - h * 0.8} width="11" height={h * 0.8} rx="3" fill={n === 5 ? "var(--electric-blue)" : "var(--blue-pale)"} className={n === 5 ? "pop" : undefined} style={i(1)} />
        ))}
      </g>
    </Scene>
  );
}

export function OpenScene() {
  const rows = ["Google review", "WhatsApp", "Instagram", "Pay by UPI"];
  return (
    <Scene label="The owner's page opens on the phone with its links">
      <ellipse cx="200" cy="298" rx="96" ry="10" fill="#000" opacity="0.35" />
      <g transform="translate(132 14)">
        <rect width="136" height="278" rx="24" fill="var(--night)" stroke="var(--night-line)" strokeWidth="2" />
        <rect x="8" y="8" width="120" height="262" rx="17" fill="url(#g-card)" />
        <circle cx="68" cy="58" r="21" fill="#fff" />
        <text x="68" y="65" textAnchor="middle" fontSize="18" fontWeight="800" fontStyle="italic" fill="var(--electric-blue)">
          SC
        </text>
        <rect x="38" y="89" width="60" height="8" rx="4" fill="#fff" />
        {rows.map((t, n) => (
          <g key={t} className="pop" style={i(n + 1)}>
            <rect x="18" y={110 + n * 37} width="100" height="29" rx="9" fill="#fff" />
            <circle cx="33" cy={124.5 + n * 37} r="6" fill="var(--electric-blue)" />
            <text x="44" y={128 + n * 37} fontSize="9.5" fontWeight="600" fill="#000">
              {t}
            </text>
          </g>
        ))}
      </g>
      {[
        [70, 84],
        [334, 104],
        [64, 212],
        [338, 224],
      ].map(([x, y], n) => (
        <path key={n} className="pop" style={i(n * 2)} d={`M${x} ${y - 12}l3.4 8.6L${x + 12} ${y}l-8.6 3.4L${x} ${y + 12}l-3.4-8.6L${x - 12} ${y}l8.6-3.4z`} fill="var(--sky-blue)" />
      ))}
    </Scene>
  );
}

export function ChangeScene() {
  return (
    <Scene label="The owner picks another link, and the same card opens it">
      <g transform="translate(34 66)">
        <rect width="186" height="200" rx="18" fill="#fff" />
        <text x="18" y="31" fontSize="14" fontWeight="700" fill="#000">
          My Cards
        </text>
        <rect x="10" y="42" width="166" height="44" rx="12" fill="var(--mist)" stroke="var(--electric-blue)" strokeWidth="2" className="swap-pick" />
        {["Google reviews", "Festival offer", "Instagram"].map((t, n) => (
          <g key={t}>
            <circle cx="32" cy={64 + n * 54} r="8" fill="var(--electric-blue)" opacity={0.9 - n * 0.2} />
            <text x="50" y={69 + n * 54} fontSize="14" fontWeight="600" fill="#000">
              {t}
            </text>
          </g>
        ))}
      </g>
      <path d="M232 166c22 0 20-2 40-2" pathLength={1} className="draw" fill="none" stroke="var(--sky-blue)" strokeWidth="5" strokeLinecap="round" />
      <g className="float">
        <rect x="278" y="92" width="96" height="148" rx="13" fill="url(#g-card)" stroke="#fff" strokeOpacity="0.4" />
        <rect x="294" y="108" width="52" height="8" rx="4" fill="#fff" />
        <QrBlock x={301} y={136} s={50} />
        <rect x="298" y="212" width="56" height="7" rx="3.5" fill="#fff" opacity="0.7" />
      </g>
    </Scene>
  );
}
