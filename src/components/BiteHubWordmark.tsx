interface BiteHubWordmarkProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BiteHubWordmark({ variant = 'dark', size = 'md', className = '' }: BiteHubWordmarkProps) {
  const isLightSurface = variant === 'light';

  const textSize =
    size === 'sm'
      ? 'text-lg sm:text-xl'
      : size === 'lg'
        ? 'text-3xl sm:text-4xl'
        : 'text-xl sm:text-2xl';

  return (
    <span
      className={`inline-flex flex-col leading-none select-none whitespace-nowrap shrink-0 ${className}`}
      aria-label="BITE HUB"
    >
      <span className={`font-display font-bold tracking-[0.14em] ${textSize}`}>
        <span className={isLightSurface ? 'text-[#111111]' : 'text-[#F7F4EC]'}>BITE</span>
        <span className="text-[#D4AF37] ml-1.5">HUB</span>
      </span>
      <span
        className="block h-[1.5px] w-full mt-1 bg-gradient-to-r from-[#D4AF37] via-[#F0D98A] to-transparent"
        aria-hidden="true"
      />
    </span>
  );
}
