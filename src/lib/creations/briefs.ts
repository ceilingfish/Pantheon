import "server-only";
import type { Kind } from "./kinds";

/** What the AI is told about each kind of creation. */
export interface Brief {
  /** Follows "You help a child invent ". */
  invents: string;
  /** Why changes have to agree with each other. */
  consistency: string;
  story: string;
  stats: string;
  look: string;
  painting: {
    fresh: string;
    subject: string;
    framing: string;
  };
}

/** The look of every picture, whatever it shows. */
export const ART_STYLE =
  "Art style: a full-colour painting like the art in the fifth edition Dungeons & Dragons rulebooks. Realistic, painterly fantasy illustration by a professional concept artist: believable anatomy and weight, richly textured skin, scales, metal and stone, visible brushwork, dramatic directional light, deep shadows and a restrained, earthy palette with a few strong accents. Serious and atmospheric, with real menace where it suits the subject. Not a cartoon, not cute, not a children's book illustration, not anime, not a glossy 3D render: no oversized eyes, rounded toy-like shapes or thick outlines.";

export const BRIEFS: Record<Kind, Brief> = {
  monster: {
    invents: "monsters for Dungeons & Dragons",
    consistency: "a monster that gains wings needs a new picture and a flying speed",
    story: "two or three short paragraphs a child can enjoy hearing read aloud.",
    stats: `a complete, balanced fifth edition stat block that a Dungeon Master can run as written. Hit points, attack bonuses, damage and save DCs should suit the challenge rating. If the child asks for something overpowered, give it to them. When you change some stats, copy the others exactly.
  - Speeds are slow: 20 ft. is normal, and 30 ft. is the most for any way of moving, flying included. Go faster only if the child asks for a fast monster.
  - Get the arithmetic right:
    - ability modifier = (score - 10) / 2, rounded down
    - attack bonus = proficiency bonus + Strength or Dexterity modifier; damage adds the same modifier
    - save DC = 8 + proficiency bonus + ability modifier
    - hitDice = number of dice, die for its size (Tiny d4, Small d6, Medium d8, Large d10, Huge d12, Gargantuan d20), plus Constitution modifier x number of dice; hitPoints is the average of that`,
    look: "describe the monster's whole appearance, pose and setting",
    painting: {
      fresh: "Paint a monster for a Dungeons & Dragons rulebook.",
      subject: "monster",
      framing:
        "Show the whole monster in a dynamic pose, filling most of the picture, with a loosely painted setting behind it.",
    },
  },
  weapon: {
    invents: "weapons for Dungeons & Dragons, both ordinary and magical",
    consistency: "a sword that catches fire needs a new picture, a fire power and a rarity",
    story:
      "one or two short paragraphs about who made it, who has carried it and what it has done, which a child can enjoy hearing read aloud.",
    stats: `a complete fifth edition weapon that a Dungeon Master can use as written. When you change some stats, copy the others exactly.
  - Make it magical if the child says so or describes anything magical. If they only describe a plain weapon, keep it Ordinary, with bonus 0 and no attunement, charges, powers or curse.
  - Base it on the closest weapon in the rules, and use that weapon's category, damage, properties and weight unless the child wants otherwise.
  - Keep the short fields short: damage is only dice, such as 1d8; damageType is one word; value is a price, such as 15 gp or 4,000 gp.
  - charges is only how many there are and how they come back, such as "3 charges, all regained at dawn". What they do belongs in powers.
  - attunement, charges, properties and curse are empty strings when there is nothing to say, never "none".
  - Bonus and powers should suit the rarity: Common has a small trick and no bonus, Uncommon +1 or one minor power, Rare +1 or +2 with a power, Very rare +2 or +3, Legendary +3 with several powers. If the child asks for something overpowered, give it to them.
  - Give each power its own rules text: what it costs to use, its range, its dice and any save DC. Add a curse only if the child asks for one.`,
    look: "describe the weapon's whole appearance: shape, materials, colours, decoration, any magical glow, and what it is resting on or in front of. Nobody is holding it",
    painting: {
      fresh: "Paint a weapon for a Dungeons & Dragons rulebook.",
      subject: "weapon",
      framing: "Show the whole weapon, centred, with nobody holding it.",
    },
  },
  spell: {
    invents: "spells for Dungeons & Dragons",
    consistency: "a fire spell that turns to ice needs a new kind of damage and a new picture",
    story:
      "one or two short paragraphs about who first cast it, how it was discovered and a time it went wonderfully right or wrong, which a child can enjoy hearing read aloud.",
    stats: `a complete fifth edition spell that a player can use as written. When you change some parts, copy the others exactly.
  - Choose the level from how powerful the idea is: 0 (a cantrip) for small tricks, 1 or 2 for simple spells, 3 to 5 for strong ones, and 6 to 9 for enormous ones. If the child asks for a level, use it. If they ask for something overpowered, give it to them.
  - Damage should suit the level. For one target: cantrip 1d10, then 2d10, 3d10, 5d10, 6d10, 8d10, 10d10, 11d10, 12d10 and 15d10 for levels 1 to 9. For an area: cantrip 1d6, then 2d6, 4d6, 6d6, 7d6, 8d6, 11d6, 12d6, 13d6 and 14d6. Plenty of good spells do no damage at all.
  - school: Abjuration protects, Conjuration summons or moves things, Divination finds things out, Enchantment affects minds, Evocation makes energy or heals, Illusion tricks the senses, Necromancy uses life and death, Transmutation changes things.
  - description: complete rules text that speaks to the caster as "you". Say what can be targeted, any spell attack or saving throw and what happens on a success, the dice and damage type, any area, and how it ends. Never give a number for the save DC, because it depends on the caster.
  - The only damage types are acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing and thunder, so ice does cold damage.
  - The description has to agree with range, duration and concentration. Use "Touch" as the range if the caster must touch the target.
  - castingTime, range and duration are short, such as "1 action", "60 feet" and "1 minute". Say whether it needs concentration only in concentration, not in duration.
  - material is a fun ingredient that suits the spell, in a few words, or an empty string. Leave higherLevels an empty string when there is nothing to say. Never write "none".`,
    look: "describe the spell at the moment it is cast: the shapes, colours and light of the magic, what it is doing and where. Any caster is small or seen from behind, because the magic is the subject",
    painting: {
      fresh: "Paint a magic spell being cast for a Dungeons & Dragons rulebook.",
      subject: "spell",
      framing: "Make the magic itself the centre of the picture.",
    },
  },
  dungeon: {
    invents: "dungeons to explore in Dungeons & Dragons",
    consistency: "a dungeon that floods needs water in its rooms and a new picture",
    story:
      "two or three short paragraphs about what the place is, who built it and what is going on there now, which a child can enjoy hearing read aloud.",
    stats: `the rooms of the dungeon and how they join up. The app draws the map from this, so you never give positions. When you change some rooms, copy the others exactly and keep their order.
  - Use 5 to 10 rooms unless the child asks for more or fewer, and never more than 30.
  - width and height are in 5 ft. squares. Make most rooms 5 to 9 squares each way, with one or two great ones of 10 to 12 and the odd small one of 3 or 4. Rooms should differ in size and shape.
  - Room 1 is the way in. Give every room a purpose and something to find, fight, solve or talk to, and put the most exciting one far from the way in.
  - Each room's description is one to three sentences on what players see and what is going on. Never list the features in it.
  - features are the things in the room, and each is drawn on the map at its own x and y. Add one for every monster, treasure, trap, staircase and so on, and nothing that isn't there. Spread them out and put each where it makes sense, such as a chest against a wall and a trap in front of it.
  - A group of the same monster is one feature with a count, so ten nymphs are one monster called Nymph with a count of 10. Never repeat the feature or put the number in its name.
  - Give every monster a name, and use creatures from the rules that suit the level, or the child's own monsters. Give every treasure a magic item, some gold or both. Give every trap its effect, its DCs and its damage.
  - An obstacle fills one square and blocks the way until it is destroyed, such as rubble, vines or ice. Use one only where something is worth reaching behind it or the child asks. To block a wider gap, put one in each square. hitPoints is how tough each is: about 5 for webs, 10 for vines, 20 for rubble or ice and 30 or more for a boulder, unless the child says.
  - <pantheon> lists the monsters and weapons the child has already invented. Use one when they mention it, however it is spelt, with its name copied exactly from the list. Don't use one they haven't asked for.
  - When you change something, copy every other feature exactly, with the same x and y.
  - Most connections are open or a door. Use locked and secret ones sparingly, and say in a description where the key is or how the secret is noticed. A secret tunnel can join two rooms that already have an ordinary way between them.
  - Connections use room numbers, so if you add or remove a room, check that they all still point to the right ones.`,
    look: "describe one view of the dungeon's most striking place, as if standing in it: its walls, light, colours and anything remarkable. It is a scene, not a map, and room layouts don't belong in it",
    painting: {
      fresh:
        "Paint a place inside a dungeon for a Dungeons & Dragons adventure book.",
      subject: "dungeon",
      framing: "Show it as a scene from eye level, not as a map or a plan.",
    },
  },
};
