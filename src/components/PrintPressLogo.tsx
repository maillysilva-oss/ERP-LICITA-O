import { useId } from 'react';

export const PRINTPRESS_P_PATHS = {
  main: 'M 51 14 H 66 C 91 14, 104 28, 104 49 C 104 70, 91 84, 66 84 H 52 C 50 84, 49 85, 49 87 V 93 C 36 88, 26 78, 26 68 C 26 64, 29 62, 34 62 H 48 V 70 C 48 72.5, 49.5 74, 52 74 C 54.5 74, 56 72.5, 56 70 V 63 H 65 C 76.5 63, 83 57, 83 48.5 C 83 40, 76.5 34, 65 34 H 53 C 50 34, 48 36, 48 39 V 50 C 48 52.5, 46.5 54, 44 54 H 34 C 31.5 54, 30 52.5, 30 50 V 38 C 30 35.5, 31.5 34, 34 34 H 44 C 46.5 34, 48 32, 48 29.5 V 17 C 48 15.2, 49.2 14, 51 14 Z',
  fold: 'M 26 68 C 26 64, 29 62, 34 62 H 48 V 70 C 48 72, 48.5 73.5, 49 74 V 93 C 36 88, 26 78, 26 68 Z',
  ribbon: 'M 26 74 C 32 86, 45 94.5, 63 96 V 126 C 40 125.5, 26 110, 26 91 V 74 Z',
  highlight: 'M 26.5 74.5 C 32.5 86, 45 94.2, 62.5 95.8',
};

export function PrintPressLogo({
  className = 'w-9 h-9',
}: {
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const mainGradId = `ppMain-${uid}`;
  const foldGradId = `ppFold-${uid}`;
  const ribbonGradId = `ppRibbon-${uid}`;

  return (
    <div
      className={`${className} rounded-xl bg-zinc-900 border border-orange-500/30 flex items-center justify-center shrink-0 p-1.5`}
    >
      <svg
        viewBox="0 0 120 140"
        className="w-full h-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Logotipo PrintPress"
      >
        <defs>
          <linearGradient
            id={mainGradId}
            x1="34"
            y1="14"
            x2="98"
            y2="86"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F99D2B" />
            <stop offset="55%" stopColor="#F47A20" />
            <stop offset="100%" stopColor="#EB6519" />
          </linearGradient>

          <linearGradient
            id={foldGradId}
            x1="26"
            y1="62"
            x2="54"
            y2="92"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#EE701C" />
            <stop offset="100%" stopColor="#DF5714" />
          </linearGradient>

          <linearGradient
            id={ribbonGradId}
            x1="26"
            y1="72"
            x2="63"
            y2="126"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F7941D" />
            <stop offset="50%" stopColor="#F2751E" />
            <stop offset="100%" stopColor="#EB6519" />
          </linearGradient>
        </defs>

        <path d={PRINTPRESS_P_PATHS.main} fill={`url(#${mainGradId})`} />
        <path
          d={PRINTPRESS_P_PATHS.fold}
          fill={`url(#${foldGradId})`}
          opacity="0.55"
        />
        <path d={PRINTPRESS_P_PATHS.ribbon} fill={`url(#${ribbonGradId})`} />
        <path
          d={PRINTPRESS_P_PATHS.highlight}
          stroke="#FBB040"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.8"
        />
      </svg>
    </div>
  );
}

export function PrintPressFullLogo({
  className = 'h-14 w-auto',
}: {
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const mainGradId = `ppFullMain-${uid}`;
  const foldGradId = `ppFullFold-${uid}`;
  const ribbonGradId = `ppFullRibbon-${uid}`;

  return (
    <div
      className={`inline-flex items-center gap-3 select-none ${className}`}
      aria-label="PrintPress Soluções"
    >
      <svg
        viewBox="22 10 86 120"
        className="h-full w-auto shrink-0"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id={mainGradId}
            x1="34"
            y1="14"
            x2="98"
            y2="86"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F99D2B" />
            <stop offset="55%" stopColor="#F47A20" />
            <stop offset="100%" stopColor="#EB6519" />
          </linearGradient>

          <linearGradient
            id={foldGradId}
            x1="26"
            y1="62"
            x2="54"
            y2="92"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#EE701C" />
            <stop offset="100%" stopColor="#DF5714" />
          </linearGradient>

          <linearGradient
            id={ribbonGradId}
            x1="26"
            y1="72"
            x2="63"
            y2="126"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F7941D" />
            <stop offset="50%" stopColor="#F2751E" />
            <stop offset="100%" stopColor="#EB6519" />
          </linearGradient>
        </defs>

        <path d={PRINTPRESS_P_PATHS.main} fill={`url(#${mainGradId})`} />
        <path
          d={PRINTPRESS_P_PATHS.fold}
          fill={`url(#${foldGradId})`}
          opacity="0.55"
        />
        <path d={PRINTPRESS_P_PATHS.ribbon} fill={`url(#${ribbonGradId})`} />
        <path
          d={PRINTPRESS_P_PATHS.highlight}
          stroke="#FBB040"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.8"
        />
      </svg>

      <div className="flex flex-col justify-center leading-none pt-3">
        <span className="text-[26px] sm:text-[29px] font-extrabold italic tracking-tight text-zinc-900 leading-none">
          PrintPress
        </span>
        <span className="text-[10px] sm:text-[11px] font-semibold italic tracking-[0.28em] text-[#F47A20] text-right mt-1 uppercase pr-0.5">
          SOLUÇÕES
        </span>
      </div>
    </div>
  );
}
