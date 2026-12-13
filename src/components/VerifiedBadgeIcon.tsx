import React from 'react';

export const VERIFIED_STARBURST_POINTS =
  '50.0,2.0 57.1,9.6 66.4,4.9 70.5,14.5 80.9,13.2 81.4,23.6 91.6,26.0 88.5,36.0 97.3,41.7 91.0,50.0 97.3,58.3 88.5,64.0 91.6,74.0 81.4,76.4 80.9,86.8 70.5,85.5 66.4,95.1 57.1,90.4 50.0,98.0 42.9,90.4 33.6,95.1 29.5,85.5 19.1,86.8 18.6,76.4 8.4,74.0 11.5,64.0 2.7,58.3 9.0,50.0 2.7,41.7 11.5,36.0 8.4,26.0 18.6,23.6 19.1,13.2 29.5,14.5 33.6,4.9 42.9,9.6';

export const VERIFIED_BADGE_SVG_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${VERIFIED_STARBURST_POINTS}" fill="#0B5CFF"/><path d="M27.5 51.5L41.5 65.5L72.5 34.5" fill="none" stroke="#FFFFFF" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
)}`;

interface VerifiedBadgeIconProps {
  className?: string;
}

export const VerifiedBadgeIcon: React.FC<VerifiedBadgeIconProps> = ({
  className = 'h-[18px] w-[18px]',
}) => (
  <svg
    viewBox="0 0 100 100"
    className={`shrink-0 ${className}`}
    aria-label="Verified"
    role="img"
  >
    <polygon points={VERIFIED_STARBURST_POINTS} fill="#0B5CFF" />
    <path
      d="M27.5 51.5L41.5 65.5L72.5 34.5"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="10.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
