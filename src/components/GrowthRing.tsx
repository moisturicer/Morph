import type { Stage } from '../types'

const RADIUS = 80
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const STAGE_COLOR: Record<Stage, string> = {
  egg:         '#d97706',
  caterpillar: '#16a34a',
  chrysalis:   '#0891b2',
  butterfly:   'url(#ring-grad)',
}

const STAGE_GLOW: Record<Stage, string> = {
  egg:         'rgba(217,119,6,0.35)',
  caterpillar: 'rgba(22,163,74,0.35)',
  chrysalis:   'rgba(8,145,178,0.35)',
  butterfly:   'rgba(109,40,217,0.35)',
}

function stageInfo(streak: number): { stage: Stage; progress: number; daysToNext: number | null } {
  if (streak >= 66) return { stage: 'butterfly',   progress: 1,                  daysToNext: null }
  if (streak >= 21) return { stage: 'chrysalis',   progress: (streak - 21) / 45, daysToNext: 66 - streak }
  if (streak >= 7)  return { stage: 'caterpillar', progress: (streak - 7)  / 14, daysToNext: 21 - streak }
  return               { stage: 'egg',         progress: streak / 7,         daysToNext: 7  - streak }
}

interface Props {
  streak: number
  size?: number
}

export default function GrowthRing({ streak, size = 200 }: Props) {
  const { stage, progress, daysToNext } = stageInfo(streak)
  const stroke = STAGE_COLOR[stage]
  const glow   = STAGE_GLOW[stage]
  const offset = CIRCUMFERENCE * (1 - progress)

  return (
    <div className="growth-ring-wrap">
      <em className="sparkle sparkle-a">✦</em>
      <em className="sparkle sparkle-b">✦</em>
      <em className="sparkle sparkle-c">✦</em>
      <em className="sparkle sparkle-d">✦</em>

      <svg width={size} height={size} viewBox="0 0 200 200" aria-label={`${streak} day streak, ${stage} stage`}>
        <defs>
          <linearGradient id="ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--dusk, #6d28d9)" />
            <stop offset="100%" stopColor="var(--petal, #d946ef)" />
          </linearGradient>
          <filter id="ring-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feFlood floodColor={glow} result="color" />
            <feComposite in="color" in2="blur" operator="in" result="glow" />
            <feMerge><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* track ring */}
        <circle cx="100" cy="100" r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          opacity="0.08" />

        {/* progress arc */}
        <circle cx="100" cy="100" r={RADIUS}
          fill="none"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform="rotate(-90 100 100)"
          filter="url(#ring-glow)"
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.4,0,0.2,1)' }} />

        {/* streak number — Georgia numerals */}
        <text x="100" y="98"
          textAnchor="middle"
          fontFamily="Georgia, 'Times New Roman', serif"
          fontSize="40"
          fontWeight="normal"
          fill="currentColor">
          {streak}
        </text>

        {/* stage label */}
        <text x="100" y="118"
          textAnchor="middle"
          fontFamily="system-ui, sans-serif"
          fontSize="11"
          fontWeight="600"
          letterSpacing="0.12em"
          fill={stage === 'butterfly' ? 'var(--dusk, #6d28d9)' : stroke}
          style={{ textTransform: 'uppercase' }}>
          {stage}
        </text>

        {/* days to next */}
        {daysToNext !== null && (
          <text x="100" y="136"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontSize="10"
            fill="currentColor"
            opacity="0.4">
            {daysToNext}d to next stage
          </text>
        )}
      </svg>
    </div>
  )
}
