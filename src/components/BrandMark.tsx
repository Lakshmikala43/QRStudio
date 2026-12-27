import React from 'react';

interface BrandMarkProps {
  size?: number;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="60" height="60" rx="16" fill="#2B2735" />
    <rect x="13" y="13" width="16" height="16" rx="4" stroke="#FAF6F0" strokeWidth="3.5" />
    <rect x="18.5" y="18.5" width="5" height="5" rx="1.5" fill="#8E73FF" />
    <rect x="35" y="13" width="16" height="16" rx="4" stroke="#8E73FF" strokeWidth="3.5" />
    <rect x="40.5" y="18.5" width="5" height="5" rx="1.5" fill="#FAF6F0" />
    <rect x="13" y="35" width="16" height="16" rx="4" stroke="#FAF6F0" strokeWidth="3.5" />
    <rect x="18.5" y="40.5" width="5" height="5" rx="1.5" fill="#22C59E" />
    <rect x="35" y="35" width="7" height="7" rx="2" fill="#22C59E" />
    <rect x="45" y="35" width="6" height="6" rx="2" fill="#FAF6F0" />
    <rect x="35" y="45" width="6" height="6" rx="2" fill="#FAF6F0" />
    <rect x="44" y="44" width="7" height="7" rx="2.5" fill="#8E73FF" />
  </svg>
);
