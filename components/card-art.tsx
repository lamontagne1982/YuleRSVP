import { CakeArt, BalloonsArt, NumberArt, HatsArt, CupcakeArt, GardenArt, WishStarArt } from "@/components/designs/birthday";
import { EidMoonArt, RamadanLanternsArt } from "@/components/designs/ramadan";
import { WreathArt, VillageArt, GingerbreadArt, OrnamentsArt, FireplaceArt, SleighArt, PoinsettiaArt } from "@/components/designs/christmas";
import {
  FireworksArt,
  ChampagneArt,
  MenorahArt,
  DreidelArt,
  AutumnWreathArt,
  PumpkinsArt,
  LanternsArt,
  FloralsArt,
  EasterEggsArt,
} from "@/components/designs/seasonal";
import { FamilyTreeArt } from "@/components/designs/reunion";
import { V622_SCENES } from "@/components/designs/v622";
import { Santa, type SceneProps } from "@/components/designs/shared";

type ArtProps = { className?: string };

/** Hand-drawn SVG scene of a snowman. No client code, safe in server and client components. */
export function SnowmanArt({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label="A smiling snowman in a red scarf and top hat"
      className={className}
    >
      <defs>
        <linearGradient id="yule-snowman-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b7d3e8" />
          <stop offset="1" stopColor="#eef6fb" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#yule-snowman-sky)" />

      {/* falling snow */}
      <g fill="#ffffff" opacity="0.9">
        <circle cx="22" cy="24" r="2" />
        <circle cx="48" cy="60" r="1.5" />
        <circle cx="30" cy="104" r="2" />
        <circle cx="168" cy="30" r="2" />
        <circle cx="150" cy="70" r="1.5" />
        <circle cx="178" cy="112" r="2" />
        <circle cx="134" cy="22" r="1.5" />
        <circle cx="70" cy="18" r="1.5" />
        <circle cx="16" cy="150" r="1.5" />
        <circle cx="186" cy="150" r="1.5" />
      </g>

      {/* ground */}
      <ellipse cx="100" cy="200" rx="140" ry="34" fill="#ffffff" />
      <ellipse cx="100" cy="178" rx="56" ry="7" fill="#d5e3ee" />

      {/* arms (behind body) */}
      <g
        stroke="#6b4a2b"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      >
        <path d="M72 88 L36 68" />
        <path d="M52 77 L45 62" />
        <path d="M128 88 L164 68" />
        <path d="M148 77 L155 62" />
      </g>

      {/* body */}
      <g fill="#ffffff" stroke="#c9d9e6" strokeWidth="2">
        <circle cx="100" cy="140" r="42" />
        <circle cx="100" cy="88" r="30" />
        <circle cx="100" cy="48" r="22" />
      </g>

      {/* scarf */}
      <rect x="80" y="68" width="40" height="10" rx="5" fill="#7a1f1f" />
      <rect x="108" y="72" width="10" height="26" rx="3" fill="#7a1f1f" />
      <rect x="108" y="82" width="10" height="3" fill="#c9a227" />
      <rect x="108" y="90" width="10" height="3" fill="#c9a227" />

      {/* hat */}
      <rect x="76" y="28" width="48" height="7" rx="3.5" fill="#2b2b2b" />
      <rect x="84" y="8" width="32" height="24" rx="3" fill="#2b2b2b" />
      <rect x="84" y="23" width="32" height="7" fill="#7a1f1f" />
      <rect
        x="96"
        y="22"
        width="8"
        height="9"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1.5"
      />

      {/* face */}
      <circle cx="92" cy="45" r="2.6" fill="#222" />
      <circle cx="108" cy="45" r="2.6" fill="#222" />
      <polygon points="100,49 121,54 100,58" fill="#e8832a" />
      <g fill="#222">
        <circle cx="90" cy="58" r="1.4" />
        <circle cx="95" cy="61" r="1.4" />
        <circle cx="100" cy="62" r="1.4" />
        <circle cx="105" cy="61" r="1.4" />
        <circle cx="110" cy="58" r="1.4" />
      </g>

      {/* buttons */}
      <g fill="#2b2b2b">
        <circle cx="100" cy="86" r="2.6" />
        <circle cx="100" cy="98" r="2.6" />
        <circle cx="100" cy="124" r="2.6" />
        <circle cx="100" cy="138" r="2.6" />
        <circle cx="100" cy="152" r="2.6" />
      </g>
    {/* v6.22: Santa beside the snowman */}
      <Santa x={36} y={188} s={0.62} wave />
    </svg>
  );
}

/** Hand-drawn SVG scene of a decorated Christmas tree with presents. */
export function ChristmasTreeArt({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label="A decorated Christmas tree with a gold star and presents"
      className={className}
    >
      <defs>
        <linearGradient id="yule-tree-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f4332" />
          <stop offset="1" stopColor="#3a6a52" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#yule-tree-sky)" />

      {/* falling snow */}
      <g fill="#ffffff" opacity="0.85">
        <circle cx="20" cy="26" r="2" />
        <circle cx="44" cy="70" r="1.5" />
        <circle cx="26" cy="116" r="2" />
        <circle cx="170" cy="28" r="2" />
        <circle cx="156" cy="76" r="1.5" />
        <circle cx="180" cy="120" r="2" />
        <circle cx="140" cy="18" r="1.5" />
        <circle cx="64" cy="16" r="1.5" />
      </g>

      {/* ground */}
      <ellipse cx="100" cy="202" rx="140" ry="32" fill="#ffffff" />

      {/* trunk */}
      <rect x="92" y="150" width="16" height="22" rx="2" fill="#6b4a2b" />

      {/* tiers: bottom, middle, top */}
      <polygon points="100,84 48,152 152,152" fill="#206b3f" />
      <polygon points="100,56 60,114 140,114" fill="#277a4a" />
      <polygon points="100,34 72,80 128,80" fill="#2e8b57" />

      {/* garlands */}
      <g
        fill="none"
        stroke="#c9a227"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 4"
      >
        <path d="M80 74 Q100 86 120 74" />
        <path d="M68 108 Q100 124 132 108" />
        <path d="M56 144 Q100 164 144 144" />
      </g>

      {/* ornaments */}
      <circle cx="108" cy="66" r="3.5" fill="#d94a4a" />
      <circle cx="90" cy="70" r="3" fill="#f7f1e3" />
      <circle cx="84" cy="100" r="4" fill="#c9a227" />
      <circle cx="116" cy="102" r="4" fill="#d94a4a" />
      <circle cx="100" cy="92" r="3.5" fill="#f7f1e3" />
      <circle cx="76" cy="134" r="4" fill="#d94a4a" />
      <circle cx="124" cy="136" r="4" fill="#c9a227" />
      <circle cx="100" cy="126" r="4" fill="#f7f1e3" />
      <circle cx="100" cy="142" r="3.5" fill="#d94a4a" />

      {/* star */}
      <polygon
        transform="translate(100 32)"
        points="0,-12 2.94,-4.05 11.41,-3.71 4.76,1.55 7.05,9.71 0,5 -7.05,9.71 -4.76,1.55 -11.41,-3.71 -2.94,-4.05"
        fill="#c9a227"
        stroke="#f2d97a"
        strokeWidth="1"
      />

      {/* presents */}
      <rect x="54" y="164" width="24" height="18" rx="2" fill="#7a1f1f" />
      <rect x="64" y="164" width="4" height="18" fill="#c9a227" />
      <rect x="54" y="171" width="24" height="4" fill="#c9a227" />
      <rect x="124" y="168" width="22" height="14" rx="2" fill="#c9a227" />
      <rect x="133" y="168" width="4" height="14" fill="#7a1f1f" />
    {/* v6.22: Santa beside the tree */}
      <Santa x={172} y={192} s={0.58} />
    </svg>
  );
}

const SCENES: Record<string, (props: SceneProps) => React.ReactElement> = {
  snowman: SnowmanArt,
  christmas_tree: ChristmasTreeArt,
  xmas_wreath: WreathArt,
  xmas_village: VillageArt,
  xmas_gingerbread: GingerbreadArt,
  xmas_ornaments: OrnamentsArt,
  xmas_fireplace: FireplaceArt,
  xmas_sleigh: SleighArt,
  xmas_poinsettia: PoinsettiaArt,
  bday_cake: CakeArt,
  bday_balloons: BalloonsArt,
  bday_number: NumberArt,
  bday_hats: HatsArt,
  bday_cupcake: CupcakeArt,
  bday_garden: GardenArt,
  bday_stars: WishStarArt,
  ny_fireworks: FireworksArt,
  ny_champagne: ChampagneArt,
  hanukkah_menorah: MenorahArt,
  hanukkah_dreidel: DreidelArt,
  fall_wreath: AutumnWreathArt,
  fall_pumpkins: PumpkinsArt,
  family_tree: FamilyTreeArt,
  general_lanterns: LanternsArt,
  general_florals: FloralsArt,
  easter_eggs: EasterEggsArt,
  ramadan_lanterns: RamadanLanternsArt,
  ramadan_mosque: EidMoonArt,
  eid_fitr_moon: EidMoonArt,
  eid_adha_moon: EidMoonArt,
  ...V622_SCENES,
};

/** Renders any registered design (lib/occasions.ts). Unknown ids fall back to the snowman. */
export function CardArt({
  design,
  className,
  age,
  name,
}: {
  design: string;
  className?: string;
  /** Birthday designs show the age. */
  age?: number | null;
  name?: string | null;
}) {
  const Art = SCENES[design] ?? SnowmanArt;
  return <Art className={className} age={age} name={name} />;
}
