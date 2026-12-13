import React from 'react';

interface AlarmLogoProps {
  className?: string;
  size?: number;
  accentColor?: string;
  exclamationColor?: string;
}

export const AlarmLogo: React.FC<AlarmLogoProps> = ({
  className = '',
  size = 36,
  accentColor = '#DC2626',
  exclamationColor = '#FFFFFF',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#141821" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="13"
        stroke={accentColor}
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <path
        d="M12.5 22C9.5 28 9.5 36 12.5 42"
        stroke={accentColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
      <path
        d="M51.5 22C54.5 28 54.5 36 51.5 42"
        stroke={accentColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
      <path
        d="M32 12L52 47H12L32 12Z"
        fill={accentColor}
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <rect x="29.8" y="23" width="4.4" height="13.5" rx="2.2" fill={exclamationColor} />
      <circle cx="32" cy="41.5" r="2.5" fill={exclamationColor} />
    </svg>
  );
};
