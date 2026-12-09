import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 32,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Bank card peeking from top of wallet */}
      <g transform="rotate(-11 32 22)">
        <rect
          x="18"
          y="7"
          width="28"
          height="16"
          rx="3.5"
          fill="#FFFFFF"
          stroke="#182738"
          strokeWidth="3"
        />
        <rect x="20" y="13" width="24" height="7" fill="#0F766E" />
      </g>

      {/* Main stitched leather wallet body */}
      <rect
        x="8"
        y="17"
        width="44"
        height="34"
        rx="6"
        fill="#D08948"
        stroke="#182738"
        strokeWidth="3.2"
      />

      {/* Inner dashed leather stitching */}
      <rect
        x="12.5"
        y="21.5"
        width="35"
        height="25"
        rx="3.5"
        stroke="#F6DEC3"
        strokeWidth="1.6"
        strokeDasharray="3 2.5"
      />

      {/* Wallet clasp strap on right */}
      <rect
        x="43"
        y="28"
        width="13"
        height="11"
        rx="4"
        fill="#D99658"
        stroke="#182738"
        strokeWidth="3"
      />
      <circle cx="48.5" cy="33.5" r="2.2" fill="#182738" />

      {/* Magnifying glass handle */}
      <path
        d="M39.5 42.5L48.5 52.5"
        stroke="#182738"
        strokeWidth="5.2"
        strokeLinecap="round"
      />

      {/* Circular magnifying lens */}
      <circle
        cx="31"
        cy="34"
        r="11.5"
        fill="#FFFFFF"
        stroke="#182738"
        strokeWidth="3.2"
      />

      {/* Rising mini analytics bars inside lens */}
      <rect x="24.5" y="37" width="3" height="5" rx="1" fill="#E39D5B" />
      <rect x="29" y="34.5" width="3" height="7.5" rx="1" fill="#D08948" />
      <rect x="33.5" y="31.5" width="3" height="10.5" rx="1" fill="#0F766E" />

      {/* Crisp checkmark inside lens */}
      <path
        d="M24.8 31.8L29.2 35.8L39.2 25.5"
        stroke="#FFFFFF"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24.8 31.8L29.2 35.8L39.2 25.5"
        stroke="#0F766E"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
