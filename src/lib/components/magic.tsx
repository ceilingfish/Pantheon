import type { CSSProperties } from "react";

const SPARKS = 20;

/**
 * A burst of stars from the middle of the nearest positioned parent. It plays
 * once when it is mounted, so give it a new key to play it again.
 */
export function Sparks({ color }: { color?: string }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {Array.from({ length: SPARKS }, (_, index) => {
        // Fan out over the top: sparks going down would make a chat scroll.
        const angle = (Math.PI * index) / (SPARKS - 1);
        const distance = 70 + ((index * 37) % 80);
        return (
          <span
            key={index}
            className="spark"
            style={
              {
                "--x": `${Math.round(Math.cos(angle) * distance * 1.6)}px`,
                "--y": `${Math.round(-Math.sin(angle) * distance)}px`,
                "--size": `${10 + ((index * 5) % 15)}px`,
                "--delay": `${(index * 53) % 260}ms`,
                ...(color && { "--spark": color }),
              } as CSSProperties
            }
          />
        );
      })}
    </span>
  );
}

const RUNES = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ";

/** A turning ring of runes, for while something is being conjured. */
export function SummoningCircle({ className = "size-24" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      className={`summoning-circle shrink-0 ${className}`}
    >
      <g>
        <circle cx="50" cy="50" r="47" />
        <circle cx="50" cy="50" r="35" />
        {[...RUNES].map((rune, index) => (
          <text
            key={rune}
            x="50"
            y="12.5"
            fontSize="9"
            textAnchor="middle"
            fill="currentColor"
            stroke="none"
            transform={`rotate(${(index * 360) / RUNES.length} 50 50)`}
          >
            {rune}
          </text>
        ))}
      </g>
      <g>
        <path d="M50 17 78.6 66.5H21.4ZM50 83 21.4 33.5H78.6Z" />
      </g>
      <circle cx="50" cy="50" r="9" fill="currentColor" stroke="none" />
    </svg>
  );
}
