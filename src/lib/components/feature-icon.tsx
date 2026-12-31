import { getImageProps } from "next/image";
import type { ComponentProps, ReactNode } from "react";
import type { FeatureType, ObstacleLook } from "@/lib/creations/dungeon";

export const FEATURE_LABELS: Record<FeatureType, string> = {
  treasure: "Treasure",
  monster: "Monster",
  trap: "Trap",
  stairs: "Stairs",
  portal: "Portal",
  altar: "Altar",
  statue: "Statue",
  water: "Water",
  fire: "Fire",
  puzzle: "Puzzle",
  obstacle: "Obstacle",
};

/** An emoji, or a drawing in a 24 by 24 box where no emoji looks the part. */
const ICONS: Record<Exclude<FeatureType, "obstacle">, ReactNode> = {
  treasure: <TreasureChest />,
  monster: <HornedMonster />,
  trap: "⚠️",
  stairs: "🪜",
  portal: <SwirlingPortal />,
  altar: "🕯️",
  statue: "🗿",
  water: "💧",
  fire: "🔥",
  puzzle: "🧩",
};

const LOOK_ICONS: Record<ObstacleLook, ReactNode> = {
  rubble: <Rubble />,
  boulder: "🪨",
  vines: "🌿",
  ice: "🧊",
  web: "🕸️",
  logs: "🪵",
  crates: "📦",
};

/** Works in a page or, given x and y, as part of another drawing. */
export function FeatureIcon({
  feature,
  look = "rubble",
  picture,
  ...props
}: {
  feature: FeatureType;
  /** What it's made of, if it's an obstacle. */
  look?: ObstacleLook;
  /** The picture whose icon to show instead of the usual one. */
  picture?: string;
} & Omit<ComponentProps<"svg">, "viewBox" | "children">) {
  const usual = feature === "obstacle" ? LOOK_ICONS[look] : ICONS[feature];
  const icon = picture ? <Token picture={picture} /> : usual;
  return (
    <svg aria-hidden viewBox="0 0 24 24" {...props}>
      {typeof icon === "string" ? (
        <text x={12} y={12} fontSize={19} textAnchor="middle" dominantBaseline="central">
          {icon}
        </text>
      ) : (
        icon
      )}
    </svg>
  );
}

/** A creation's own icon, as a round counter. */
function Token({ picture }: { picture: string }) {
  const { props } = getImageProps({
    src: `/monsters/icons/${picture}`,
    alt: "",
    width: 64,
    height: 64,
  });
  return (
    <>
      <circle cx={12} cy={12} r={11.5} fill="#e8d5a8" />
      <image
        href={props.src}
        x={0.5}
        y={0.5}
        width={23}
        height={23}
        style={{ clipPath: "circle(50%)" }}
      />
      <circle cx={12} cy={12} r={11.3} fill="none" stroke="#2a0a0a" strokeWidth={1.2} />
    </>
  );
}

function HornedMonster() {
  return (
    <g stroke="#2a0a0a" strokeWidth={1} strokeLinejoin="round">
      <path
        d="M7 9.5C2.5 9 .5 5 2 1c1.5 3 4 4 7.5 4.5zM17 9.5c4.5-.5 6.5-4.5 5-8.5-1.5 3-4 4-7.5 4.5z"
        fill="#e8d5a8"
      />
      <path
        d="M12 4.5c5 0 8 3 7.7 7.5-.2 3.5-2.2 5-2.9 7.5-.7 2.5-2.8 3.5-4.8 3.5s-4.1-1-4.8-3.5C6.5 17 4.5 15.5 4.3 12 4 7.5 7 4.5 12 4.5z"
        fill="#a8231a"
      />
      <path d="M5.8 9.5l5.2 2.8c-.8 2-4.7 1.7-5.2-2.8zM18.2 9.5L13 12.3c.8 2 4.7 1.7 5.2-2.8z" fill="#ffd23f" />
      <path d="M7.3 16q4.7 1.8 9.4 0-.8 5.3-4.7 5.3T7.3 16z" fill="#2a0a0a" />
      <path
        d="M8.3 16.6l1 2.9 1.2-2.4zM15.7 16.6l-1 2.9-1.2-2.4z"
        fill="#fff8e6"
        stroke="none"
      />
    </g>
  );
}

function Rubble() {
  return (
    <g stroke="#2b2622" strokeWidth={1} strokeLinejoin="round">
      <path d="M7 11l3-6.5 5.5-1L18 9l-3 5H8.5z" fill="#a39a8e" />
      <path d="M1.5 20.5L3 13.5 7.5 10l4 3.5.5 7.5-6 1.5z" fill="#8a8177" />
      <path d="M12.5 21.5L12 14.5l4.5-5 5 3 1.5 7-3.5 2.5z" fill="#746b62" />
      <path d="M8 22.5l1-4.5 4-1.5 3.5 2.5.5 3.5z" fill="#b8afa2" />
      <path d="M10.5 6l1.5 3.5M5 14l2 2.5M17.5 13l.5 3" fill="none" strokeWidth={0.7} />
    </g>
  );
}

function SwirlingPortal() {
  return (
    <g strokeLinecap="round">
      <ellipse cx={12} cy={12} rx={8.5} ry={10.8} fill="#8d8798" stroke="#241a35" />
      <ellipse cx={12} cy={12} rx={6.3} ry={8.6} fill="#4a1a99" stroke="#241a35" />
      <g fill="none" strokeWidth={1.5}>
        <path d="M12 5.3c3.5.4 5 4 4.2 7.5-.7 3-3.2 5-5.4 4.2" stroke="#b27bff" />
        <path d="M12 18.7c-3.5-.4-5-4-4.2-7.5.7-3 3.2-5 5.4-4.2" stroke="#6fd6ff" />
      </g>
      <ellipse cx={12} cy={12} rx={1.9} ry={2.7} fill="#f2e6ff" />
    </g>
  );
}

function TreasureChest() {
  return (
    <g stroke="#3a1d08" strokeWidth={1} strokeLinejoin="round">
      <path d="M2.5 12L4 4.5Q4.4 2.5 6.5 2.5h11q2.1 0 2.5 2L21.5 12z" fill="#6b3a14" />
      <path d="M4.5 12L5.6 5.5h12.8L19.5 12z" fill="#3a1d08" stroke="none" />
      <path d="M3.5 13Q5 8.5 8.5 9 12 5 15.5 9q3.5-.5 5 4z" fill="#f5b921" />
      <g fill="#ffe07a" strokeWidth={0.6}>
        <circle cx={8} cy={10.7} r={1.7} />
        <circle cx={12.2} cy={9} r={1.7} />
        <circle cx={16.2} cy={10.9} r={1.7} />
      </g>
      <path d="M2.5 12.5h19v8q0 1-1 1h-17q-1 0-1-1z" fill="#9a5a22" />
      <path d="M5 12.5h2.5v9H5zM16.5 12.5H19v9h-2.5z" fill="#f5b921" strokeWidth={0.6} />
      <path d="M10 12.5h4v3.5q0 1.5-2 1.5t-2-1.5z" fill="#ffe07a" />
    </g>
  );
}
