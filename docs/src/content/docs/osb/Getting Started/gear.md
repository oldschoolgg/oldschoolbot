---
title: "Gear"
---

Your minion has 8 gear setups: Melee, Mage, Range, Skilling, Misc, Wildy, Fashion, and Other. You can equip items in each setup depending on the activity you're doing. For example, after questing, to equip [[Barrows gloves]] into your Range setup, use [[/gear equip gear_setup\:Range item\:Barrows gloves]]. If you already had [[Mithril gloves]] equipped, it will be automatically unequipped.

You can also save entire setups with [[/gearpresets]] for quick re-equipping. Some gear setups are locked to Tier 3 Patron or higher.

## Commands

There are four main commands: [[/gear equip]], [[/gear unequip]], [[/gear stats]], and [[/gear pet]].
You can also type [[/gear]] to view them all.

### Gear Equip

The [[/gear equip]] command lets you equip and change gear. First, choose a gear setup. Options:

| **Command** | **What It Does**                  | **Example**                                                       |
| ----------- | --------------------------------- | ----------------------------------------------------------------- |
| Item        | Equip one specific item           | [[/gear equip gear_setup\:Melee item\:Barrows gloves]]            |
| Preset      | Equip a saved/default gear preset | [[/gear equip gear_setup\:Skilling preset\:graceful]]             |
| Quantity    | Equip a set quantity (for ammo)   | [[/gear equip gear_setup\:Range item\:Rune arrow quantity\:1000]] |
| Auto        | Auto-equip BiS gear for a style   | [[/gear equip gear_setup\:Melee auto\:melee_strength]]            |

### Gear Unequip

Unequip items from a setup. You can unequip all items or just a specific item.

### Gear Stats

Simulate gear to see stats. You don't need to own the items, just use the full item names.

### Gear Pet

Equip or unequip a pet, even during trips:

- [[/gear pet equip\:petName]]
- [[/gear pet unequip\:true]]

Many pets have alternate appearances (metamorphs). Change your equipped pet's appearance with [[/gear pet change morph\:appearance]] — pick a specific form, or roll a random one with [[/gear pet change morph\:random]]. Some forms are unlocked once by consuming an item (for example [[Metamorphic dust]] for Chambers of Xeric pets, [[Sanguine dust]] for Theatre of Blood pets, or [[Guardian's eye]] for the Rift guardian); once unlocked, that form stays available. Other forms cost items each time you change to them. Rare metamorph rolls can be compared on the leaderboard with [[/lb metamorphs metamorph\:formName]].

## Gear Presets

[[/gearpresets]] lets you save a gear setup for quick use.

- Tier 0 (default): 3 presets
- Tier 1: 7 presets
- Tier 2: 9 presets
- Tier 3+: 11 presets

| **Command** | **What It Does**                                          | **Example**                                                 |
| ----------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| Create      | Create a new preset (copy from setup or specify manually) | [[/gearpresets create name\:Example copy_setup\:Melee]]     |
| Edit        | Edit an existing preset                                   | [[/gearpresets edit preset\:Example hands\:Barrows gloves]] |
| Delete      | Delete a preset                                           | [[/gearpresets delete preset\:Example]]                     |
| Equip       | Equip a preset                                            | [[/gearpresets equip gear_setup\:Melee preset\:Example]]    |
| View        | View contents of a preset                                 | [[/gearpresets view preset\:Example]]                       |

### Global Gear Presets

These are built-in and don't count toward your preset limit:

- Graceful (Will equip any variant)
- Clue_hunter
- Construction (Carpenter's Outfit)
- Thieving (Rogue Equipment)
- Fishing (Angler's or Spirit Angler's Outfit)
- Firemaking (Pyromancer Outfit)
- Mining (Prospector or Golden Prospector Kit)
- Woodcutting (Lumberjack or Forestry Outfit)
- Farming (Farmer's Outfit)
- Runecraft (Raiments of the Eye)
- Smithing (Smiths' Uniform)

## Wildy Setup

The Wilderness setup is used for Wilderness bosses, Revenants, Hunter, and Slayer.

**Warning:** Items in this setup can be permanently lost if killed during Wilderness activities. Hunter only risks shirt and pants slots.

See related pages for more info on death chance and mechanics.
