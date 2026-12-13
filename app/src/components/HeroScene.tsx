/** Village skyline at the bottom of the home hero (from the prototype). */
export function HeroScene() {
  return (
    <svg className="scene" viewBox="0 0 1200 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="1040" cy="52" r="26" fill="#e9a23b" opacity=".9" />
      <path d="M0 95 Q120 40 260 80 T520 70 T800 60 T1060 75 T1200 65 V150 H0Z" fill="#1d8257" opacity=".45" />
      <path d="M0 115 Q160 80 330 105 T700 95 T1000 105 T1200 98 V150 H0Z" fill="#0f5a3c" />
      <g fill="#f4e3c3">
        <rect x="455" y="98" width="34" height="22" rx="2" /><path d="M450 99 L472 82 L494 99Z" fill="#c2562f" />
        <rect x="505" y="104" width="26" height="18" rx="2" /><path d="M501 105 L518 92 L535 105Z" fill="#c2562f" />
        <rect x="690" y="96" width="40" height="24" rx="2" /><path d="M684 97 L710 78 L736 97Z" fill="#c2562f" />
        <rect x="702" y="107" width="10" height="13" fill="#8a3218" />
      </g>
      <g>
        <rect x="598" y="92" width="4" height="22" fill="#6b4a2a" /><circle cx="600" cy="86" r="14" fill="#2b9a66" />
        <rect x="778" y="96" width="4" height="20" fill="#6b4a2a" /><circle cx="780" cy="90" r="11" fill="#2b9a66" />
        <rect x="378" y="98" width="4" height="18" fill="#6b4a2a" /><circle cx="380" cy="92" r="10" fill="#2b9a66" />
      </g>
      <path d="M0 132 Q300 118 600 130 T1200 126 V150 H0Z" fill="#0b3d2c" />
    </svg>
  );
}
