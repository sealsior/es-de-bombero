import React from 'react';

export const EdbLogoSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 360 120" className={className} shapeRendering="crispEdges" aria-label="ES DE BOMBERO">
    {/* Dark pixel shadow */}
    <rect x="34" y="14" width="84" height="36" fill="#0f172a" />
    <rect x="234" y="14" width="84" height="36" fill="#0f172a" />
    {/* ES */}
    <text
      x="76"
      y="43"
      textAnchor="middle"
      fill="#fef08a"
      stroke="#0f172a"
      strokeWidth="6"
      paintOrder="stroke"
      fontFamily="'Press Start 2P', monospace"
      fontSize="26"
    >
      ES
    </text>
    {/* DE */}
    <text
      x="276"
      y="43"
      textAnchor="middle"
      fill="#fef08a"
      stroke="#0f172a"
      strokeWidth="6"
      paintOrder="stroke"
      fontFamily="'Press Start 2P', monospace"
      fontSize="26"
    >
      DE
    </text>

    {/* Central Red EDB Shield Crest */}
    <polygon points="180,4 216,18 212,50 180,62 148,50 144,18" fill="#0f172a" />
    <polygon points="180,8 212,20 208,47 180,57 152,47 148,20" fill="#dc2626" />
    <polygon points="180,12 206,22 203,44 180,52 157,44 154,22" fill="#b91c1c" />
    <text
      x="180"
      y="38"
      textAnchor="middle"
      fill="#ffffff"
      stroke="#0f172a"
      strokeWidth="3"
      paintOrder="stroke"
      fontFamily="'Press Start 2P', monospace"
      fontSize="14"
    >
      EDB
    </text>

    {/* BOMBERO gradient fire lettering */}
    <defs>
      <linearGradient id="fireGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="45%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#dc2626" />
      </linearGradient>
    </defs>
    <text
      x="180"
      y="108"
      textAnchor="middle"
      fill="url(#fireGrad)"
      stroke="#0f172a"
      strokeWidth="9"
      paintOrder="stroke"
      fontFamily="'Press Start 2P', monospace"
      fontSize="37"
    >
      BOMBERO
    </text>
  </svg>
);

export const EdbPortraitSvg: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 32 32" className={className} shapeRendering="crispEdges">
    <rect width="32" height="32" fill="#1e293b" />
    {/* Esclavina (light brown neck shroud) */}
    <rect x="6" y="16" width="20" height="13" fill="#8c5e2b" />
    <rect x="8" y="15" width="16" height="12" fill="#b88346" />
    {/* Jacket collar */}
    <rect x="7" y="26" width="18" height="6" fill="#18181b" />
    <rect x="9" y="27" width="14" height="2" fill="#facc15" />
    {/* Helmet */}
    <rect x="7" y="4" width="18" height="9" fill="#0f172a" />
    <rect x="13" y="2" width="6" height="4" fill="#facc15" />
    <rect x="8" y="7" width="3" height="2" fill="#facc15" />
    <rect x="21" y="7" width="3" height="2" fill="#facc15" />
    <rect x="5" y="12" width="22" height="2" fill="#090a0f" />
    {/* Red EDB shield */}
    <rect x="12" y="5" width="8" height="7" fill="#dc2626" />
    <rect x="13" y="7" width="6" height="3" fill="#ffffff" />
    {/* SCBA Full-face Mask */}
    <rect x="10" y="13" width="12" height="11" fill="#374151" />
    <rect x="11" y="14" width="10" height="5" fill="#6b7280" />
    <rect x="12" y="15" width="2" height="3" fill="#f8fafc" />
    <rect x="13" y="20" width="6" height="5" fill="#4b5563" />
  </svg>
);

export const EdbHeroFullSvg: React.FC<{ className?: string }> = ({ className = 'w-28 h-36' }) => (
  <svg viewBox="0 0 40 48" className={className} shapeRendering="crispEdges" aria-label="Bombero EDB">
    {/* Shadow */}
    <ellipse cx="20" cy="45" rx="11" ry="2.5" fill="#090d16" opacity="0.7" />
    {/* Yellow SCBA air tank behind shoulders */}
    <rect x="8" y="16" width="6" height="14" fill="#eab308" stroke="#090b10" strokeWidth="1" />
    <rect x="10" y="14" width="3" height="2" fill="#94a3b8" />
    {/* Helmet */}
    <rect x="12" y="3" width="16" height="8" fill="#141720" stroke="#090b10" strokeWidth="1" />
    <rect x="17" y="1" width="6" height="3" fill="#facc15" />
    <rect x="10" y="10" width="20" height="2.5" fill="#0f1219" />
    {/* Red EDB shield */}
    <rect x="17" y="4" width="6" height="6" fill="#dc2626" />
    <rect x="18" y="6" width="4" height="2" fill="#ffffff" />
    {/* Tan esclavina + SCBA mask */}
    <rect x="12" y="12" width="16" height="7" fill="#b88346" />
    <rect x="14" y="12" width="12" height="7" fill="#374151" />
    <rect x="15" y="13" width="10" height="4" fill="#64748b" />
    <rect x="16" y="13.5" width="3" height="2" fill="#f8fafc" />
    {/* Torso turnout jacket */}
    <rect x="11" y="19" width="18" height="15" fill="#1e2430" stroke="#090b10" strokeWidth="1" />
    <rect x="11" y="23" width="18" height="3" fill="#facc15" />
    <rect x="11" y="29" width="18" height="2" fill="#ca8a04" />
    {/* Brown belt + buckle */}
    <rect x="11" y="31" width="18" height="3" fill="#784421" />
    <rect x="18" y="31" width="4" height="3" fill="#cbd5e1" />
    {/* Flashlight */}
    <rect x="23" y="20" width="3" height="5" fill="#dc2626" />
    <rect x="23" y="19" width="3" height="1.5" fill="#f8fafc" />
    {/* Arms holding silver nozzle (pitón) */}
    <rect x="26" y="21" width="7" height="5" fill="#252b38" stroke="#090b10" strokeWidth="1" />
    <rect x="29" y="21" width="4" height="5" fill="#c28144" />
    <rect x="32" y="21" width="6" height="4" fill="#cbd5e1" stroke="#090b10" strokeWidth="0.8" />
    <rect x="36" y="20" width="2" height="6" fill="#38bdf8" />
    {/* Legs & boots */}
    <rect x="12" y="34" width="6" height="9" fill="#161a23" stroke="#090b10" strokeWidth="1" />
    <rect x="22" y="34" width="6" height="9" fill="#252b38" stroke="#090b10" strokeWidth="1" />
    <rect x="12" y="39" width="6" height="2" fill="#facc15" />
    <rect x="22" y="39" width="6" height="2" fill="#facc15" />
    <rect x="11" y="42" width="8" height="3" fill="#0f1219" />
    <rect x="21" y="42" width="8" height="3" fill="#0f1219" />
    <rect x="25" y="42" width="4" height="2" fill="#facc15" />
  </svg>
);

export const EdbHelmetGroundSvg: React.FC<{ className?: string }> = ({ className = 'w-28 h-20' }) => (
  <svg viewBox="0 0 48 32" className={className} shapeRendering="crispEdges">
    <ellipse cx="24" cy="27" rx="18" ry="4" fill="#090d16" />
    <rect x="12" y="10" width="24" height="12" fill="#14161d" />
    <rect x="20" y="6" width="8" height="5" fill="#facc15" />
    <rect x="13" y="14" width="4" height="3" fill="#facc15" />
    <rect x="31" y="14" width="4" height="3" fill="#facc15" />
    <rect x="8" y="21" width="32" height="4" fill="#0c0e14" />
    <rect x="10" y="22" width="28" height="1" fill="#334155" />
    {/* Red EDB shield */}
    <polygon points="24,10 29,13 28,20 20,20 19,13" fill="#dc2626" />
    <text x="24" y="17.5" textAnchor="middle" fill="#ffffff" fontFamily="monospace" fontWeight="bold" fontSize="5">
      EDB
    </text>
  </svg>
);

export const HeartPixelSvg: React.FC<{ state: 'FULL' | 'HALF' | 'EMPTY'; className?: string }> = ({
  state,
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    <path
      d="M3 2h3v1h1v1h2V3h1V2h3v1h1v4h-1v2h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V9H3V7H2V3h1V2z"
      fill="#0f172a"
    />
    {state === 'EMPTY' ? (
      <path d="M4 3h2v1h1v1h2V4h1V3h2v1h1v3h-1v2h-1v1h-1v1H9v1H7v-1H6v-1H5V9H4V7H3V4h1V3z" fill="#334155" />
    ) : state === 'FULL' ? (
      <>
        <path d="M4 3h2v1h1v1h2V4h1V3h2v1h1v3h-1v2h-1v1h-1v1H9v1H7v-1H6v-1H5V9H4V7H3V4h1V3z" fill="#dc2626" />
        <rect x="4" y="4" width="2" height="2" fill="#fca5a5" />
      </>
    ) : (
      <>
        <path d="M4 3h2v1h1v1h2V4h1V3h2v1h1v3h-1v2h-1v1h-1v1H9v1H7v-1H6v-1H5V9H4V7H3V4h1V3z" fill="#334155" />
        <path d="M4 3h2v1h1v1h1v7H7v-1H6v-1H5V9H4V7H3V4h1V3z" fill="#eab308" />
        <rect x="4" y="4" width="2" height="2" fill="#fef08a" />
      </>
    )}
  </svg>
);

export const KittenIconSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    <rect x="3" y="2" width="3" height="3" fill="#f97316" />
    <rect x="10" y="2" width="3" height="3" fill="#f97316" />
    <rect x="3" y="4" width="10" height="9" fill="#f97316" />
    <rect x="4" y="9" width="8" height="4" fill="#ffedd5" />
    <rect x="5" y="7" width="2" height="2" fill="#0f172a" />
    <rect x="9" y="7" width="2" height="2" fill="#0f172a" />
    <rect x="7" y="9" width="2" height="1" fill="#dc2626" />
  </svg>
);

export const CivilianIconSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    <rect x="5" y="2" width="6" height="5" fill="#fdba74" />
    <rect x="5" y="1" width="6" height="2" fill="#1c1917" />
    <rect x="6" y="4" width="1" height="1" fill="#0f172a" />
    <rect x="9" y="4" width="1" height="1" fill="#0f172a" />
    <rect x="3" y="8" width="10" height="7" fill="#78716c" />
  </svg>
);

export const FlameIconSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    <path d="M8 1h1v2h1v2h2v3h1v4h-1v2H4v-2H3V8h1V6h2V4h1V2h1V1z" fill="#ea580c" />
    <path d="M7 5h2v3h2v4H5V8h2V5z" fill="#facc15" />
    <rect x="7" y="9" width="2" height="3" fill="#fef9c3" />
  </svg>
);

export const HoseIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    <circle cx="10" cy="10" r="7" fill="none" stroke="#94a3b8" strokeWidth="3" />
    <circle cx="10" cy="10" r="4" fill="none" stroke="#64748b" strokeWidth="2" />
    <rect x="13" y="13" width="5" height="3" fill="#cbd5e1" />
    <rect x="16" y="12" width="2" height="5" fill="#38bdf8" />
  </svg>
);

export const AxeIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    <rect x="9" y="4" width="2" height="14" fill="#92400e" />
    <rect x="11" y="3" width="6" height="5" fill="#dc2626" />
    <rect x="15" y="3" width="2" height="5" fill="#e2e8f0" />
  </svg>
);

export const HalliganIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    <rect x="4" y="9" width="13" height="2" fill="#94a3b8" />
    <rect x="14" y="5" width="3" height="8" fill="#cbd5e1" />
    <rect x="17" y="5" width="2" height="2" fill="#e2e8f0" />
    <rect x="2" y="8" width="3" height="1" fill="#cbd5e1" />
    <rect x="2" y="11" width="3" height="1" fill="#cbd5e1" />
  </svg>
);

export const FireTruckSvg: React.FC<{ className?: string }> = ({ className = 'w-20 h-12' }) => (
  <svg viewBox="0 0 64 36" className={className} shapeRendering="crispEdges">
    <rect x="4" y="12" width="36" height="16" fill="#dc2626" stroke="#0f172a" strokeWidth="2" />
    <rect x="40" y="6" width="18" height="22" fill="#ef4444" stroke="#0f172a" strokeWidth="2" />
    <rect x="46" y="9" width="10" height="8" fill="#bae6fd" />
    <rect x="6" y="19" width="50" height="3" fill="#f8fafc" />
    <rect x="8" y="8" width="28" height="3" fill="#cbd5e1" />
    <rect x="46" y="2" width="4" height="4" fill="#38bdf8" />
    <rect x="50" y="2" width="4" height="4" fill="#facc15" />
    <rect x="10" y="24" width="10" height="10" fill="#18181b" stroke="#0f172a" strokeWidth="2" />
    <rect x="13" y="27" width="4" height="4" fill="#cbd5e1" />
    <rect x="44" y="24" width="10" height="10" fill="#18181b" stroke="#0f172a" strokeWidth="2" />
    <rect x="47" y="27" width="4" height="4" fill="#cbd5e1" />
  </svg>
);

export const HazmatPortraitSvg: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 32 32" className={className} shapeRendering="crispEdges">
    <rect width="32" height="32" fill="#0f172a" />
    {/* Lime-green encapsulated Level A chemical suit shoulders & hood */}
    <rect x="4" y="21" width="24" height="11" fill="#4d7c0f" />
    <rect x="6" y="22" width="20" height="10" fill="#84cc16" />
    <rect x="7" y="24" width="18" height="3" fill="#bef264" />
    <rect x="15" y="22" width="2" height="10" fill="#365314" />
    {/* Encapsulated hood */}
    <rect x="6" y="3" width="20" height="19" fill="#84cc16" />
    <rect x="7" y="4" width="18" height="3" fill="#bef264" />
    <rect x="6" y="18" width="20" height="4" fill="#65a30d" />
    {/* Panoramic dark visor & reflection */}
    <rect x="8" y="7" width="16" height="10" fill="#1e293b" />
    <rect x="9" y="8" width="14" height="8" fill="#0f172a" />
    <rect x="10" y="9" width="3" height="6" fill="#38bdf8" />
    <rect x="13" y="9" width="5" height="2" fill="#e0f2fe" />
    {/* Yellow HAZMAT badge */}
    <rect x="9" y="27" width="4" height="3" fill="#facc15" />
  </svg>
);

export const RubberMalletIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    {/* Black rubber conical plug */}
    <polygon points="2,14 6,10 6,17 2,15" fill="#111827" stroke="#cbd5e1" strokeWidth="0.6" />
    <rect x="3" y="12" width="2" height="2" fill="#4b5563" />
    {/* Black rubber mallet */}
    <rect x="12" y="8" width="3" height="10" fill="#1f2937" stroke="#94a3b8" strokeWidth="0.5" />
    <rect x="8" y="3" width="10" height="6" fill="#111827" stroke="#cbd5e1" strokeWidth="0.6" />
    <rect x="9" y="4" width="8" height="2" fill="#374151" />
  </svg>
);

export const DeconSprayerIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    {/* Emerald pressurized decon sprayer tank */}
    <rect x="4" y="7" width="6" height="10" fill="#10b981" stroke="#0f172a" strokeWidth="0.8" />
    <rect x="5" y="9" width="2" height="6" fill="#6ee7b7" />
    <rect x="5" y="4" width="4" height="3" fill="#facc15" stroke="#0f172a" strokeWidth="0.7" />
    {/* Spray wand + decon mist cone */}
    <rect x="8" y="5" width="7" height="2" fill="#cbd5e1" />
    <rect x="14" y="4" width="2" height="4" fill="#34d399" />
    <rect x="17" y="3" width="2" height="2" fill="#a7f3d0" />
    <rect x="17" y="6" width="2" height="2" fill="#ffffff" />
  </svg>
);

export const PortWorkerIconSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    {/* White hard hat */}
    <rect x="4" y="1" width="8" height="3" fill="#f8fafc" />
    <rect x="3" y="3" width="10" height="1" fill="#cbd5e1" />
    {/* Face */}
    <rect x="5" y="4" width="6" height="4" fill="#fdba74" />
    <rect x="6" y="5" width="1" height="1" fill="#0f172a" />
    <rect x="9" y="5" width="1" height="1" fill="#0f172a" />
    {/* Orange high-vis coveralls */}
    <rect x="3" y="8" width="10" height="7" fill="#f97316" />
    <rect x="3" y="11" width="10" height="2" fill="#fef08a" />
  </svg>
);

export const HazmatHazardIconSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    <polygon points="8,1 15,8 8,15 1,8" fill="#facc15" stroke="#0f172a" strokeWidth="1.2" />
    <rect x="7" y="4" width="2" height="5" fill="#0f172a" />
    <rect x="7" y="10" width="2" height="2" fill="#0f172a" />
  </svg>
);

export const RescuePortraitSvg: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 32 32" className={className} shapeRendering="crispEdges">
    <rect width="32" height="32" fill="#0f172a" />
    {/* Dark rescue neck shroud */}
    <rect x="7" y="16" width="18" height="11" fill="#1e3a5f" />
    {/* Orange rescue jacket collar + reflective yellow stripe */}
    <rect x="5" y="24" width="22" height="8" fill="#c2410c" />
    <rect x="7" y="25" width="18" height="7" fill="#f97316" />
    <rect x="7" y="27" width="18" height="2" fill="#facc15" />
    {/* Blue rescue helmet */}
    <rect x="7" y="4" width="18" height="9" fill="#1d4ed8" />
    <rect x="9" y="3" width="14" height="3" fill="#3b82f6" />
    <rect x="13" y="2" width="6" height="4" fill="#facc15" />
    <rect x="5" y="12" width="22" height="2" fill="#1e3a8a" />
    {/* Safety goggles + face */}
    <rect x="10" y="13" width="12" height="10" fill="#fdba74" />
    <rect x="10" y="14" width="12" height="5" fill="#0f172a" />
    <rect x="11" y="15" width="10" height="3" fill="#38bdf8" />
    <rect x="12" y="15" width="3" height="1" fill="#e0f2fe" />
    <rect x="13" y="20" width="6" height="2" fill="#7c2d12" />
  </svg>
);

export const RescueWedgeIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    {/* Stepped yellow rescue stabilization cribbing wedge */}
    <polygon points="2,16 17,16 17,8 9,12 2,14" fill="#facc15" stroke="#0f172a" strokeWidth="1" />
    <rect x="5" y="13" width="10" height="2" fill="#fef08a" />
    {/* Second stacked wedge */}
    <polygon points="4,9 15,9 15,4 9,6 4,7" fill="#eab308" stroke="#0f172a" strokeWidth="1" />
  </svg>
);

export const HydraulicSpreaderIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    {/* Blue hydraulic rescue cylinder body */}
    <rect x="2" y="8" width="9" height="5" fill="#1d4ed8" stroke="#0f172a" strokeWidth="0.9" />
    <rect x="3" y="9" width="7" height="1.5" fill="#60a5fa" />
    {/* Top handle */}
    <rect x="4" y="5" width="5" height="3" fill="#facc15" stroke="#0f172a" strokeWidth="0.7" />
    {/* Steel spreader jaws */}
    <polygon points="11,8 18,4 18,7 13,10" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.7" />
    <polygon points="11,13 18,17 18,14 13,11" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.7" />
  </svg>
);

export const CrashCarIconSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    <rect x="1" y="7" width="14" height="5" fill="#f97316" stroke="#0f172a" strokeWidth="0.8" />
    <rect x="4" y="4" width="7" height="3" fill="#38bdf8" stroke="#0f172a" strokeWidth="0.8" />
    <rect x="2" y="11" width="3" height="3" fill="#0f172a" />
    <rect x="11" y="11" width="3" height="3" fill="#0f172a" />
  </svg>
);

export const GersaPortraitSvg: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 32 32" className={className} shapeRendering="crispEdges">
    <rect width="32" height="32" fill="#082f49" />
    {/* Black/crimson GERSA drysuit shoulders */}
    <rect x="5" y="23" width="22" height="9" fill="#18181b" />
    <rect x="6" y="24" width="20" height="4" fill="#dc2626" />
    <rect x="8" y="28" width="16" height="2" fill="#facc15" />
    {/* Yellow dive cylinder top behind hood */}
    <rect x="4" y="14" width="4" height="10" fill="#eab308" />
    {/* Black neoprene dive hood */}
    <rect x="7" y="4" width="18" height="20" fill="#0f172a" />
    <rect x="8" y="5" width="16" height="3" fill="#1e293b" />
    {/* Full-face GERSA cyan visor */}
    <rect x="9" y="8" width="14" height="10" fill="#0284c7" />
    <rect x="10" y="9" width="12" height="8" fill="#38bdf8" />
    <rect x="11" y="10" width="4" height="3" fill="#e0f2fe" />
    {/* Regulator valve */}
    <rect x="12" y="18" width="8" height="5" fill="#475569" />
    <rect x="14" y="19" width="4" height="3" fill="#eab308" />
  </svg>
);

export const SonarIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    <rect x="2" y="8" width="8" height="4" fill="#eab308" stroke="#0f172a" strokeWidth="0.8" />
    <rect x="9" y="7" width="3" height="6" fill="#f8fafc" />
    <path d="M13 6 A5 5 0 0 1 13 14" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
    <path d="M16 4 A8 8 0 0 1 16 16" fill="none" stroke="#bae6fd" strokeWidth="1.4" />
  </svg>
);

export const DiveKnifeIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    <rect x="3" y="12" width="5" height="3" fill="#eab308" stroke="#0f172a" strokeWidth="0.8" />
    <polygon points="8,11 17,4 16,10 8,14" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.8" />
    <rect x="11" y="8" width="3" height="1.5" fill="#38bdf8" />
  </svg>
);

export const LiftBagIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    <path d="M4 11 Q10 1 16 11 Z" fill="#f97316" stroke="#0f172a" strokeWidth="0.9" />
    <rect x="6" y="7" width="8" height="2" fill="#fde047" />
    <rect x="9.5" y="11" width="1" height="6" fill="#cbd5e1" />
    <rect x="7" y="15" width="6" height="3" fill="#eab308" stroke="#0f172a" strokeWidth="0.7" />
  </svg>
);

export const DiverTargetIconSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    <circle cx="8" cy="8" r="6" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.2" />
    <rect x="5" y="5" width="6" height="6" fill="#f97316" />
    <rect x="6" y="6" width="4" height="2" fill="#fde047" />
  </svg>
);

export const UsarPortraitSvg: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 32 32" className={className} shapeRendering="crispEdges">
    <rect width="32" height="32" fill="#1c1917" />
    {/* Reflective orange USAR coveralls */}
    <rect x="4" y="23" width="24" height="9" fill="#c2410c" />
    <rect x="6" y="24" width="20" height="8" fill="#f97316" />
    <rect x="6" y="26" width="20" height="2" fill="#fde047" />
    <rect x="10" y="23" width="2" height="9" fill="#e2e8f0" />
    <rect x="20" y="23" width="2" height="9" fill="#e2e8f0" />
    {/* Blue USAR rescue helmet + front headlamp */}
    <rect x="7" y="4" width="18" height="9" fill="#1d4ed8" />
    <rect x="9" y="3" width="14" height="3" fill="#3b82f6" />
    <rect x="5" y="12" width="22" height="2" fill="#1e3a8a" />
    <rect x="13" y="6" width="6" height="4" fill="#0f172a" />
    <rect x="14" y="7" width="4" height="2" fill="#fef08a" />
    {/* Face + safety goggles + respirator mask */}
    <rect x="10" y="13" width="12" height="10" fill="#fdba74" />
    <rect x="10" y="14" width="12" height="4" fill="#0f172a" />
    <rect x="11" y="15" width="10" height="2" fill="#38bdf8" />
    <rect x="11" y="18" width="10" height="5" fill="#475569" />
    <rect x="13" y="19" width="6" height="3" fill="#94a3b8" />
  </svg>
);

export const GeophoneIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    {/* Handheld seismic geophone / fiber-optic console */}
    <rect x="2" y="6" width="7" height="10" fill="#eab308" stroke="#0f172a" strokeWidth="0.9" />
    <rect x="3" y="8" width="5" height="4" fill="#0f172a" />
    <rect x="4" y="9" width="3" height="2" fill="#34d399" />
    {/* Fiber probe & acoustic pulse rings */}
    <rect x="9" y="10" width="4" height="2" fill="#cbd5e1" />
    <circle cx="15" cy="11" r="2" fill="#34d399" />
    <path d="M15 6 A5 5 0 0 1 18 11" fill="none" stroke="#6ee7b7" strokeWidth="1.4" />
    <path d="M14 4 A7 7 0 0 1 19 11" fill="none" stroke="#a7f3d0" strokeWidth="1.1" />
  </svg>
);

export const ShoringIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    {/* Concrete slab top */}
    <rect x="2" y="2" width="16" height="3" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.8" />
    {/* Timber / steel T-shore prop */}
    <rect x="4" y="5" width="12" height="2" fill="#d97706" stroke="#0f172a" strokeWidth="0.7" />
    <rect x="8" y="7" width="4" height="10" fill="#b45309" stroke="#0f172a" strokeWidth="0.7" />
    <rect x="3" y="16" width="14" height="2" fill="#78350f" />
    {/* Orange INSARAG safety band */}
    <rect x="8" y="10" width="4" height="2" fill="#f97316" />
  </svg>
);

export const BreachLiftIconSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 20 20" className={className} shapeRendering="crispEdges">
    {/* High-pressure pneumatic lift bag */}
    <rect x="2" y="11" width="9" height="6" fill="#eab308" stroke="#0f172a" strokeWidth="0.8" />
    <rect x="3" y="13" width="7" height="2" fill="#f97316" />
    {/* Rotary hammer drill / chisel */}
    <rect x="9" y="4" width="6" height="5" fill="#dc2626" stroke="#0f172a" strokeWidth="0.8" />
    <rect x="10" y="9" width="3" height="4" fill="#1e293b" />
    <rect x="15" y="6" width="4" height="2" fill="#e2e8f0" />
  </svg>
);

export const UsarVictimIconSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
    {/* INSARAG orange rescue square + survivor */}
    <rect x="1" y="1" width="14" height="14" fill="#1c1917" stroke="#f97316" strokeWidth="1.4" />
    <rect x="5" y="3" width="6" height="4" fill="#fdba74" />
    <rect x="5" y="2" width="6" height="2" fill="#1d4ed8" />
    <rect x="4" y="8" width="8" height="6" fill="#f97316" />
    <rect x="4" y="10" width="8" height="1.5" fill="#fde047" />
  </svg>
);
