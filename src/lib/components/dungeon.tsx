import { Alegreya, Cinzel } from "next/font/google";
import type { ReactNode } from "react";
import "./dungeon.css";

const titleFont = Cinzel({ variable: "--font-title", subsets: ["latin"] });
const storyFont = Alegreya({
  variable: "--font-story",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

/** A page set against the dungeon wall. Parchment only works inside one. */
export function Dungeon({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <main
      className={`dungeon ${titleFont.variable} ${storyFont.variable} mx-auto flex w-full flex-1 flex-col px-6 ${className}`}
    >
      {/* Roughens the edges of the parchment in dungeon.css. */}
      <svg aria-hidden className="absolute size-0">
        <filter id="torn-edge">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" />
          <feDisplacementMap in="SourceGraphic" scale="9" />
        </filter>
      </svg>
      {children}
    </main>
  );
}
