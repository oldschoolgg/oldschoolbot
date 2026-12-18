---
title: "The Verdant Island"
---

The Verdant Island is a major content update introducing a new zone with bosses, minigames, skilling activities, equipment, and a deep island progression system that ranges from mid to endgame.

## Island Upgrades

Players collectively invest resources into twelve upgrade categories, each with five tiers. All upgrades except the Grand Conduit require **weekly maintenance** to remain active. Failing to maintain these costs suspends bonuses until serviced.

Players can **assign** the island to one category per week. The assigned category gains **+30%** to its effects; all others receive **-20%**.

### Maintenance & Worker Focus

Maintenance runs on a **7-day window**. Each week, every category (except the Grand Conduit) demands a randomly chosen subset of 1–5 items from that tier's cost pool, scaled by tier (1.0x at T1, 1.35x at T2, 1.7x at T3, 2.05x at T4 and 2.1x at T5) and by category (Boss, Minigame and Gathering demand 3x; Archon Sanctum 4x; Astral Observatory and Supply Depot 0.2x; the five gathering camps 0.7x). The Supply Depot reduces all maintenance demand by 3% per tier, up to 15%. Use [[/island preview]] to see this week's demand without paying, and [[/island maintain]] to pay it.

Worker focus (**assign**) is not free: collecting from a focused camp costs items per collect — 50 Cannonball (boss), 10 Raw rocktail (minigame), 75 Elder logs (gathering), 30 Raw trout (fishing), 40 Coal (mining), 40 Willow logs (woodcutting), 20 Pale energy (divination) or 25 Potato seed (farming). Archon Sanctum, Astral Observatory, Grand Conduit and Supply Depot cannot be assigned.

## Commands

| Command                        | Description                                        |
| ------------------------------ | -------------------------------------------------- |
| [[/island contribute]]         | Contribute resources toward the next tier          |
| [[/island complete]]           | Complete an upgrade once resources are contributed |
| [[/island view]]               | View current island state                          |
| [[/island assign]]             | Set the weekly focus category                      |
| [[/island unassign]]           | Clear the weekly focus                             |
| [[/island gather collect]]     | Collect passively accumulated resources            |
| [[/island gather collect_all]] | Collect passively accumulated materials from all skill upgrades |
| [[/island gather preview]]     | Preview accumulated resources                      |
| [[/island gather view]]        | View active passive gathering status               |
| [[/island gather lifetime]]    | View total lifetime materials collected from all gathering camps |
| [[/island lifetime]]           | View total lifetime materials spent on maintenance and upgrades |
| [[/island maintain]]           | Pay weekly maintenance cost                        |
| [[/island preview]]            | Preview this week's maintenance demand without paying |
| [[/island summary]]            | View all upgrades and their status                 |

## Upgrade Categories

| Category                  | Bonus                                               |
| ------------------------- | --------------------------------------------------- |
| Warcamp Fortifications    | Up to 25% faster boss kills (5% per tier)           |
| Archon Sanctum            | Unlocks the Archon; up to +50% Archon loot at T5    |
| Settlement Infrastructure | Up to 25% better minigame rewards (5% per tier)     |
| Expedition Outfitters     | Up to 25% faster gathering (5% per tier)            |
| Astral Observatory        | Up to +2.5% global XP (0.5% per tier)              |
| Grand Conduit             | Applies 20% per tier of Warcamp, Settlement and Expedition bonuses globally (up to 100% at T5); needs no maintenance |
| Supply Depot              | Reduces all weekly maintenance demand by 3% per tier (up to 15% at T5) |
| Fishing Docks             | Passively accumulates fish up to level 120 at T5    |
| Excavation Tunnels        | Passively accumulates ore up to level 120 at T5     |
| Lumberyard                | Passively accumulates logs up to level 120 at T5    |
| Divination Spire          | Passively accumulates energy up to level 120 at T5  |
| Fertile Fields            | Passively accumulates crops up to level 120 at T5   |

The five gathering categories accumulate resources passively, capping at **24 hours**. Content level scales with tier: T1 unlocks up to level 40, T2 up to 60, T3 up to 75, T4 up to 90, T5 up to 120. Gathering ticks every 15 minutes with 2/4/7/11/16 rolls per tick by tier (T1–T5); each roll picks a weighted item and grants 1–4 base items (multiplied by 3.0 and the category's rate multiplier).

### Astral Observatory XP Bonus

| Tier | Global XP Bonus |
| ---- | --------------- |
| 1    | +0.5%           |
| 2    | +1.0%           |
| 3    | +1.5%           |
| 4    | +2.0%           |
| 5    | +2.5%           |

## Upgrade Costs

Coins are required at every tier. **Costs below are rounded** (e.g. `1.8k`,
`3.5k`), so the totals are approximate, not exact — check [[/island view]]
for the exact amounts.

### Warcamp Fortifications

| Material            | T1    | T2    | T3    | T4    | T5    | **Total** |
| ------------------- | ----- | ----- | ----- | ----- | ----- | --------- |
| Coins               | 1B    | 2B    | 3B    | 4B    | 5B    | **15B**   |
| Colossal stem       | 1.8k  | 5.2k  | —     | —     | —     | **7.0k**  |
| Crystalline ore     | 700   | 1.8k  | 3.5k  | 7k    | 14k   | **26.9k** |
| Iron ore            | 7k    | —     | —     | —     | —     | **7k**    |
| Coal                | 14k   | —     | —     | —     | —     | **14k**   |
| Cannonball          | 8.8k  | —     | —     | —     | —     | **8.8k**  |
| Dense crystal shard | —     | 1.8k  | 5.2k  | 10.5k | 21k   | **38.5k** |
| Adamantite ore      | —     | 10.5k | —     | —     | —     | **10.5k** |
| Runite ore          | —     | 14k   | —     | —     | —     | **14k**   |
| Battlestaff         | —     | 5.2k  | —     | —     | —     | **5.2k**  |
| Ancient cap         | —     | —     | 700   | 1.4k  | 2.8k  | **4.9k**  |
| Runite bar          | —     | —     | 7k    | 17.5k | 28k   | **52.5k** |
| Amethyst            | —     | —     | 8.8k  | 17.5k | 35k   | **61.2k** |
| Blue dragon scale   | —     | —     | 7k    | 10.5k | 10.5k | **28k**   |
| Blue dragonhide     | —     | —     | —     | 1.8k  | 5.2k  | **7k**    |
| Sentinel core       | —     | —     | —     | 1     | 2     | **3**     |

### Archon Sanctum

| Material            | T1    | T2   | T3    | T4    | T5    | **Total** |
| ------------------- | ----- | ---- | ----- | ----- | ----- | --------- |
| Coins               | 1B    | 2B   | 3B    | 4B    | 5B    | **15B**   |
| Brimstone spore     | 1.8k  | 1.8k | —     | —     | —     | **3.5k**  |
| Ignilace            | 175   | 52   | 3.5k  | 10.5k | 21k   | **35.2k** |
| Pure essence        | 87.5k | —    | —     | 87.5k | 175k  | **350k**  |
| Air rune            | 35k   | —    | —     | —     | —     | **35k**   |
| Mind rune           | 35k   | —    | —     | —     | —     | **35k**   |
| Crystalline ore     | —     | 700  | —     | —     | —     | **700**   |
| Nature rune         | —     | 21k  | —     | —     | —     | **21k**   |
| Law rune            | —     | 14k  | —     | —     | —     | **14k**   |
| Death rune          | —     | 35k  | 70k   | —     | —     | **105k**  |
| Ancient cap         | —     | —    | 17    | 87    | 262   | **366**   |
| Dense crystal shard | —     | —    | 1.8k  | 4.2k  | 8.8k  | **14.7k** |
| Blood rune          | —     | —    | 10.5k | 28k   | 52.5k | **91k**   |
| Soul rune           | —     | —    | 10.5k | 14k   | 26.2k | **50.8k** |
| Sentinel core       | —     | —    | —     | 1     | 2     | **3**     |
| Verdant heart       | —     | —    | —     | —     | 1     | **1**     |

### Settlement Infrastructure

| Material            | T1    | T2   | T3   | T4    | T5     | **Total**  |
| ------------------- | ----- | ---- | ---- | ----- | ------ | ---------- |
| Coins               | 1B    | 2B   | 3B   | 4B    | 5B     | **15B**    |
| Myconid plank       | 1.1k  | 2.5k | —    | —     | —      | **3.5k**   |
| Diluted brimstone   | 87    | 525  | 1.8k | 4.2k  | 8.8k   | **15.3k**  |
| Yew logs            | 10.5k | —    | —    | —     | —      | **10.5k**  |
| Flax                | 14k   | —    | —    | —     | —      | **14k**    |
| Swamp paste         | 7k    | —    | —    | —     | —      | **7k**     |
| Brimstone spore     | —     | 700  | —    | —     | —      | **700**    |
| Magic logs          | —     | 5.2k | —    | —     | —      | **5.2k**   |
| Grapes              | —     | 14k  | —    | —     | —      | **14k**    |
| Snape grass         | —     | 3.5k | —    | —     | —      | **3.5k**   |
| Crystalline plank   | —     | —    | 3.5k | 8.8k  | 17.5k  | **29.8k**  |
| Dense crystal shard | —     | —    | 1.8k | 4.2k  | 8.8k   | **14.7k**  |
| Mort myre fungus    | —     | —    | 7k   | —     | —      | **7k**     |
| Raw rocktail        | —     | —    | 5.2k | 12.2k | 24.5k  | **42k**    |
| Feather             | —     | —    | 35k  | 70k   | 157.5k | **262.5k** |
| Battlestaff         | —     | —    | —    | 10.5k | 26.2k  | **36.8k**  |
| Sentinel core       | —     | —    | —    | 1     | —      | **1**      |
| Dragonstone         | —     | —    | —    | —     | 7k     | **7k**     |
| Verdant heart       | —     | —    | —    | —     | 1      | **1**      |

### Expedition Outfitters

| Material             | T1   | T2   | T3   | T4    | T5    | **Total**  |
| -------------------- | ---- | ---- | ---- | ----- | ----- | ---------- |
| Coins                | 1B   | 2B   | 3B   | 4B    | 5B    | **15B**    |
| Verdant logs         | 1.8k | 3.5k | —    | —     | —     | **5.2k**   |
| Living bark          | 350  | 875  | 1.4k | 2.8k  | 5.2k  | **10.7k**  |
| Elder logs           | 21k  | 42k  | 42k  | 70k   | 105k  | **280k**   |
| Iron ore             | 7k   | —    | —    | —     | —     | **7k**     |
| Coal                 | 14k  | —    | —    | —     | —     | **14k**    |
| Ancient verdant logs | —    | 1.8k | 525  | 1.4k  | 2.8k  | **6.5k**   |
| Adamantite ore       | —    | 21k  | —    | —     | —     | **21k**    |
| Runite ore           | —    | 28k  | —    | —     | —     | **28k**    |
| Verdant plank        | —    | —    | 700  | 1.8k  | 3.5k  | **6.0k**   |
| Runite bar           | —    | —    | 21k  | 42k   | 52.5k | **115.5k** |
| Dragonstone          | —    | —    | 5.2k | 10.5k | 17.5k | **33.2k**  |
| Amethyst             | —    | —    | —    | 8.8k  | 17.5k | **26.2k**  |
| Sentinel core        | —    | —    | —    | 1     | 2     | **3**      |
| Verdant heart        | —    | —    | —    | —     | 1     | **1**      |

### Astral Observatory

| Material        | T1  | T2   | T3   | T4   | T5   | **Total** |
| --------------- | --- | ---- | ---- | ---- | ---- | --------- |
| Coins           | 2B  | 4B   | 6B   | 8B   | 10B  | **30B**   |
| Prismare        | 100 | 200  | 400  | 750  | 1.5k | **3.0k**  |
| Celestyte       | 500 | —    | 1.5k | 3k   | 7.5k | **12.5k** |
| Firaxyte        | 500 | —    | 1.5k | 3k   | 7.5k | **12.5k** |
| Air rune        | 1M  | —    | —    | —    | —    | **1M**    |
| Mind rune       | 1M  | —    | —    | —    | —    | **1M**    |
| Pure essence    | 1M  | —    | —    | 2.5M | 5M   | **8.5M**  |
| Empyrean shards | 50  | 100  | 150  | 300  | 500  | **1.1k**  |
| Starfire agate  | —   | 1k   | —    | 3k   | 7.5k | **11.5k** |
| Oneiryte        | —   | 1k   | —    | 3k   | 7.5k | **11.5k** |
| Verdantyte      | —   | 1k   | —    | —    | 7.5k | **8.5k**  |
| Nature rune     | —   | 600k | —    | —    | —    | **600k**  |
| Law rune        | —   | 450k | —    | —    | —    | **450k**  |
| Death rune      | —   | 1M   | 2M   | —    | —    | **3M**    |
| Blood rune      | —   | —    | 4M   | 1M   | 1.8M | **6.8M**  |
| Soul rune       | —   | —    | 4M   | 600k | 1M   | **5.6M**  |
| Sentinel core   | —   | —    | —    | 2    | 3    | **5**     |
| Verdant heart   | —   | —    | —    | —    | 2    | **2**     |
| Dragonstone     | —   | —    | —    | —    | 25k  | **25k**   |

### Grand Conduit

Applies 20% per tier of your Warcamp Fortifications, Settlement Infrastructure and Expedition Outfitters bonuses globally (up to 100% at T5). The Grand Conduit is permanent and requires no maintenance.

| Material             | T1   | T2   | T3   | T4   | T5   | **Total** |
| -------------------- | ---- | ---- | ---- | ---- | ---- | --------- |
| Coins                | 50B  | 100B | 150B | 200B | 250B | **750B**  |
| Celestial flame      | 1    | 1    | 1    | 1    | 1    | **5**     |
| Elderflame catalyst  | 1    | 1    | 1    | 1    | 1    | **5**     |
| Sacrilegious flask   | 1    | 1    | —    | —    | 2    | **4**     |
| Shattered pendant    | —    | 1    | —    | —    | 2    | **3**     |
| Forsaken tear        | —    | —    | 1    | —    | 2    | **3**     |
| Primordial spine     | —    | —    | —    | 1    | —    | **1**     |
| Primordial heartstring | —  | —    | —    | 1    | —    | **1**     |
| Sentinel core        | 2    | 4    | 7    | 10   | 12   | **35**    |
| Verdant heart        | 1    | 2    | 4    | 6    | 7    | **20**    |
| Dense crystal shard  | 30k  | 30k  | 50k  | 50k  | 50k  | **210k**  |
| Verdant logs         | 50k  | —    | —    | —    | —    | **50k**   |
| Ancient verdant logs | —    | 50k  | 75k  | 100k | 200k | **425k**  |
| Crystalline ore      | 25k  | —    | —    | —    | —    | **25k**   |
| Gem infused ore      | —    | 50k  | —    | —    | —    | **50k**   |
| Juvenile gemscale    | 5k   | —    | —    | —    | —    | **5k**    |
| Adolescent gemscale  | —    | 5k   | —    | —    | —    | **5k**    |
| Mature gemscale      | —    | —    | 5k   | —    | —    | **5k**    |
| Elder gemscale       | —    | —    | —    | 5k   | —    | **5k**    |
| Ancient gemscale     | —    | —    | —    | —    | 5k   | **5k**    |
| Brimstone spore      | 20k  | —    | —    | —    | —    | **20k**   |
| Living bark          | —    | 20k  | —    | 50k  | 75k  | **145k**  |
| Ancient cap          | —    | 20k  | —    | —    | 125k | **145k**  |
| Verdant plank        | —    | 25k  | —    | 30k  | 75k  | **130k**  |
| Diluted brimstone    | —    | 20k  | —    | —    | —    | **20k**   |
| Firaxyte             | —    | 5k   | 5k   | —    | —    | **10k**   |
| Colossal stem        | —    | —    | 35k  | —    | 125k | **160k**  |
| Crystalline plank    | —    | —    | 20k  | 30k  | 75k  | **125k**  |
| Ignilace             | —    | —    | 15k  | 30k  | 50k  | **95k**   |
| Elder rune           | —    | —    | 10k  | —    | 50k  | **60k**   |
| Oneiryte             | —    | —    | 5k   | —    | —    | **5k**    |
| Starfire agate       | —    | —    | 5k   | —    | —    | **5k**    |
| Celestyte            | —    | —    | 5k   | —    | —    | **5k**    |
| Prismare             | —    | —    | 250  | 500  | 1k   | **1750**  |
| Empyrean shards      | 250  | 250  | 250  | 250  | 500  | **1500**  |
| Myconid plank        | 20k  | —    | —    | —    | 75k  | **95k**   |
| Elder plank          | —    | —    | —    | 15k  | 25k  | **40k**   |

### Supply Depot

Reduces weekly maintenance demand across all facilities by 3% per tier (up to 15% at T5).

| Material            | T1 | T2   | T3   | T4   | T5   | **Total** |
| ------------------- | -- | ---- | ---- | ---- | ---- | --------- |
| Coins               | 2B | 4B   | 6B   | 8B   | 10B  | **30B**   |
| Runite bar          | 5k | 10k  | 15k  | 20k  | 30k  | **80k**   |
| Crystalline plank   | 2k | 5k   | 10k  | 15k  | 25k  | **57k**   |
| Verdant plank       | 1k | 2.5k | 5k   | 10k  | 15k  | **33.5k** |
| Dense crystal shard | —  | 1k   | 2.5k | 5k   | 10k  | **18.5k** |
| Sentinel core       | —  | —    | 1    | 2    | 3    | **6**     |
| Verdant heart       | —  | —    | —    | —    | 1    | **1**     |

### Fishing Docks

| Material             | T1  | T2   | T3  | T4   | T5   | **Total** |
| -------------------- | --- | ---- | --- | ---- | ---- | --------- |
| Coins                | 1B  | 2B   | 3B  | 4B   | 5B   | **15B**   |
| Rope                 | 2k  | 5k   | 10k | —    | —    | **17k**   |
| Feather              | 10k | 25k  | 50k | 100k | 200k | **385k**  |
| Raw trout            | 5k  | —    | —   | —    | —    | **5k**    |
| Willow logs          | 3k  | —    | —   | —    | —    | **3k**    |
| Raw lobster          | —   | 3k   | —   | —    | —    | **3k**    |
| Yew logs             | —   | 2k   | —   | —    | —    | **2k**    |
| Steel bar            | —   | 1.5k | —   | —    | —    | **1.5k**  |
| Raw shark            | —   | —    | 2k  | —    | —    | **2k**    |
| Magic logs           | —   | —    | 2k  | 4k   | —    | **6k**    |
| Runite bar           | —   | —    | 1k  | 2.5k | 5k   | **8.5k**  |
| Raw manta ray        | —   | —    | —   | 2k   | —    | **2k**    |
| Dragon harpoon       | —   | —    | —   | 1    | —    | **1**     |
| Raw rocktail         | —   | —    | —   | —    | 5k   | **5k**    |
| Ancient verdant logs | —   | —    | —   | —    | 500  | **500**   |
| Verdant plank        | —   | —    | —   | —    | 300  | **300**   |
| Sentinel core        | —   | —    | —   | —    | 1    | **1**     |

Passively gathers fish by tier (also requires the shown Fishing level): T1 — Raw shrimps (1), Raw sardine (5), Raw herring (10), Raw trout (20), Raw salmon (30), Raw tuna (35), Raw lobster (40); T2 adds Raw cave eel (38), Raw swordfish (50), Raw monkfish (62); T3 adds Raw karambwan (65), Raw shark (76); T4 adds Raw sea turtle (79), Raw manta ray (81), Raw anglerfish (82), Raw dark crab (85), Juvenile gemscale (90), Adolescent gemscale (100); T5 adds Mature gemscale (105), Elder gemscale (110), Ancient gemscale (115), Raw rocktail (120).

### Excavation Tunnels

| Material            | T1  | T2  | T3  | T4   | T5  | **Total** |
| ------------------- | --- | --- | --- | ---- | --- | --------- |
| Coins               | 1B  | 2B  | 3B  | 4B   | 5B  | **15B**   |
| Iron ore            | 10k | 20k | —   | —    | —   | **30k**   |
| Coal                | 15k | 30k | 50k | 100k | —   | **195k**  |
| Logs                | 5k  | —   | —   | —    | —   | **5k**    |
| Bronze pickaxe      | 10  | —   | —   | —    | —   | **10**    |
| Steel bar           | —   | 3k  | —   | —    | —   | **3k**    |
| Mithril ore         | —   | 5k  | —   | —    | —   | **5k**    |
| Oak logs            | —   | 10k | —   | —    | —   | **10k**   |
| Adamantite ore      | —   | —   | 10k | —    | —   | **10k**   |
| Runite ore          | —   | —   | 5k  | —    | —   | **5k**    |
| Runite bar          | —   | —   | 2k  | 5k   | 10k | **17k**   |
| Magic logs          | —   | —   | 2k  | —    | —   | **2k**    |
| Amethyst            | —   | —   | —   | 5k   | 15k | **20k**   |
| Dragon pickaxe      | —   | —   | —   | 1    | —   | **1**     |
| Dense crystal shard | —   | —   | —   | 1k   | 3k  | **4k**    |
| Crystalline ore     | —   | —   | —   | —    | 2k  | **2k**    |
| Sentinel core       | —   | —   | —   | —    | 1   | **1**     |

Passively gathers ore by tier (also requires the shown Mining level): T1 — Copper ore, Tin ore (1), Limestone (10), Iron ore (15), Soft clay (20), Coal (30), Gold ore (40); T2 adds Mithril ore (55), Adamantite ore (70); T3 adds Obsidian shards (80), Runite ore (85); T4 adds Crystalline ore (90), Amethyst (92); T5 adds Gem Infused ore (100), Dark animica (105), Dense crystal shard, Firaxyte, Verdantyte, Oneiryte, Starfire agate and Celestyte (110).

### Lumberyard

| Material             | T1  | T2  | T3   | T4  | T5  | **Total** |
| -------------------- | --- | --- | ---- | --- | --- | --------- |
| Coins                | 1B  | 2B  | 3B   | 4B  | 5B  | **15B**   |
| Logs                 | 20k | —   | —    | —   | —   | **20k**   |
| Bronze axe           | 20  | —   | —    | —   | —   | **20**    |
| Rope                 | 3k  | 8k  | 15k  | —   | —   | **26k**   |
| Coal                 | 5k  | —   | —    | —   | —   | **5k**    |
| Oak logs             | —   | 20k | —    | —   | —   | **20k**   |
| Steel bar            | —   | 2k  | —    | —   | —   | **2k**    |
| Yew logs             | —   | 3k  | 10k  | —   | —   | **13k**   |
| Magic logs           | —   | —   | 3k   | 10k | —   | **13k**   |
| Runite bar           | —   | —   | 1.5k | 3k  | —   | **4.5k**  |
| Elder logs           | —   | —   | —    | 2k  | 10k | **12k**   |
| Dragon axe           | —   | —   | —    | 1   | —   | **1**     |
| Verdant logs         | —   | —   | —    | 1k  | 3k  | **4k**    |
| Living bark          | —   | —   | —    | —   | 1k  | **1k**    |
| Ancient verdant logs | —   | —   | —    | —   | 500 | **500**   |
| Sentinel core        | —   | —   | —    | —   | 1   | **1**     |

Passively gathers logs by tier (also requires the shown Woodcutting level): T1 — Logs (1), Oak logs (15), Willow logs (30), Teak logs (35); T2 adds Maple logs (45), Mahogany logs (50), Yew logs (60); T3 adds Blisterwood logs (62), Magic logs (75); T4 adds Redwood logs (90), Verdant logs (95), Ancient cap (100), Elder logs (105); T5 adds Colossal stem (105), Living bark (110), Ancient verdant logs (115).

### Divination Spire

| Material            | T1   | T2   | T3    | T4    | T5    | **Total** |
| ------------------- | ---- | ---- | ----- | ----- | ----- | --------- |
| Coins               | 1B   | 2B   | 3B    | 4B    | 5B    | **15B**   |
| Pale energy         | 13k  | —    | —     | —     | —     | **13k**   |
| Pure essence        | 25k  | 50k  | 100k  | 200k  | 400k  | **775k**  |
| Mind rune           | 100k | —    | —     | —     | —     | **100k**  |
| Sparkling energy    | —    | 8.5k | —     | —     | —     | **8.5k**  |
| Nature rune         | —    | 100k | —     | —     | —     | **100k**  |
| Law rune            | —    | 100k | —     | —     | —     | **100k**  |
| Vibrant energy      | —    | —    | 6.5k  | —     | —     | **6.5k**  |
| Brilliant energy    | —    | —    | 4.5k  | —     | —     | **4.5k**  |
| Lustrous energy     | —    | —    | 5.5k  | —     | —     | **5.5k**  |
| Death rune          | —    | —    | 150k  | —     | —     | **150k**  |
| Blood rune          | —    | —    | 200k  | 300k  | —     | **500k**  |
| Luminous energy     | —    | —    | —     | 3.3k  | 3.5k  | **6.8k**  |
| Soul rune           | —    | —    | —     | 100k  | 250k  | **350k**  |
| Incandescent energy | —    | —    | —     | —     | 2.8k  | **2.8k**  |
| Ancient energy      | —    | —    | —     | —     | 250   | **250**   |
| Elder rune          | —    | —    | —     | —     | 10k   | **10k**   |
| Prismare            | —    | —    | —     | —     | 5     | **5**     |
| Sentinel core       | —    | —    | —     | —     | 1     | **1**     |

Passively gathers energy by tier (also requires the shown Divination level): T1 — Pale energy (1), Flickering energy (10), Bright energy (20), Glowing energy (30), Sparkling energy (40); T2 adds Gleaming energy (50), Vibrant energy (60); T3 adds Lustrous energy (70), Elder energy (75); T4 adds Brilliant energy (80), Radiant energy (85), Luminous energy (90); T5 adds Incandescent energy (95), Ancient energy (110), Prismare (115).

### Fertile Fields

| Material              | T1  | T2  | T3  | T4  | T5   | **Total** |
| --------------------- | --- | --- | --- | --- | ---- | --------- |
| Coins                 | 1B  | 2B  | 3B  | 4B  | 5B   | **15B**   |
| Potato seed           | 10k | —   | —   | —   | —    | **10k**   |
| Compost               | 5k  | —   | —   | —   | —    | **5k**    |
| Bucket of water       | 3k  | 10k | —   | —   | —    | **13k**   |
| Rake                  | 10  | —   | —   | —   | —    | **10**    |
| Snape grass seed      | —   | 5k  | —   | —   | —    | **5k**    |
| Supercompost          | —   | 5k  | 15k | —   | —    | **20k**   |
| Watermelon seed       | —   | 3k  | —   | —   | —    | **3k**    |
| Ranarr seed           | —   | 2k  | —   | —   | —    | **2k**    |
| Snapdragon seed       | —   | —   | 2k  | —   | —    | **2k**    |
| Mort myre fungus      | —   | —   | 5k  | —   | —    | **5k**    |
| Poison ivy seed       | —   | —   | 1k  | —   | —    | **1k**    |
| Torstol seed          | —   | —   | —   | 1k  | 3k   | **4k**    |
| Ultracompost          | —   | —   | —   | 10k | 25k  | **35k**   |
| Dragonfruit tree seed | —   | —   | —   | 50  | —    | **50**    |
| Living bark           | —   | —   | —   | 1k  | 3k   | **4k**    |
| Brimstone spore       | —   | —   | —   | —   | 1k   | **1k**    |
| Verdant logs          | —   | —   | —   | —   | 1.5k | **1.5k**  |
| Sentinel core         | —   | —   | —   | —   | 1    | **1**     |

Passively gathers crops and seeds by tier (also requires the shown Farming level): T1 — Potato (1), Onion (5), Cabbage (7), Flax (10), Tomato (12), Sweetcorn (20), Limpwurt root (26), Strawberry (31), Watermelon (47); T2 adds Ranarr weed (32), Mort myre fungus (45), White berries (59), Snape grass (61); T3 adds Snapdragon (62), Poison ivy berries and Ivy seed (70), Dwarf weed (79); T4 adds Dragon fruit (81), Torstol (85); T5 adds Blood orange and Blood orange seed (92), Brimstone spore (93), Ignilace and Ignilace seed (95), Avocado, Avocado seed, Spirit weed, Spirit weed seed, Athelas, Athelas seed and Mysterious seed (99), Mango and Mango seed (105), Grimy korulsi and Korulsi seed (110), Lychee, Lychee seed, Advax berry and Advax berry seed (111), Crystal shard and Grand crystal acorn (115), Mystery box (120).

## PvM

### Crystalline Sentinel

The most accessible Verdant Island boss, fought with melee and ranged.

**Requirements:** [[attack:70]] [[strength:70]] [[defence:70]] [[hitpoints:70]]
**Min. Gear:** Rune armour, Dragon scimitar, Dragon defender
**QP Required:** 500 | **Kill Time:** ~7 minutes
**Item cost per kill:** Super combat potion(4), 2x Prayer potion(4)

**Boosts:**
- Vitrolic curse (melee): +25% speed
- Brawler's hook necklace (melee): +10% speed

**Notable drops:** Sentinel core (1/1000), Starfire bow (u) (1/3000), Celestyte, Oneiryte, Starfire agate, Crystalline ore, Dense crystal shard, Crystalline plank, Gem infused ore, Elderflame arrowtips, clue scrolls (medium/hard).

### Fungal Behemoth

A dummy boss with a large hp pool. The combat XP multiplier scales inversely with your average combat level. The lower your level (75–90 range), the higher the multiplier.

**Requirements:** [[attack:35]] [[strength:35]] [[defence:35]] [[hitpoints:35]]
**Min. Gear:** Rune armour, Dragon scimitar, Dragon defender
**QP Required:** 750 | **Kill Time:** ~9 minutes
**Item cost per kill:** Super combat potion(4), 3x Prayer potion(4), 2x Saradomin brew(4)

**Boosts:**
- Vitrolic curse (melee): +25% speed
- Brawler's hook necklace (melee): +10% speed

**Notable drops:** Verdant heart (1/3000), Prolific twine (1/5000), Island Table and Gem Table drops, grimy herbs, seeds, Verdantyte, Starfire agate, Oneiryte, Elderflame arrowtips.

### Orym

A high-level dragon boss fought with melee (stab style).

**Requirements:** [[attack:115]] [[strength:115]] [[defence:115]] [[magic:115]] [[ranged:115]] [[hitpoints:120]] [[slayer:115]]
**Min. Gear:** Gorajan warrior set, Dragon hunter lance, Avernic defender
**QP Required:** 2,500 | **Kill Time:** ~40 minutes
**Other Requirements:** Combatant's cape equipped; maxed Igne Tame (best gear, all fed items)
**Item cost per kill:** Super combat potion(4), 3x Heat res. brew, Heat res. restore, Enhanced stamina potion

**Boosts:**
- Dragonbane glaive: +25% speed
- Dragonbane aegis: +15% speed
- Searcrown band: +7% speed

**Notable drops:** Primordial Bones (2–5, guaranteed), Primordial Scales (12–50, guaranteed), Forsaken tear, Sacrilegious flask, Primordial heartstring, Primordial spine, Clue scroll (grandmaster) (1/50), Orylin pet (1/5000), Island Table and Island Gem Table rolls.

### Orrodil

Similar to Orym with lower combat requirements and different unique drops.

**Requirements:** [[attack:100]] [[strength:100]] [[defence:100]] [[magic:100]] [[ranged:100]] [[hitpoints:100]] [[slayer:100]]
**Min. Gear:** Gorajan warrior set, Dragon hunter lance, Avernic defender
**QP Required:** 2,500 | **Kill Time:** ~40 minutes | **Difficulty:** 6/10
**Other Requirements:** Combatant's cape equipped; maxed Igne Tame (best gear, all fed items)
**Item cost per kill:** Super combat potion(4), 3x Enhanced saradomin brew, Enhanced super restore, Enhanced stamina potion

**Boosts:**
- Dragonbane glaive: +25% speed
- Dragonbane aegis: +15% speed
- Searcrown band: +7% speed

**Notable drops:** Primordial Bones (2–5, guaranteed), Primordial Scales (12–50, guaranteed), Shattered pendant, Celestial flame, Elder scroll piece (1/75), Elder sigil fragments 1–3 (1/95 each), Primordial heartstring, Primordial spine, Uncut zenyte, Orrodin pet (1/5000), Island Table and Island Gem Table rolls.

### Elder Mimic

An extremely high requirement solo boss. Requires a locked Elder Mimic casket per kill, obtained via grandmaster and elder caskets at varying rates. Always drops an Elder mimic casket on kill.

**Requirements:** [[attack:120]] [[strength:120]] [[defence:120]] [[magic:120]] [[ranged:120]] [[hitpoints:120]]
**Min. Gear:** Gorajan warrior set, Abyssal whip, Dragon defender
**QP Required:** 1,500 | **Kill Time:** ~400 minutes | **Difficulty:** 6/10
**Item cost per kill:** 1x of every clue scroll tier (Beginner through Elder), plus 1x Elder mimic casket (locked)

### Burning Dominion

A group mass encounter ([[/mass]]) where players fight Orym and Orrodil simultaneously. The hardest content in the expansion, with combined drop tables at improved rates.

> **Warning:** Using Saradomin brews instead of Heat res. brews results in instant death for the entire team.

**Requirements:** [[attack:115]] [[strength:115]] [[defence:115]] [[magic:115]] [[ranged:115]] [[hitpoints:120]] [[slayer:115]]
**Min. Gear:** Dragonbane Glaive, Dragonbane Aegis
**QP Required:** 2,500 | **Kill Time:** ~10 minutes
**Other Requirements:** Combatant's cape equipped; maxed Igne Tame; Brimstone elixir (3x per kill)

**Boosts:**
- Dragonbane glaive: +25% speed
- Dragonbane aegis: +15% speed
- Searcrown band: +7% speed
- Empyrean armour: +10% speed per piece equipped

**Notable drops:** All Orym and Orrodil uniques at improved rates. Forsaken tear, Sacrilegious flask, Shattered pendant, Celestial flame, Elder scroll pieces, Elder sigil fragments, Primordial materials, and both pets.

### The Archon

A solo boss that can spawn at the end of any eligible trip lasting at least 10 minutes (all Verdant Island monsters, Brimstone Distillery, Construction Contracts, Ancient Mycology, Archaic Mining, Gemstone Fishing). The chance scales with trip length: each minute of the trip rolls 1/(600 ÷ (minutes/30)^1.25), which works out to about 1/20.5 on a 30-minute trip, or about 1/10.5 if you have [[Archibald]] equipped (the denominator is halved). A button prompt appears to begin the encounter.

**Archibald** is a pet obtainable from Archon kills (1/4000 at tier 1, 1/3000 at tier 2 or 1/2000 at tier 3, before any unique-rate bonus). While equipped, Archibald doubles your Archon loot and doubles your chance of an Archon spawning. An [[Archon relic]] can instead be consumed with [[/use item\:Archon relic]] to summon an Archon immediately.

**Requires Archon Sanctum I to be completed before the Archon can be fought.**

Comes in three tiers based on combat XP milestones:

| Tier | Name              | Unlock Condition                    | Base Duration |
| ---- | ----------------- | ----------------------------------- | ------------- |
| 1    | Shrouded Archon   | 120 in any combat skill (104.3M XP) | ~5 minutes    |
| 2    | Ascendant Archon  | 1B XP in 2+ combat skills           | ~10 minutes   |
| 3    | Apotheotic Archon | 5B XP in 3+ combat skills           | ~20 minutes   |

Trip duration is reduced by gear score and Warcamp Fortifications bonuses. **Elderflame arrows** are required at a quantity per fight of: 50 / 100 / 200 by tier. Without a Tidal collector (i) or range cape, arrow consumption is **3x higher**.

Gear score is calculated across all three combat setups: Ranged (50% weight), Melee (25%), Mage (25%):

| Setup  | Key Items                                                                                                                    |
| ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Ranged | Elderflame bow, Elderflame arrows, Tidal collector (i), Farsight snapshot necklace, Ring of piercing (i), Gorajan archer set |
| Melee  | Axe of the high sungod, Empyrean armour set, Brawler's hook necklace, Searcrown band, TzKal cape, Vitrolic curse             |
| Mage   | Void staff, Abyssal tome, Arcane blast necklace, Spellbound ring (i), Vasa cloak, Gorajan occult set                        |

#### Loot

| Reward                              | Rate                                          |
| ----------------------------------- | --------------------------------------------- |
| Prismare ring (u)                   | 1/600 (T1), 1/400 (T2), 1/200 (T3)           |
| Archon's ichor                      | 1/1,500 (T1), 1/1,250 (T2), 1/750 (T3)       |
| Empyrean shards                     | 2–5 (T1), 4–10 (T2), 6–15 (T3) + bonus rolls |
| Elder scroll piece                  | 1/100 (T1), 1/75 (T2), 1/50 (T3)             |
| Elder sigil fragment (random 1–3)   | 1/50 (T1), 1/35 (T2), 1/20 (T3)              |
| Coins                               | 50k–200k (T1), 500k–2M (T2), 5M–20M (T3)     |
| Elder logs, Elder rune, Elder plank | Various amounts by tier                       |

Archon Sanctum upgrades provide up to **+50% regular loot** at T5 (T2 +10%, T3 +20%, T4 +35%), and also improve unique rates: the Prismare ring (u), Archon's ichor and Archibald denominators are divided by 1 + the unique bonus (T2 +10%, T3 +30%, T4 +60%, T5 +100%, before assignment modifiers).

## Minigames

### Brimstone Distillery

A Herblore minigame where players distill potions using coal, vials, and ingredients. Start a distillation with [[/bsominigames brimstone_distillery start recipe\:Super restore]]. Each distillation produces 0–4 potions depending on a quality roll. Diluted brimstone is produced as a secondary resource required for further crafting.

Super Restore, Saradomin Brew and Super Combat Potion use matching unfinished potions from your bank first, then use clean herbs for the rest. Each unfinished potion supplies its own vial of water.

**Requirement:** [[herblore:110]] (recipes up to 120)

**Boosts:**
- Celestial pendant: 10% faster distillation
- Enhanced stamina potion: 10% faster distillation (consumed per trip)
- Dragon's fury: 10% faster distillation (consumed per trip)
- Herblore master cape: 10% less coal & catalyst usage
- Full Graceful: improves bad quality rolls (minimum floor of 20)
- Settlement Infrastructure upgrade: % better rewards

**Pet:** Sedryn — one roll per trip at 1/(100,000 ÷ distillations), i.e. about 1/100,000 per distillation

#### Recipes

| Recipe                  | Level | Key Ingredients                                                                                                           |
| ----------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------- |
| Super Restore           | 110   | Snapdragon, Red spiders' eggs                                                                                             |
| Saradomin Brew          | 110   | Toadflax, Crushed nest                                                                                                    |
| Stamina Potion          | 110   | Super energy(4), 4x Amylase crystal                                                                                      |
| Divination Potion       | 111   | Spirit weed, Advax berry                                                                                                  |
| Heat res. restore       | 112   | Super restore(4), Super antifire(4), Heat res. vial                                                                      |
| Heat res. brew          | 112   | Saradomin brew(4), Super antifire(4), Heat res. vial                                                                     |
| Enhanced Divine Water   | 113   | Divine water, 10x Crystal dust, Korulsi                                                                                   |
| Enhanced super restore  | 115   | Super restore(4), 10x Crystal dust, Korulsi                                                                               |
| Enhanced saradomin brew | 115   | Saradomin brew(4), 10x Crystal dust, Korulsi                                                                              |
| Enhanced stamina potion | 115   | Stamina potion(4), 10x Crystal dust, Korulsi                                                                              |
| Super combat potion(4)  | 115   | Super attack(4), Super defence(4), Super strength(4), Torstol (or Torstol potion (unf))                                 |
| Super antifire potion(4) | 115  | Antifire potion(4), Crushed superior dragon bones                                                                          |
| Dragon's Fury           | 118   | 3x Ignecarus scales, Abyssal dragon bones                                                                                 |
| Brimstone Elixir        | 120   | Heat res. restore, Heat res. brew, Extended anti-venom+(4), Diluted brimstone, 5x Primordial scales, Korulsi, Ignilace   |

Brimstone Elixir is required to participate in the Burning Dominion (3x per kill).

### Construction Contracts

A Construction minigame where players fulfill client building contracts. Start a contract with [[/bsominigames construction_contracts start recipe\:contract]]. Contracts scoring 30+ quality are successful and contribute to rewards.

**Requirement:** [[construction:110]] (contracts up to 120)
**Tools required:** Saw (or Drygore saw / Crystal saw) and Hammer (or Dwarven greathammer)

**Boosts:**
- Drygore saw: 40% faster
- Celestial pendant: 25% faster
- Construction master cape: 15% faster
- Full Carpenter's outfit: 10% faster
- Enhanced stamina potion: 10% faster (consumed)
- Dwarven greathammer: 10% faster
- Settlement Infrastructure upgrade: % better rewards

**Pet:** Bamyr — one roll per trip at 1/(100,000 ÷ contracts), i.e. about 1/100,000 per contract

#### Contracts

| Contract                        | Level | Key Ingredients                                                                                                          |
| ------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------ |
| Mahogany Furniture Contract     | 110   | 3x Mahogany plank, 1x Crystalline ore                                                                                    |
| Verdant Lodge Contract          | 112   | 2x Verdant plank, 2x Crystalline ore                                                                                     |
| Elder Shrine Contract           | 114   | 3x Elder plank, 1x Gem infused ore                                                                                       |
| Crystalline Structure Contract  | 115   | 2x Crystalline plank, 1x Elder plank, 2x Gem infused ore                                                                 |
| Myconid Habitat Contract        | 116   | 2x Myconid plank, 1x Elder plank, 3x Crystalline ore                                                                     |
| Ancient Verdant Estate Contract | 118   | 2x Ancient verdant plank, 2x Elder plank, 3x Gem infused ore                                                             |
| Reinforced Complex Contract     | 119   | 3x Myconid plank, 2x Crystalline plank, 2x Elder plank, 4x Gem infused ore                                               |
| Legendary Monument Contract     | 120   | 3x Ancient verdant plank, 3x Crystalline plank, 3x Elder plank, 2x Myconid plank, 5x Gem infused ore                    |

Rewards include gemstone bundles/satchels/cores, Brimstone elixirs, seeds (Ignilace, Athelas, Korulsi), bow strings, and rare Elder scroll pieces and Elder sigil fragments from higher-tier contracts.

## Skilling

### Ancient Mycology

A Woodcutting activity where players harvest ancient myconid growths. The best available growth is automatically chosen based on Woodcutting level.

**Requirement:** [[woodcutting:95]]

**Boosts:**
- Expedition Outfitters upgrade: % faster (scales with tier)
- Drygore saw: 10% faster

| Growth               | Level | XP  | Time (s) |
| -------------------- | ----- | --- | -------- |
| Verdant logs         | 95    | 250 | 2.2      |
| Ancient cap          | 100   | 350 | 2.5      |
| Colossal stem        | 105   | 480 | 2.8      |
| Living bark          | 110   | 650 | 3.2      |
| Ancient verdant logs | 115   | 900 | 3.8      |

### Gemstone Fishing

A Fishing activity where players catch gemscales. The best available tier is weighted most heavily based on level, but all unlocked tiers remain on the table. Gemscales can be broken down for gemstones and Island Gem Table rewards. Full Angler outfit provides standard Fishing XP bonus. Heron pet obtainable here.

| Fish                | Level | XP  | Time (s) |
| ------------------- | ----- | --- | -------- |
| Juvenile gemscale   | 90    | 250 | 2.2      |
| Adolescent gemscale | 95    | 350 | 2.5      |
| Mature gemscale     | 100   | 480 | 2.8      |
| Ancient gemscale    | 105   | 650 | 3.2      |
| Elder gemscale      | 110   | 900 | 3.8      |

### Archaic Mining

A Mining activity with two variants via [[/mine]].

**Dragonbone Mining**: mines dragon-type bones, providing Mining XP and **50% of that XP as bonus Prayer XP** per ore. Primordial heartstrings and Primordial spines each have a **1/35,000 chance per action** (rolled independently). Mining master cape doubles all loot.

| Ore                   | Level | Mining XP | Prayer XP | Time (s) |
| --------------------- | ----- | --------- | --------- | -------- |
| Dragon bones          | 90    | 180       | 90        | 2.2      |
| Superior dragon bones | 95    | 260       | 130       | 2.5      |
| Abyssal dragon bones  | 100   | 360       | 180       | 2.8      |
| Frost dragon bones    | 105   | 480       | 240       | 3.1      |
| Royal dragon bones    | 108   | 600       | 300       | 3.4      |
| Primordial bones      | 110   | 750       | 375       | 3.8      |

**Crystalline Mining**: mines crystal and gem-fused ores with Island Gem Table rolls on each action. Mining master cape doubles all loot. Prospector outfit gives up to +2.5% Mining XP.

| Ore                 | Level | Mining XP | Time (s) |
| ------------------- | ----- | --------- | -------- |
| Crystalline ore     | 90    | 220       | 2.2      |
| Gem Infused ore     | 100   | 340       | 2.8      |
| Dense Crystal shard | 110   | 520       | 3.8      |

Rock golem pet obtainable from either variant.

### Offering Primordial Bones

Primordial Bones are the highest-tier bones on the Verdant Island and can be offered for Prayer XP. Obtained from Orym, Orrodil, the Burning Dominion, and Dragonbone Mining.

### Opening Containers

| Container                   | How to Open                            | Notes                        |
| --------------------------- | -------------------------------------- | ---------------------------- |
| Gemstone bundle             | [[/open]]                              | Common gemstone container    |
| Gemstone satchel            | [[/open]]                              | Mid-tier gemstone container  |
| Gemstone core               | [[/open]]                              | Rarest gemstone container    |
| Elder mimic casket          | [[/open]]                              | Contains Elder Mimic rewards |
| Elder mimic casket (locked) | [[/open gmc]] or [[/open elder_cache]] |                              |

The Island Gem Table can yield Celestyte, Starfire agate, Verdantyte, Oneiryte, and Firaxyte (2–6 each), with tertiary chances at Gemstone bundles (1/25), Gemstone satchels (1/75), Gemstone cores (1/150), and Prismare (1/500).

## Items & Equipment

Cosmetic archaic variants exist for the Searcrown band, Dragonbane aegis, and each piece of Empyrean armour (greathelm, greatplate, greatgreaves, greatsabaton and greatgauntlets).

### Empyrean Armour

A strict upgrade to Gorajan warrior armour consisting of five pieces: Greathelm, Greatplate, Greatgreaves, Greatgauntlets, and Greatsabaton. All three Gorajan warrior variants (standard, primal, oceanic) can be used as the base, and the output is identical regardless of variant. Empyrean shards are obtained primarily from the Archon.

**Requirements:** [[smithing:120]] [[crafting:120]]

- 1x Gorajan warrior set (any variant)
- 20x Dwarven bar
- 10x Gorajan shards
- 5x Elderflame catalyst
- 2x Sun-metal bar
- 750x Empyrean shards
- 5,000x Dark animica

### Dragonbane Glaive

A high-tier melee weapon providing +25% speed when fighting Orym, Orrodil, or the Burning Dominion.

**Requirements:** [[smithing:120]] [[crafting:120]]

- 7,500x Dark animica
- 3x Dwarven bar
- 1x Primordial spine
- 1x Primordial heartstring
- 1x Dragon hunter lance
- 2,500x Primordial scales

### Dragonbane Aegis

A high-tier shield providing +15% speed when fighting Orym, Orrodil, or the Burning Dominion.

**Requirements:** [[smithing:120]] [[crafting:120]]

- 7,500x Dark animica
- 3x Dwarven bar
- 1x Dragonfire shield
- 1x Dragonfire ward
- 1x Wyvern shield
- 1x Primordial heartstring
- 2,500x Primordial scales

### Celestial Pendant

Provides 10% faster distillation at the Brimstone Distillery and 25% faster construction at Construction Contracts when equipped or in bank. It also gives 10% faster trips in Fist of Guthix, Monkey Rumble, Stealing Creation, Tinkering Workshop, Barbarian Assault, Shades of Morton and Ourania Delivery Service, 10% more Chompies when hunting Chompies, and 10% less heating at the Baxtorian Bathhouses.

**Requirements:** [[smithing:120]] [[crafting:120]]

- 7,500x Dark animica
- 1x Dwarven bar
- 1x Primordial spine
- 1x Primordial heartstring
- 1x Shattered pendant

### Prismare Ring

An upgrade to the First Age Ring providing an increased passive XP bonus. Created by combining a Prismare ring (u) (a unique drop from the Archon) with the First Age Ring. Can be reverted (returns Prismare ring (u)) or dismantled (returns 250x Prismare + 250x Empyrean shards).

- 1x Prismare ring (u)
- 1x First age ring
- 1x Elderflame catalyst
- 50x Empyrean shards

### Vitrolic Curse

Provides +25% speed to the Crystalline Sentinel and Fungal Behemoth when equipped in the melee gear setup. While equipped, it consumes 1 Brimstone elixir per 6 minutes of trip time (75% fewer with a Prayer master cape). Sacrilegious flask drops from Orym and the Burning Dominion.

**Requirements:** [[prayer:120]]

- 1x Dwarven blessing
- 1x Infernal core
- 1x Sacrilegious flask

### Searcrown Band

A ring providing +7% speed when fighting Orym, Orrodil, or the Burning Dominion. Forsaken tear drops from Orym and the Burning Dominion.

- 1x Ignis ring (i)
- 1x Forsaken tear
- 1x Dwarven bar

### Starfire Bow

Required to craft the Elderflame Bow, and a key ranged item for Archon encounters when paired with Elderflame arrows.

**Requirements:** [[fletching:95]]

- 1x Starfire bow (u): 1/3000 from Crystalline Sentinel
- 1x Prolific twine: 1/5000 from Fungal Behemoth

### Elderflame Bow

An upgrade to the Starfire Bow. Required ammo bow for Archon encounters.

**Requirements:** [[fletching:110]]

- 1x Starfire bow
- 1x Elderflame catalyst

### Elder Sigil

Assembled from three fragments obtained from Orrodil, the Burning Dominion, and high-tier Construction Contracts.

- 1x Elder sigil fragment (1)
- 1x Elder sigil fragment (2)
- 1x Elder sigil fragment (3)

### Buried Firmament

The Buried firmament is automatically awarded once you meet all of the following requirements:

- All ten Verdant Island upgrade categories (excluding Grand Conduit and Supply Depot) at tier 5
- The following collection log items: Elder sigil, Elderflame bow, Empyrean greathelm, Vitrolic curse, Dragonbane aegis, Dragonbane glaive, Celestial pendant, Prismare ring, Searcrown band
- 100 kills each of Orym, Orrodil, Crystalline Sentinel, Fungal Behemoth and Burning Dominion, and 10 Elder Mimic kills
- Opened 50 Gemstone bundles, 50 Gemstone satchels, 50 Gemstone cores and 1 Elder sigil
- Scores of 100 in both Construction Contracts and Brimstone Distillery

While equipped, the Buried firmament grants +1% XP from everything and makes clue scrolls 2/3rds faster. It can be upgraded with [[/create item\:Unearthed firmament]] using a Buried firmament and a First age cape.
