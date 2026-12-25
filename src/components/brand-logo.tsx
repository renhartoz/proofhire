type BrandLogoProps = {
  className?: string;
  gradientId?: string;
};

/**
 * Monogram logo ProofHire: rounded square dengan gradien biru,
 * huruf "P" putih, dan aksen bintang 4 titik di pojok kanan atas
 * sebagai penanda "bukti". Dekoratif (aria-hidden) karena teks brand
 * disertai terpisah.
 */
export function BrandLogo({
  className,
  gradientId = "proofhire-logo-gradient",
}: BrandLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2b8fe0" />
          <stop offset="0.55" stopColor="#0a66c2" />
          <stop offset="1" stopColor="#004182" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#${gradientId})`} />
      <path
        d="M20 46V18h11.2c6.2 0 10.3 3.6 10.3 9.2 0 5.7-4.1 9.4-10.3 9.4H27V46h-7Zm7-15h3.7c2.5 0 3.9-1.2 3.9-3.3 0-2-1.4-3.2-3.9-3.2H27V31Z"
        fill="#ffffff"
      />
      <path
        d="M49 8l1.8 5.7 5.7 1.8-5.7 1.8L49 23l-1.8-5.7-5.7-1.8 5.7-1.8z"
        fill="#ffffff"
        opacity="0.95"
      />
    </svg>
  );
}
