interface HHXSymbolProps {
  className?: string;
  size?: number;
}

/** Signature HHX Coin currency glyph (double-bar architectural H emblem). */
export function HHXSymbol({ className = '', size = 18 }: HHXSymbolProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M5.5 3.5H8.5V20.5H5.5V3.5Z" fill="currentColor" />
      <path d="M15.5 3.5H18.5V20.5H15.5V3.5Z" fill="currentColor" />
      <path d="M3 9.25H21V11.35H3V9.25Z" fill="currentColor" />
      <path d="M3 13.05H21V15.15H3V13.05Z" fill="currentColor" />
    </svg>
  );
}

/** Monochrome coin emblem medallion for HHX balances and cards. */
export function HHXCoinBadge({
  size = 36,
  variant = 'dark',
}: {
  size?: number;
  variant?: 'dark' | 'light';
}) {
  const palette =
    variant === 'light'
      ? 'bg-white text-black border border-neutral-200'
      : 'bg-black text-white border border-neutral-800';

  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${palette}`}
      aria-hidden="true"
    >
      <HHXSymbol size={Math.round(size * 0.54)} />
    </div>
  );
}

/** H7SKER pure monochrome geometric wordmark logo. */
export function H7BrandMark({
  size = 32,
  inverted = false,
}: {
  size?: number;
  inverted?: boolean;
}) {
  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-xl shrink-0 ${
        inverted ? 'bg-black text-white' : 'bg-white text-black'
      }`}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.6)}
        height={Math.round(size * 0.6)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4 4.5L12 2L20 4.5V11L12 22L4 11V4.5Z"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 8V16M15.5 8V16M7 12H17"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="square"
        />
      </svg>
    </div>
  );
}
