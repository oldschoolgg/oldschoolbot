---
title: "Grand Exchange"
---

The bot has its own GE system, which functions almost identically to how it does in the real game. Only tradable items can be bought and sold. Ironmen cannot use this function. Other things to be aware of:

- The maximum price per item is 1,000b. The maximum total price per listing is the same.
- The maximum quantity per item listing is 5m.
- When buying or selling, the price flag is per item, not total price.
- 1% of all sales are deducted automatically, which acts as a gold sink.
- There are buy limits (which reset every 4 hours).
- Market prices are not available on all items. The average price is based on a weekly average.
- You currently cannot see other players' active offers.
- You will be DM'ed by the bot when your item has been bought or sold.
- These DMs can be toggled off through [[/config user toggle]].

## Commands

### Buying Items

- [[/ge buy]]

- [[/ge buy item\:Rune scimitar quantity\:250 price\:30k]]

### Selling Items

- [[/ge sell]]

- [[/ge sell item\:Blue partyhat quantity\:10 price\:1k]]

### Price Checking

- [[/ge price]]

### Other Commands

- [[/ge cancel]]

- [[/ge my_listings]]

- [[/ge stats]]

- [[/ge view]]

## Direct Trades

You can also trade items directly with another player instead of using the Grand Exchange. Use [[/trade user\:@them send\:items you give receive\:items you get]] — `price` is a shortcut for GP you receive from the other player. The bot shows a synopsis of the trade and both players must confirm before anything is exchanged. Ironmen cannot use direct trades.

## Number of GE Slots

Currently, all users have 3 base slots for buying or selling items. More slots can be unlocked (up to a maximum of 14) by completing the following tasks:

- 1 for each of 100/250/1,000/2,000 total levels
- 1 for each of 30%/60%/90%/95% total CL completion
- 1 for each of 10k/20k/30k [BSO leagues points](/bso/leagues/)

In addition to this, players with T3 Patron automatically have 10 extra GE slots (for a total of 24).
