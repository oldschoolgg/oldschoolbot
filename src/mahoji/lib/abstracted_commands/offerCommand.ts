import { Events, formatOrdinal } from '@oldschoolgg/toolkit';
import { Bank, type Item, ItemGroups, Items } from 'oldschooljs';

import type { Offerables } from '@/lib/data/offerData.js';
import { birdsNestID, treeSeedsNest } from '@/lib/simulation/birdsNest.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';

export const birdEggs = Items.resolveFullItems(['Red bird egg', 'Green bird egg', 'Blue bird egg']);

export function notifyUniques(
	user: MUser,
	activity: string,
	uniques: number[],
	loot: Bank,
	qty: number,
	randQty?: number
) {
	const itemsToAnnounce = loot.filter(item => uniques.includes(item.id));
	if (itemsToAnnounce.length > 0) {
		globalClient.emit(
			Events.ServerNotification,
			`**${user.badgedUsername}'s** minion, ${
				user.minionName
			}, while offering ${qty}x ${activity}, found **${itemsToAnnounce}**${
				randQty ? ` on their ${formatOrdinal(randQty)} offering!` : '!'
			}`
		);
	}
}

export async function offerItem(
	rng: RNGProvider,
	user: MUser,
	whichOfferable: (typeof Offerables)[number],
	quantity?: number
) {
	const offerableOwned = user.bank.amount(whichOfferable.itemID);
	if (offerableOwned === 0) {
		return `You don't have any ${whichOfferable.name} to offer to the ${whichOfferable.offerWhere}.`;
	}
	if (!quantity) quantity = offerableOwned;
	if (quantity > offerableOwned) {
		return `You don't have ${quantity} ${whichOfferable.name} to offer the ${whichOfferable.offerWhere}. You have ${offerableOwned}.`;
	}
	const loot = new Bank().add(whichOfferable.table.roll(quantity));

	const { previousCL, itemsAdded } = await user.transactItems({
		collectionLog: true,
		itemsToAdd: loot,
		itemsToRemove: new Bank().add(whichOfferable.itemID, quantity)
	});
	if (whichOfferable.economyCounter) {
		await user.statsUpdate({
			[whichOfferable.economyCounter]: {
				increment: quantity
			}
		});
		// Notify uniques
		if (whichOfferable.uniques) {
			const currentCounter = await user.fetchUserStat(whichOfferable.economyCounter);

			notifyUniques(
				user,
				whichOfferable.name,
				whichOfferable.uniques,
				itemsAdded,
				quantity,
				currentCounter + rng.randInt(1, quantity)
			);
		}
	}

	const file = await makeBankImage({
		bank: itemsAdded,
		title: `Loot from offering ${quantity} ${whichOfferable.name}`,
		flags: { showNewCL: 1 },
		user,
		previousCL
	});
	return {
		files: [file]
	};
}

export async function offerBirdEgg(rng: RNGProvider, user: MUser, egg: Item, quantity?: number) {
	const quantityOwned = user.bank.amount(egg.id);
	if (quantityOwned === 0) {
		return "You don't own any of these eggs.";
	}
	if (!quantity) quantity = quantityOwned;
	const cost = new Bank().add(egg.id, quantity);
	if (!user.owns(cost)) return "You don't own enough of these eggs.";

	const loot = new Bank();
	for (let i = 0; i < quantity; i++) {
		if (rng.roll(300)) {
			loot.add(rng.pick(ItemGroups.evilChickenOutfit));
		} else {
			loot.add(birdsNestID);
			loot.add(treeSeedsNest.roll());
		}
	}

	const xpStr = await user.addXP({
		skillName: 'prayer',
		amount: quantity * 100
	});

	const { previousCL, itemsAdded } = await user.transactItems({
		collectionLog: true,
		itemsToAdd: loot,
		itemsToRemove: cost
	});
	await user.statsBankUpdate('bird_eggs_offered_bank', cost);

	notifyUniques(user, egg.name, ItemGroups.evilChickenOutfit, loot, quantity);

	const file = await makeBankImage({
		bank: itemsAdded,
		title: `${quantity}x ${egg.name}`,
		user,
		previousCL,
		showNewCL: true
	});

	return {
		content: `You offered ${quantity}x ${egg.name} to the Shrine and received the attached loot.${
			xpStr.length > 0 ? ` ${xpStr}` : ''
		}`,
		files: [file]
	};
}
