---
title: "Double Loot"
---

Double Loot is a global timed buff. There are two separate doubling
mechanics, and they are often confused:

1. **The Double Loot timer** — while it is active, certain activities
   guarantee doubled loot (see below).
2. **The generic trip doubler** — a random 1/15 roll on eligible trips
   that has nothing to do with the timer.

## How the timer is activated

- Using a [[Double Loot token]] adds a **random 6–36 minutes** to the timer.
- Patrons can add time once per month: 20 minutes (Tier 4), 40 minutes
  (Tier 5), or 90 minutes (Tier 6).
- Staff/tester tooling can add time.

Time stacks onto the end of the current timer. The timer is not consumed
per trip — it simply runs in real time, and a trip counts as covered if
the timer was active when the trip started.

## Where the timer applies

While the timer is active, loot is **guaranteed to be doubled** (no roll)
in these activities:

- Monster killing trips
- Ignecarus, Kalphite King, King Goldemar, Moktang, Nex, Vasa Magus
  and Yama

In Dungeoneering and Agility, only the Gorajan shard/dye drop quantity is
doubled, not the whole trip loot. Activities not listed here do not check
the timer at all.

## The generic trip doubler (separate from the timer)

Independently of the timer, every trip finish rolls **1/15** (1/12 if you
have Mr. E equipped) to double the trip's loot, as long as:

- The trip has loot.
- The trip duration is at least **20 minutes**.
- The activity type is not in the exclusion list, and the trip is not
  flagged as unable to be doubled (some crafted/smithed items are).

Exclusion list for the generic doubler:

- GroupMonsterKilling
- KingGoldemar
- Ignecarus
- Inferno
- Alching
- Agility

(King Goldemar, Ignecarus and Agility are excluded here because they
handle the Double Loot timer internally, as described above.)

When the generic doubler procs, you receive an extra copy of the trip loot
plus a mystery box table roll. This can happen whether or not the Double
Loot timer is active.

## Example

If your trip loot is `100x Rune ore` and the generic doubler procs, you
receive another `100x Rune ore` plus extra mystery-box loot.
