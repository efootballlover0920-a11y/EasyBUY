interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export function BrandMark({ size = 'md', inverted = false }: BrandMarkProps) {
  const dims = size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-10 h-10 rounded-xl';
  const iconDims = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';

  return (
    <span
      className={`${dims} inline-flex items-center justify-center shrink-0 ${
        inverted ? 'bg-white text-[#0B5ED7]' : 'bg-[#0B5ED7] text-white'
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className={iconDims}>
        <path
          d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M5.2 8.5h13.6l1.1 10.6a2 2 0 0 1-2 2.2H6.1a2 2 0 0 1-2-2.2L5.2 8.5Z"
          fill="currentColor"
        />
        <path
          d="m9.2 14.8 1.9 1.9 3.9-4"
          stroke={inverted ? '#0B5ED7' : '#FFFFFF'}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
