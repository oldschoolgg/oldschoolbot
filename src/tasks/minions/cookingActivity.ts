import { Bank, EItem } from 'oldschooljs';

import { calcBurntCookables } from '@/lib/skilling/functions/calcBurntCookables.js';
import Cooking, { CookingMethodEnum } from '@/lib/skilling/skills/cooking/cooking.js';
import type { CookingActivityTaskOptions } from '@/lib/types/minions.js';

export const cookingTask: MinionTask = {
	type: 'Cooking',
	async run(data: CookingActivityTaskOptions, { user, handleTripFinish, rng }) {
		const { cookableID, quantity, channelId, duration, method } = data;

		const cookable = Cooking.Cookables.find(item => item.id === cookableID)!;

		if (method === CookingMethodEnum.KarambwanShop) {
			const rawKarambwans = new Bank().add(EItem.RAW_KARAMBWAN, quantity);
			const cookedKarambwans = new Bank().add(EItem.COOKED_KARAMBWAN, quantity);
			const xpReceived = quantity * cookable.xp;

			const xpRes = await user.addXP({
				skillName: 'cooking',
				amount: xpReceived,
				duration
			});

			await Promise.all([
				ClientSettings.updateBankSetting('buy_loot_bank', rawKarambwans),
				ClientSettings.updateBankSetting('dropped_items', cookedKarambwans),
				user.addItemsToCollectionLog({ itemsToAdd: rawKarambwans.clone().add(cookedKarambwans) })
			]);

			const str = `${user}, ${user.minionName} finished buying, cooking and dropping ${quantity.toLocaleString()}x karambwans. ${xpRes}\nYou received: nothing, as the cooked karambwans were dropped.`;
			const loot = new Bank();

			handleTripFinish({ user, channelId, message: str, data, loot });
			return;
		}

		let burnedAmount = 0;
		let stopBurningLvl = 0;

		const hasEasyDiary = user.hasDiary('kourend&kebos.easy');
		const hasEliteDiary = user.hasDiary('kourend&kebos.elite');
		const hasGaunts = user.hasEquipped('Cooking gauntlets');

		if (hasEasyDiary && cookable.burnKourendBonus) {
			stopBurningLvl = cookable.burnKourendBonus[(hasEliteDiary ? 1 : 0) * 2 + (hasGaunts ? 1 : 0)];
		} else if (cookable.stopBurnAtCG && hasGaunts) {
			stopBurningLvl = cookable.stopBurnAtCG;
		} else {
			stopBurningLvl = cookable.stopBurnAt;
		}

		burnedAmount = calcBurntCookables({
			rng,
			qtyCooking: quantity,
			stopBurningLvl,
			cookingLvl: user.skillsAsLevels.cooking
		});

		const xpReceived = (quantity - burnedAmount) * cookable.xp;

		const xpRes = await user.addXP({
			skillName: 'cooking',
			amount: xpReceived,
			duration
		});

		let str = `${user}, ${user.minionName} finished cooking ${quantity}x ${cookable.name}. ${xpRes}`;

		if (burnedAmount > 0) {
			str += `\n\n${burnedAmount}x ${cookable.name} failed to cook.`;
		}

		const loot = new Bank({ [cookable.id]: quantity * (cookable.outputQuantity ?? 1) });
		loot.remove(cookable.id, burnedAmount * (cookable.outputQuantity ?? 1));
		loot.add(cookable.burntCookable, burnedAmount * (cookable.burntQuantity ?? 1));

		str += `\nYou received: ${loot}.`;

		await user.transactItems({
			collectionLog: true,
			itemsToAdd: loot
		});

		handleTripFinish({ user, channelId, message: str, data, loot });
	}
};
