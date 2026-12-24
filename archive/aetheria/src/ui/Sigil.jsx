/** Ornamental rotating sigil used on the loading screen. */
export default function Sigil({ className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-spin-slow text-amber-200/60">
        <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeWidth="0.6" />
        <circle cx="100" cy="100" r="84" fill="none" stroke="currentColor" strokeWidth="0.4" strokeDasharray="2 6" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return (
            <circle key={i} cx={100 + Math.cos(a) * 92} cy={100 + Math.sin(a) * 92} r={i % 3 === 0 ? 2.2 : 1.1} fill="currentColor" />
          )
        })}
      </svg>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-spin-slower text-violet-300/50">
        <polygon points="100,30 160,135 40,135" fill="none" stroke="currentColor" strokeWidth="0.6" />
        <polygon points="100,170 40,65 160,65" fill="none" stroke="currentColor" strokeWidth="0.6" />
        <circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" strokeWidth="0.4" />
      </svg>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-float">
        <defs>
          <linearGradient id="gem" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3d6" />
            <stop offset="0.5" stopColor="#e9b866" />
            <stop offset="1" stopColor="#9a7cff" />
          </linearGradient>
        </defs>
        <polygon points="100,62 122,100 100,138 78,100" fill="url(#gem)" opacity="0.9" />
        <polygon points="100,62 122,100 100,100" fill="#fff" opacity="0.25" />
      </svg>
    </div>
  )
}
