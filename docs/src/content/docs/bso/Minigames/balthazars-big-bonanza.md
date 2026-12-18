---
title: "Balthazar's Big Bonanza"
---

You can start this minigame with the command [[/bsominigames balthazars_big_bonanza start]]

This minigame can be done once a week. A trip takes around 15 minutes.

## Rewards

| Reward            | Source |
| ----------------- | ------ |
| Spectator Clothes | If you own an Igne tame, each trip gives you 3 random Spectator Clothes items you don't already own (fewer if less than 3 remain). There are 22 unique items in total. The Igne tame does not need to be idle/free. |
| Giant's hand      | 1/5 chance per trip, but only rolled if you don't already own one — it cannot duplicate. |
| Ringmaster set    | 500 Circus tickets |
| Clown set         | 200 Circus tickets |
| Acrobat set       | 50 Circus tickets |
| Circus Tickets    | A random amount between half your average Agility/Ranged/Thieving level and your full average level: `randInt(floor(clamp(average / 2, 1, 120)), floor(average))`. That is 60–120 tickets at 120 all, 49–99 at 99 all, and 1 ticket at level 1 all. |
| XP                | Agility, Ranged and Thieving XP, each scaled by your level in that skill (level / 120 × trip duration in ms / 80). |
