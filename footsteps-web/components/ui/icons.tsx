// Small line icons for the map controls (16px, currentColor).
const base = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export const MapIcon = () => (
  <svg {...base}>
    <path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5L9 4Z" />
    <path d="M9 4v13M15 6.5v13" />
  </svg>
);

export const GlobeIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3Z" />
  </svg>
);

export const CloseIcon = () => (
  <svg {...base} width={14} height={14} strokeWidth={2}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const ExpandIcon = () => (
  <svg {...base} width={12} height={12} strokeWidth={2}>
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
);

export const SunIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </svg>
);

export const MoonIcon = () => (
  <svg {...base}>
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
  </svg>
);

export const LayersIcon = () => (
  <svg {...base}>
    <path d="m12 4 9 5-9 5-9-5 9-5Z" />
    <path d="m3 14 9 5 9-5" />
  </svg>
);

export const HelpIcon = () => (
  <svg {...base}>
    <path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4" />
    <path d="M12 17.5v.01" />
  </svg>
);

export const EarlierIcon = () => (
  <svg {...base}>
    <path d="m14 6-6 6 6 6" />
  </svg>
);

export const LaterIcon = () => (
  <svg {...base}>
    <path d="m10 6 6 6-6 6" />
  </svg>
);

// The place card's facts, by icon name (components/ui/Icon.tsx).
export const PeopleFactIcon = () => (
  <svg {...base}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3.5 19c0-3.3 2.4-5.5 5.5-5.5s5.5 2.2 5.5 5.5M16 5.5a3 3 0 0 1 0 5.5M17.5 14c2 .7 3 2.5 3 5" />
  </svg>
);

export const LandFactIcon = () => (
  <svg {...base}>
    <path d="M12 21v-6M12 3l5 7h-3l4 5H6l4-5H7l5-7Z" />
  </svg>
);

export const IceFactIcon = () => (
  <svg {...base}>
    <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
  </svg>
);

export const ClimateFactIcon = () => (
  <svg {...base}>
    <path d="M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0Z" />
  </svg>
);

export const RegionFactIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="8.5" strokeDasharray="3 3.5" />
    <circle cx="9" cy="11" r="1.2" />
    <circle cx="15" cy="10" r="1.2" />
    <circle cx="12.5" cy="15" r="1.2" />
  </svg>
);

export const SettlementFactIcon = () => (
  <svg {...base}>
    <path d="M4 11 12 4l8 7M6 10v9h12v-9" />
  </svg>
);

export const AnimalsFactIcon = () => (
  <svg {...base}>
    <circle cx="7" cy="10" r="1.6" />
    <circle cx="12" cy="7" r="1.6" />
    <circle cx="17" cy="10" r="1.6" />
    <path d="M8 17c0-2 2-4 4-4s4 2 4 4-2 2.5-4 2.5S8 19 8 17Z" />
  </svg>
);

export const FoodFactIcon = () => (
  <svg {...base}>
    <path d="M4 11h16c0 4.5-3 8-8 8s-8-3.5-8-8ZM9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3" />
  </svg>
);

export const LanguageFactIcon = () => (
  <svg {...base}>
    <path d="M4 5h16v11h-9l-4 4v-4H4V5Z" />
  </svg>
);

export const SiteFactIcon = () => (
  <svg {...base}>
    <path d="M4 20 14 10M12 5c4-1 7 2 7 7M12 5l7 7" />
  </svg>
);
