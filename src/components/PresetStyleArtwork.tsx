import React from 'react';

export type PresetArtworkVariant =
  | 'line_art_flat'
  | 'webcomic_explainer'
  | 'minimalist_webcomic'
  | 'nature_timelapse'
  | 'dynamic_collage'
  | 'erasure_animation'
  | 'whiteboard_animation';

interface PresetStyleArtworkProps {
  variant: PresetArtworkVariant;
  className?: string;
}

export const PresetStyleArtwork: React.FC<PresetStyleArtworkProps> = ({
  variant,
  className = '',
}) => {
  switch (variant) {
    case 'line_art_flat':
      return (
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          className={className}
          aria-hidden="true"
        >
          {/* Warm cream sky & flat cerulean sea */}
          <rect width="640" height="360" fill="#F4EFE6" />
          <rect x="0" y="0" width="640" height="215" fill="#DCE9EE" />
          <circle cx="498" cy="78" r="38" fill="#E9975B" stroke="#18202C" strokeWidth="3" />
          {/* Clean flat clouds */}
          <path
            d="M84 82 H184 A18 18 0 0 0 184 46 H166 A24 24 0 0 0 120 44 A19 19 0 0 0 84 82 Z"
            fill="#FFFFFF"
            stroke="#18202C"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M284 110 H366 A14 14 0 0 0 366 82 H352 A18 18 0 0 0 318 80 A15 15 0 0 0 284 110 Z"
            fill="#FFFFFF"
            stroke="#18202C"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Distant coastal cliffs */}
          <path
            d="M0 205 L130 150 L250 186 L410 132 L540 176 L640 148 L640 230 L0 230 Z"
            fill="#7DA89E"
            stroke="#18202C"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Flat architectural villas */}
          <rect x="52" y="128" width="136" height="170" fill="#E8C684" stroke="#18202C" strokeWidth="3" />
          <polygon points="44,128 120,86 196,128" fill="#D5664B" stroke="#18202C" strokeWidth="3" strokeLinejoin="round" />
          <rect x="82" y="160" width="28" height="42" rx="14" fill="#2A4A62" stroke="#18202C" strokeWidth="2.5" />
          <rect x="132" y="160" width="28" height="42" rx="14" fill="#2A4A62" stroke="#18202C" strokeWidth="2.5" />
          <rect x="98" y="232" width="44" height="66" rx="22" fill="#1F3242" stroke="#18202C" strokeWidth="2.5" />
          {/* Secondary modernist building */}
          <rect x="188" y="168" width="128" height="130" fill="#F2E4CC" stroke="#18202C" strokeWidth="3" />
          <rect x="188" y="156" width="128" height="14" fill="#3B6E8C" stroke="#18202C" strokeWidth="3" />
          <rect x="210" y="190" width="34" height="34" fill="#5D98B5" stroke="#18202C" strokeWidth="2.5" />
          <rect x="262" y="190" width="34" height="34" fill="#5D98B5" stroke="#18202C" strokeWidth="2.5" />
          {/* Striped awning */}
          <path d="M198 242 H306 L298 264 H206 Z" fill="#D5664B" stroke="#18202C" strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="224" y1="242" x2="220" y2="264" stroke="#F4EFE6" strokeWidth="6" />
          <line x1="252" y1="242" x2="252" y2="264" stroke="#F4EFE6" strokeWidth="6" />
          <line x1="280" y1="242" x2="284" y2="264" stroke="#F4EFE6" strokeWidth="6" />
          {/* Cypress trees */}
          <ellipse cx="364" cy="212" rx="18" ry="64" fill="#3A6B5C" stroke="#18202C" strokeWidth="2.5" />
          <line x1="364" y1="256" x2="364" y2="300" stroke="#18202C" strokeWidth="3" />
          <ellipse cx="404" cy="228" rx="14" ry="50" fill="#4E8371" stroke="#18202C" strokeWidth="2.5" />
          <line x1="404" y1="264" x2="404" y2="300" stroke="#18202C" strokeWidth="3" />
          {/* Foreground road & minimalist cyclist */}
          <rect x="0" y="294" width="640" height="66" fill="#C9D3D8" stroke="#18202C" strokeWidth="3" />
          <g stroke="#18202C" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="486" cy="284" r="20" fill="#F4EFE6" />
            <circle cx="556" cy="284" r="20" fill="#F4EFE6" />
            <path d="M486 284 L516 254 L544 254 L556 284 M516 254 L524 284 L486 284" />
            <circle cx="520" cy="218" r="10" fill="#E8C684" />
            <path d="M518 228 L508 256 L532 256 L540 242" fill="#D5664B" />
          </g>
        </svg>
      );

    case 'webcomic_explainer':
      return (
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <pattern id="wcHalftone" width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="3" cy="3" r="1.4" fill="#1E293B" fillOpacity="0.16" />
            </pattern>
          </defs>
          <rect width="640" height="360" fill="#141824" />
          {/* Panel 1: Left Question Panel */}
          <rect x="20" y="20" width="186" height="320" rx="10" fill="#FDE68A" stroke="#0F172A" strokeWidth="4" />
          <rect x="20" y="20" width="186" height="120" rx="10" fill="url(#wcHalftone)" />
          {/* Speech bubble */}
          <path
            d="M44 46 H180 A14 14 0 0 1 194 60 V102 A14 14 0 0 1 180 116 H118 L98 136 L102 116 H44 A14 14 0 0 1 30 102 V60 A14 14 0 0 1 44 46 Z"
            fill="#FFFFFF"
            stroke="#0F172A"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <line x1="56" y1="74" x2="164" y2="74" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
          <line x1="56" y1="94" x2="132" y2="94" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          {/* Expressive webcomic host */}
          <circle cx="114" cy="196" r="32" fill="#FED7AA" stroke="#0F172A" strokeWidth="3.5" />
          <path d="M84 190 Q114 152 146 188 Q138 164 114 162 Q90 164 84 190 Z" fill="#1E293B" />
          <circle cx="104" cy="196" r="3.5" fill="#0F172A" />
          <circle cx="126" cy="196" r="3.5" fill="#0F172A" />
          <path d="M106 210 Q115 218 124 210" fill="none" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <path d="M62 340 C66 266 162 266 166 340 Z" fill="#4F46E5" stroke="#0F172A" strokeWidth="3.5" />

          {/* Panel 2: Top Right Explainer Diagram */}
          <rect x="224" y="20" width="396" height="162" rx="10" fill="#E0F2FE" stroke="#0F172A" strokeWidth="4" />
          <rect x="224" y="20" width="396" height="162" rx="10" fill="url(#wcHalftone)" />
          {/* Rising explainer bars & rocket arrow */}
          <rect x="266" y="114" width="36" height="46" rx="4" fill="#38BDF8" stroke="#0F172A" strokeWidth="3" />
          <rect x="318" y="92" width="36" height="68" rx="4" fill="#818CF8" stroke="#0F172A" strokeWidth="3" />
          <rect x="370" y="64" width="36" height="96" rx="4" fill="#F472B6" stroke="#0F172A" strokeWidth="3" />
          <path d="M262 104 L334 74 L414 44" fill="none" stroke="#EF4444" strokeWidth="4.5" strokeLinecap="round" />
          <polygon points="424,40 404,38 412,56" fill="#EF4444" />
          {/* Idea bulb */}
          <circle cx="524" cy="96" r="36" fill="#FACC15" stroke="#0F172A" strokeWidth="3.5" />
          <path d="M510 132 H538 V146 H510 Z" fill="#94A3B8" stroke="#0F172A" strokeWidth="3" />
          <g stroke="#0F172A" strokeWidth="3" strokeLinecap="round">
            <line x1="524" y1="42" x2="524" y2="52" />
            <line x1="472" y1="96" x2="482" y2="96" />
            <line x1="566" y1="96" x2="576" y2="96" />
            <line x1="486" y1="58" x2="494" y2="66" />
            <line x1="562" y1="58" x2="554" y2="66" />
          </g>

          {/* Panel 3: Bottom Right Action Reveal */}
          <rect x="224" y="198" width="396" height="142" rx="10" fill="#DCFCE7" stroke="#0F172A" strokeWidth="4" />
          <polygon points="224,198 394,198 344,340 224,340" fill="#BBF7D0" />
          <rect x="256" y="232" width="136" height="74" rx="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3.5" />
          <polyline points="278,270 296,288 332,248" fill="none" stroke="#10B981" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="424" y="226" width="164" height="86" rx="10" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3.5" />
          <line x1="448" y1="256" x2="564" y2="256" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
          <line x1="448" y1="278" x2="536" y2="278" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
          <line x1="448" y1="296" x2="508" y2="296" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'minimalist_webcomic':
      return (
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          className={className}
          aria-hidden="true"
        >
          {/* Warm minimal paper canvas */}
          <rect width="640" height="360" fill="#F6F2E9" />
          {/* Soft pastel backdrop shapes */}
          <circle cx="470" cy="128" r="78" fill="#E3ECE3" />
          <rect x="82" y="238" width="476" height="16" rx="8" fill="#E8DCCB" />
          {/* Clean minimalist frame border */}
          <rect x="28" y="24" width="584" height="312" rx="12" fill="none" stroke="#222222" strokeWidth="2" strokeOpacity="0.25" />
          {/* Minimalist monoline character seated at desk */}
          <g stroke="#1E1E1E" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Window frame */}
            <rect x="76" y="58" width="112" height="128" rx="4" fill="#FCFBF7" />
            <line x1="132" y1="58" x2="132" y2="186" />
            <line x1="76" y1="122" x2="188" y2="122" />
            {/* Character head & gentle expression */}
            <circle cx="318" cy="132" r="30" fill="#FFFFFF" />
            <path d="M290 124 Q318 92 346 124" fill="#1E1E1E" />
            <circle cx="308" cy="134" r="2.2" fill="#1E1E1E" />
            <circle cx="328" cy="134" r="2.2" fill="#1E1E1E" />
            <path d="M312 146 Q318 151 324 146" />
            {/* Minimalist sweater & arms */}
            <path d="M276 238 C278 176 358 176 360 238" fill="#D98B70" />
            {/* Steaming ceramic mug */}
            <rect x="388" y="206" width="28" height="32" rx="4" fill="#FFFFFF" />
            <path d="M416 214 H424 A6 6 0 0 1 424 228 H416" />
            <path d="M396 196 Q392 186 398 178" strokeOpacity="0.55" />
            <path d="M408 194 Q404 184 410 176" strokeOpacity="0.55" />
            {/* Potted botanical sprout */}
            <path d="M474 238 L482 206 H514 L522 238 Z" fill="#C97B63" />
            <path d="M498 206 V154" />
            <path d="M498 182 Q472 164 476 144 Q498 152 498 182 Z" fill="#7CA385" />
            <path d="M498 174 Q524 156 520 136 Q498 144 498 174 Z" fill="#9BBBA2" />
            {/* Desk surface line */}
            <line x1="76" y1="238" x2="564" y2="238" />
          </g>
        </svg>
      );

    case 'nature_timelapse':
      return (
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="tlSky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#09122B" />
              <stop offset="46%" stopColor="#263B6B" />
              <stop offset="76%" stopColor="#B86B4B" />
              <stop offset="100%" stopColor="#F5B971" />
            </linearGradient>
            <linearGradient id="tlWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B2B4B" />
              <stop offset="100%" stopColor="#070D19" />
            </linearGradient>
          </defs>
          <rect width="640" height="360" fill="url(#tlSky)" />
          {/* Concentric star trails in upper-left night sky */}
          <g fill="none" stroke="#E2E8F0" strokeLinecap="round" strokeOpacity="0.55">
            <path d="M42 20 A160 160 0 0 0 210 140" strokeWidth="1.6" strokeDasharray="18 10" />
            <path d="M84 10 A120 120 0 0 0 218 104" strokeWidth="1.4" strokeDasharray="24 8" />
            <path d="M12 68 A205 205 0 0 0 226 174" strokeWidth="1.2" strokeDasharray="12 12" />
            <path d="M130 8 A85 85 0 0 0 222 72" strokeWidth="1.6" />
          </g>
          {/* Golden solar arc trajectory on the right */}
          <path
            d="M270 210 Q420 56 590 156"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="2.5"
            strokeDasharray="6 8"
            strokeOpacity="0.8"
          />
          <circle cx="486" cy="112" r="22" fill="#FEF3C7" fillOpacity="0.92" />
          <circle cx="486" cy="112" r="42" fill="#F59E0B" fillOpacity="0.22" />
          {/* Motion-blurred timelapse cloud streaks */}
          <ellipse cx="320" cy="138" rx="132" ry="12" fill="#FDE68A" fillOpacity="0.22" />
          <ellipse cx="470" cy="166" rx="116" ry="9" fill="#FED7AA" fillOpacity="0.28" />
          {/* Alpine mountain ridges */}
          <path d="M0 244 L108 152 L198 202 L318 122 L438 198 L536 146 L640 206 L640 264 L0 264 Z" fill="#182238" />
          <path d="M0 264 L82 204 L178 242 L276 186 L392 238 L502 192 L640 248 L640 272 L0 272 Z" fill="#0F172A" />
          {/* Glacial lake reflection */}
          <rect x="0" y="264" width="640" height="96" fill="url(#tlWater)" />
          <path d="M446 276 H526 M458 292 H516 M468 308 H504" stroke="#F5B971" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.55" />
          <path d="M108 286 H214 M134 304 H196" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.32" />
        </svg>
      );

    case 'dynamic_collage':
      return (
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <pattern id="dcDots" width="12" height="12" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="2" fill="#0F172A" fillOpacity="0.22" />
            </pattern>
          </defs>
          {/* Textured archival paper base */}
          <rect width="640" height="360" fill="#EFE7DA" />
          {/* Torn indigo paper band */}
          <polygon points="0,0 260,0 220,360 0,360" fill="#1E3A5F" />
          <polygon points="240,0 262,0 232,120 244,210 218,360 202,360 222,208 212,118" fill="#FAF6EE" />
          {/* Halftone marigold circle cutout */}
          <circle cx="478" cy="116" r="88" fill="#F2B705" />
          <circle cx="478" cy="116" r="88" fill="url(#dcDots)" />
          {/* Tilted polaroid / cinema cutout frame */}
          <g transform="rotate(-7 270 182)">
            <rect x="164" y="64" width="212" height="236" fill="#FAF6EE" stroke="#111827" strokeWidth="3" />
            <rect x="180" y="80" width="180" height="168" fill="#D94E3B" />
            {/* Classical arch cutout inside photo */}
            <path d="M214 248 V152 A56 56 0 0 1 326 152 V248 Z" fill="#F5E9D3" />
            <circle cx="270" cy="152" r="26" fill="#1E3A5F" />
            {/* Masking tape piece */}
            <rect x="234" y="48" width="76" height="24" fill="#FDE68A" fillOpacity="0.82" transform="rotate(4 270 60)" />
          </g>
          {/* Cut-paper botanical & geometric fragments */}
          <g transform="rotate(12 464 236)">
            <rect x="386" y="170" width="164" height="132" fill="#111827" />
            <path d="M406 286 Q442 204 528 190 Q502 266 406 286 Z" fill="#4E8A72" />
            <line x1="414" y1="280" x2="518" y2="198" stroke="#FAF6EE" strokeWidth="3" />
          </g>
          {/* Starburst sticker cutout */}
          <polygon
            points="106,94 118,122 148,118 126,138 142,164 112,152 94,174 96,144 68,136 94,122"
            fill="#E0533C"
            stroke="#FAF6EE"
            strokeWidth="3"
          />
        </svg>
      );

    case 'erasure_animation':
      return (
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="erPaper" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EBE5D8" />
              <stop offset="100%" stopColor="#D7CFC0" />
            </linearGradient>
          </defs>
          <rect width="640" height="360" fill="url(#erPaper)" />
          {/* Smudged charcoal atmosphere & ghosted erasure sweeps */}
          <ellipse cx="220" cy="176" rx="184" ry="86" fill="#2A2723" fillOpacity="0.14" />
          <ellipse cx="384" cy="144" rx="164" ry="72" fill="#1F1D1A" fillOpacity="0.16" />
          {/* Eraser-carved light streaks */}
          <path d="M56 226 Q230 144 548 112" fill="none" stroke="#F7F4EC" strokeWidth="26" strokeLinecap="round" strokeOpacity="0.65" />
          <path d="M88 264 Q266 196 510 162" fill="none" stroke="#F7F4EC" strokeWidth="14" strokeLinecap="round" strokeOpacity="0.52" />
          {/* Ghosted Frame 1 (Faint erased bird silhouette) */}
          <g stroke="#292524" strokeOpacity="0.18" fill="none" strokeWidth="4" strokeLinecap="round">
            <path d="M128 214 Q164 166 208 184 Q178 198 164 218 Z" />
            <path d="M168 184 Q188 144 224 148" />
          </g>
          {/* Ghosted Frame 2 (Mid-smudge bird silhouette) */}
          <g stroke="#292524" strokeOpacity="0.38" fill="#292524" fillOpacity="0.14" strokeWidth="4" strokeLinecap="round">
            <path d="M254 182 Q298 122 350 146 Q314 166 296 190 Z" />
            <path d="M300 148 Q326 102 368 108" fill="none" />
          </g>
          {/* Crisp foreground dark charcoal frame */}
          <g stroke="#181614" fill="#1F1D1A" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M392 146 Q444 76 508 104 Q464 132 442 162 Z" />
            <path d="M446 108 Q482 54 542 64" fill="none" strokeWidth="6" />
            <path d="M438 158 L412 184 M448 162 L434 190" fill="none" strokeWidth="3.5" />
          </g>
          {/* Charcoal horizon hatching */}
          <g stroke="#272420" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round">
            <line x1="34" y1="292" x2="606" y2="278" />
            <line x1="72" y1="306" x2="494" y2="294" />
            <line x1="158" y1="320" x2="578" y2="310" />
          </g>
        </svg>
      );

    case 'whiteboard_animation':
      return (
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          className={className}
          aria-hidden="true"
        >
          {/* Crisp studio dry-erase whiteboard surface */}
          <rect width="640" height="360" fill="#F8FAFC" />
          <rect x="16" y="16" width="608" height="314" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="4" />
          {/* Aluminum marker tray at bottom */}
          <rect x="180" y="326" width="280" height="12" rx="4" fill="#94A3B8" />
          <rect x="218" y="321" width="54" height="6" rx="3" fill="#1E293B" />
          <rect x="284" y="321" width="54" height="6" rx="3" fill="#2563EB" />
          <rect x="350" y="321" width="54" height="6" rx="3" fill="#DC2626" />
          {/* Hand-drawn dry-erase flow diagram */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Step 1: Idea circle */}
            <circle cx="122" cy="148" r="46" stroke="#1E293B" strokeWidth="4" strokeDasharray="300 4" />
            <path d="M122 122 C108 122 100 132 100 144 C100 153 108 158 110 166 H134 C136 158 144 153 144 144 C144 132 136 122 122 122 Z" stroke="#2563EB" strokeWidth="3.5" fill="#DBEAFE" />
            <line x1="112" y1="174" x2="132" y2="174" stroke="#1E293B" strokeWidth="3.5" />
            {/* Curved connector arrow 1 -> 2 */}
            <path d="M178 144 Q224 114 264 142" stroke="#DC2626" strokeWidth="4" />
            <polyline points="252,128 266,143 248,150" stroke="#DC2626" strokeWidth="4" />
            {/* Step 2: Storyboard card sketch */}
            <rect x="278" y="96" width="112" height="104" rx="10" stroke="#1E293B" strokeWidth="4" fill="#F8FAFC" />
            <rect x="294" y="112" width="80" height="44" rx="4" stroke="#2563EB" strokeWidth="3" fill="#EFF6FF" />
            <polygon points="326,124 326,144 344,134" fill="#2563EB" />
            <line x1="296" y1="172" x2="368" y2="172" stroke="#1E293B" strokeWidth="3.5" />
            <line x1="296" y1="186" x2="348" y2="186" stroke="#64748B" strokeWidth="3.5" />
            {/* Curved connector arrow 2 -> 3 */}
            <path d="M402 152 Q442 178 476 148" stroke="#2563EB" strokeWidth="4" />
            <polyline points="460,144 478,147 470,164" stroke="#2563EB" strokeWidth="4" />
            {/* Step 3: Launch checkmark & growth curve */}
            <rect x="488" y="102" width="96" height="96" rx="14" stroke="#1E293B" strokeWidth="4" fill="#FEF2F2" />
            <polyline points="512,152 530,170 564,126" stroke="#DC2626" strokeWidth="5.5" />
            {/* Bottom marker underline */}
            <path d="M98 256 Q312 246 544 258" stroke="#1E293B" strokeWidth="3.5" strokeOpacity="0.7" />
            <path d="M154 276 H488" stroke="#2563EB" strokeWidth="3" strokeOpacity="0.45" />
          </g>
        </svg>
      );
  }
};
