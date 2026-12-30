import { Link } from 'react-router-dom'

type BrandMarkProps = {
  tone?: 'ink' | 'cream'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const markSizes = {
  sm: 'h-8 w-8 text-[13px]',
  md: 'h-10 w-10 text-[16px]',
  lg: 'h-12 w-12 text-[19px]',
}

export function BrandMark({ tone = 'ink', size = 'md', className = '' }: BrandMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`lf-mark ${tone === 'cream' ? 'lf-mark--cream' : ''} ${markSizes[size]} ${className}`}
    >
      LF
    </span>
  )
}

type BrandLockupProps = {
  to?: string
  tone?: 'ink' | 'cream'
  size?: 'sm' | 'md' | 'lg'
  subtitle?: string
  className?: string
}

export function BrandLockup({
  to = '/',
  tone = 'ink',
  size = 'md',
  subtitle,
  className = '',
}: BrandLockupProps) {
  const wordColor = tone === 'cream' ? 'text-paper-50' : 'text-navy-900'
  const subColor = tone === 'cream' ? 'text-paper-200/70' : 'text-navy-500'
  const wordSize = size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[24px]' : 'text-[20px]'

  return (
    <Link to={to} className={`group flex min-h-11 items-center gap-3 ${className}`}>
      <BrandMark tone={tone} size={size} />
      <span className="flex min-w-0 flex-col leading-none">
        <span className={`font-serif ${wordSize} font-semibold tracking-[-0.02em] ${wordColor}`}>
          Lègue Facile
        </span>
        {subtitle && (
          <span className={`mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] ${subColor}`}>
            {subtitle}
          </span>
        )}
      </span>
    </Link>
  )
}
