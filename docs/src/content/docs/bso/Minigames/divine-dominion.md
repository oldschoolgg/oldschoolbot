---
title: "Divine Dominion"
---

Divine Dominion favor is managed with:

- `[/bsominigames divine_dominion check]`
- `[/bsominigames divine_dominion sacrifice_god_item item:<item> quantity:<qty>]`

## Mechanics

- Sacrificing a valid god item gives **10 seconds** of favor per item to that item's god. Favor is stored as a percentage: each item is worth about **0.027% favor** (10 seconds out of the 367.5 seconds that make up 1%), so reaching 80% takes about 2,940 sacrificed items and 100% takes about 3,675.
- Sacrificed items are consumed.
- Favor does not decay, and the stored value is not capped — `check` just displays it capped at 100%.
- Favor also builds up from other activities: killing a god's friendly monsters grants favor with the other gods (except Guthix) based on trip duration, and Fist of Guthix, Guthixian Cache and Tears of Guthix grant Guthix favor based on trip duration.

## Rewards and thresholds

- **80% favor**: grants that god's **Warpriest set** (if you don't already have it in CL). This applies to Zamorak, Saradomin, Bandos and Armadyl — **Guthix has no Warpriest set reward**.
- **100% favor**: for **Zamorak/Guthix/Saradomin only**, grants the god egg (if you don't already have it in CL). Bandos and Armadyl have no 100% reward.
- Sacrificing to Zamorak/Guthix/Saradomin also has a **1/10,000 per item** roll for that god egg. This roll can give duplicates.
- Threshold rewards are granted when you run `check` (sacrificing runs a check automatically).

## Valid gods and item pools

You can only sacrifice items from these god pools:

- Armadyl
- Bandos
- Guthix
- Saradomin
- Zamorak

These pools include the expected pages, blessed d'hide, god armor pieces, weapons, blessings, and related god items from each set.
