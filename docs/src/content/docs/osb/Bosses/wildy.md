---
title: "Wilderness"
---

The Wilderness is a high-risk, high-reward area featuring some of the most dangerous bosses and activities in the game. You can fight bosses like Callisto, Vet'ion, and Venenatis, as well as Revenants, for a chance at valuable uniques and resources, but risk losing your gear and loot to player killers (PKers).

## PK & Death Chance

There are three PKer peak periods, changing every ~2 hours. The chance to encounter a PKer per minute is:

| PK Peak Times | Callisto, Vet'ion, Venenatis | Artio, Calvarion, Spindel |
| ------------- | ---------------------------- | ------------------------- |
| Low           | 1.52%                        | 2.85%                     |
| Medium        | 7.59%                        | 14.29%                    |
| High          | 18.98%                       | 35.71%                    |

If you encounter a PKer, you lose some KC and loot. The base chance of being PKed is 10%, modified by:

- Your wildy gear's defensive stats (60% magic, 40% ranged, 20% melee)
- Anti-PK supplies, see [Smite Chance](#smite-chance)
- Having [[prayer:43]] for overheads
- Your wildy boss experience
- Being in a multi-combat area

### Smite Chance

You need [[prayer:25]] for Protect Item. With the following supplies, the chance of being smited (per death) is 1/300; without, it's 1/20:

- [[Saradomin brew(4)]]: 1 per 4 minutes
- [[Blighted Super restore(4)]]: 1 per 8 minutes
- [[Blighted karambwan]]: 1 per 4 minutes

### Wildy Gear

You always keep your best 4 items (or 3 if smited). Check what you keep or lose with [[/gear view setup\:Lost On Wildy Death]]. Untradeables or 0-value items may not be protected.

## Revenants

Killing Revenants allows you to collect wildy weapons and many high-tier resources, but gives you the highest risk of being PKed.

To start a trip, use (for example) [[/k name\:Revenant imp]].

---

### Boosts

- You get faster kill times based on your attack style bonus (range, magic, or crush).
- Charged wildy weapon: 35% (must be equipped in wildy setup)
- [[Salve amulet]]: 20% (must be equipped in wildy setup, [[Salve Amulet(ei)]] needed if training range or mage)
- [[Revenant cave teleport]]: 5%

---

### Uniques

#### Bracelets

A [[Bracelet of ethereum]] can be charged using 2000 [[revenant ether]] but currently has no bot benefit. You can dismantle for 250 [[revenant ether]] each.

- [[/create item\:bracelet of ethereum]]
- [[/create item\:revenant ether]]

#### Revenant Weapons

Charged wildy weapons give boosts at revs and other wildy bosses. Charging costs 7000 [[revenant ether]].

- [[/create item\:viggora's chainmace]]
- [[/create item\:craw's bow]]
- [[/create item\:thammaron's sceptre]]

#### Ancient Items

You can sell ancient items for their OSRS values using [[/sell items\:1 Ancient totem]].

### Drop Rates

Every revenant kill guarantees [[Revenant ether]] (quantity depends on the revenant, up to 1–12 from dragons/knights) and rolls the regular drop table, which includes [[Bracelet of ethereum (uncharged)]] and [[Revenant cave teleport]].

On top of that, one sequential roll is made per kill — the first success wins, so you can only receive one of: a unique-table item, seeds, or an ancient item. The unique table is [[Amulet of avarice]] (2/5), [[Craw's bow (u)]] (1/5), [[Thammaron's sceptre (u)]] (1/5), and [[Viggora's chainmace (u)]] (1/5). Being on a revenant slayer task makes the unique roll ~5x more common (ancient/seed rolls are unchanged):

| Revenant | Unique table (off task) | Unique table (on task) |
| --- | --- | --- |
| Imp | 1/161,334 | 1/3,226 |
| Goblin | 1/10,751 | 1/2,150 |
| Hobgoblin / Pyrefiend | 1/4,605 | 1/921 |
| Cyclops / Demon / Hellhound | 1/3,579 | 1/716 |
| Dark beast / Ork | 1/3,227 | 1/645 |
| Dragon / Knight | 1/2,933 | 1/587 |

So e.g. a specific weapon ([[Craw's bow (u)]], [[Thammaron's sceptre (u)]], or [[Viggora's chainmace (u)]]) from an on-task revenant dragon is 1/587 × 1/5 = 1/2,935 per kill.

If the unique roll fails, the kill then rolls (in order) for 2–7 [[Yew seed]], 2–7 [[Magic seed]], and the ancient items ([[Ancient emblem]], [[Ancient totem]], [[Ancient crystal]], [[Ancient statuette]], [[Ancient medallion]], [[Ancient effigy]], [[Ancient relic]]), each at revenant-specific rates — e.g. from a revenant dragon: seeds 1/1,100 each, totem 1/1,100, crystal 1/1,467, statuette 1/2,000, emblem/medallion/effigy/relic 1/4,400 each (all slightly reduced by the rolls before them).

## Wildy Bosses

Killing Callisto, Vet'ion, or Venenatis (and their weaker variants) can risk some of your gear in your wildy setup. **Do not equip items you're not willing to lose.** See [Wildy Gear](#wildy-gear). You are never skulled, so you keep your best 4 items (or 3 if smited). For info on boosts and requirements for Wilderness bosses, see [monsters](/osb/monsters).

### Voidwaker

Combine all three [[voidwaker]] pieces (obtained from wildy bosses) using [[/create item\:voidwaker]].

### Upgraded Revenant Weapons

You can upgrade and charge revenant weapons using 7000 [[revenant ether]] for better boosts, using the upgrade pieces from wildy bosses.

- [[/create item\:Webweaver bow]]
- [[/create item\:Accursed sceptre]]
- [[/create item\:Ursine chainmace]]

### Drop Rates

Rates are per kill, before any PK loot loss. Uniques are rolled in the order listed and only one unique can drop per kill, so later items are slightly rarer than their nominal roll. Pet, clue, and bone rolls are independent.

**Callisto, Vet'ion, and Venenatis** (same rates; the upgrade item and Voidwaker piece differ):

| Drop | Rate |
| --- | --- |
| [[Claws of callisto]] / [[Skull of vet'ion]] / [[Fangs of venenatis]] | 1/196 |
| [[Dragon 2h sword]] | ~1/257 |
| [[Dragon pickaxe]] | ~1/258 |
| [[Voidwaker hilt]] / [[Voidwaker blade]] / [[Voidwaker gem]] | ~1/365 |
| [[Tyrannical ring]] / [[Ring of the gods]] / [[Treasonous ring]] | ~1/520 |
| Any unique | ~1/57.1 (1.75%) |
| Pet ([[Callisto cub]] / [[Vet'ion jr.]] / [[Venenatis spiderling]]) | 1/1,500 |
| [[Clue scroll (elite)]] | 1/100 |
| [[Long bone]] | 1/400 |
| [[Curved bone]] | 1/5,013 |

**Artio, Calvar'ion, and Spindel** (same rates):

| Drop | Rate |
| --- | --- |
| [[Dragon 2h sword]] | 1/358 |
| [[Dragon pickaxe]] | ~1/359 |
| [[Claws of callisto]] / [[Skull of vet'ion]] / [[Fangs of venenatis]] | ~1/622 |
| [[Tyrannical ring]] / [[Ring of the gods]] / [[Treasonous ring]] | ~1/721 |
| [[Voidwaker hilt]] / [[Voidwaker blade]] / [[Voidwaker gem]] | ~1/920 |
| Any unique | ~1/103.5 (0.97%) |
| Pet | 1/2,800 |
| [[Clue scroll (elite)]] | 1/100 |

Artio and Calvar'ion also roll [[Long bone]] 1/400 and [[Curved bone]] 1/5,013; Spindel does not. Vet'ion and Calvar'ion also roll [[Skeleton champion scroll]] 1/5,000.

**Other Wilderness bosses:**

| Boss | Notable rates |
| --- | --- |
| [[Chaos elemental]] | [[Pet chaos elemental]] 1/300, [[Dragon pickaxe]] 1/256, [[Clue scroll (elite)]] 1/200 |
| [[Chaos fanatic]] | [[Odium shard 1]] or [[Malediction shard 1]] 1/124 for either (1/248 each), [[Pet chaos elemental]] 1/1,000, [[Clue scroll (hard)]] 1/128 |
| [[Crazy archaeologist]] | [[Odium shard 2]] or [[Malediction shard 2]] 1/116 for either (1/232 each), [[Fedora]] 1/116, [[Clue scroll (hard)]] 1/128 |
| [[Scorpia]] | [[Odium shard 3]] or [[Malediction shard 3]] 1/95 for either (1/190 each), [[Scorpia's offspring]] 1/2,016, [[Ensouled scorpion head]] 1/18, [[Clue scroll (hard)]] 1/100 |
