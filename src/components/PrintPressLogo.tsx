export function PrintPressLogo({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <div
      className={`${className} rounded-xl bg-zinc-900 border border-orange-500/30 flex items-center justify-center shrink-0 p-1.5`}
    >
      <svg
        viewBox="0 0 100 120"
        className="w-full h-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id="ppMainGrad"
            x1="22"
            y1="8"
            x2="88"
            y2="75"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F7941D" />
            <stop offset="55%" stopColor="#F15A24" />
            <stop offset="100%" stopColor="#E65100" />
          </linearGradient>
          <linearGradient
            id="ppRibbonGrad"
            x1="15"
            y1="55"
            x2="48"
            y2="115"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#D84315" />
            <stop offset="40%" stopColor="#F57C00" />
            <stop offset="100%" stopColor="#FFA726" />
          </linearGradient>
        </defs>

        <rect x="27" y="10" width="14" height="14" rx="2" fill="#F7941D" />
        <rect x="13" y="24" width="14" height="14" rx="2" fill="#F58220" />

        <path
          d="M41 10 H60 C79 10 92 22.5 92 41 C92 59.5 79 72 60 72 H41 V56 H59 C68.5 56 75 49.8 75 41 C75 32.2 68.5 26 59 26 H41 V10 Z"
          fill="url(#ppMainGrad)"
        />

        <path
          d="M13 55 C13 48.5 18.5 45 26 45 H41 V60 H26 C21 60 17 61.5 15 64.5 C13.5 62 13 58.5 13 55 Z"
          fill="#E65100"
        />
        <path d="M27 60 H41 V76 L27 69 V60 Z" fill="#D84315" />

        <path
          d="M13 55 C13 78 27 94 49 95 V114 C23 113 13 91 13 66 V55 Z"
          fill="url(#ppRibbonGrad)"
        />
        <path
          d="M13.5 55 C13.5 77 27 93 48.5 94.5"
          stroke="#FFB74D"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.75"
        />
      </svg>
    </div>
  );
}
