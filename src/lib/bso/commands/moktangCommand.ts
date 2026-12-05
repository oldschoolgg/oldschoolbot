import type { MoktangTaskOptions } from '@/lib/bso/bsoTypes.js';
import { dwarvenOutfit } from '@/lib/bso/collection-log/main.js';
import { getGlobalBossSpeedBonus } from '@/lib/bso/commands/islandUpgrades.js';

import { formatDuration, Time } from '@oldschoolgg/toolkit';
import { Bank, Items, resolveItems } from 'oldschooljs';

import { trackLoot } from '@/lib/lootTrack.js';
import { PercentCounter } from '@/lib/structures/PercentCounter.js';
import { readState } from '@/mahoji/lib/abstracted_commands/islandCommand.js';

const requiredPickaxes = resolveItems(['Crystal pickaxe', 'Volcanic pickaxe', 'Dwarven pickaxe', 'Dragon pickaxe']);

function formatMoktangBoostMessage(message: string) {
	return message.startsWith('-') ? message.slice(1) : message;
}

export async function moktangCommand(user: MUser, channelId: string, inputQuantity: number | undefined) {
	const timeToKill = new PercentCounter(Time.Minute * 15, 'time');
	const miningLevel = user.skillLevel('mining');
	if (miningLevel < 105) return 'You need 105 Mining to fight Moktang.';
	if (!user.hasEquipped(requiredPickaxes, false)) {
		return `You need to have one of these pickaxes equipped to fight Moktang: ${requiredPickaxes
			.map(i => Items.itemNameFromId(i))
			.join(', ')}.`;
	}
	const totemsOwned = user.bank.amount('Moktang totem');
	if (totemsOwned === 0) return "You don't have any Moktang totems, you cannot summon the boss!";

	const miningLevelBoost = miningLevel - 84;
	timeToKill.add(true, 0 - miningLevelBoost, 'Mining level');
	timeToKill.add(user.hasEquipped('Volcanic pickaxe'), -5, 'Volcanic pickaxe');
	timeToKill.add(
		user.hasEquipped('Offhand volcanic pickaxe') && user.skillLevel('strength') >= 100,
		-3,
		'Offhand volcanic pickaxe'
	);
	timeToKill.add(user.hasEquipped('Mining master cape'), -5, 'Mining mastery');

	const { upgrades, maintenance, assignment } = readState(user);
	const conduitBonus = getGlobalBossSpeedBonus(upgrades, maintenance, assignment);
	if (conduitBonus > 0) {
		timeToKill.add(true, -(conduitBonus * 100), `${(conduitBonus * 100).toFixed(0)}% for Grand Conduit - Warcamp`);
	}

	const maxCanDo = Math.floor((await user.calcMaxTripLength('Moktang')) / timeToKill.value);
	const quantity = Math.max(1, Math.min(totemsOwned, maxCanDo, inputQuantity ?? maxCanDo));
	const duration = timeToKill.value * quantity;

	let brewsRequiredPerKill = 5;
	const hasDwarven = user.hasEquipped(dwarvenOutfit, true);
	if (hasDwarven) brewsRequiredPerKill -= 2;
	const totalBrewsRequired = brewsRequiredPerKill * quantity;
	const restoresNeeded = Math.max(1, Math.floor(totalBrewsRequired / 3));
	const cost = new Bank().add('Heat res. brew', totalBrewsRequired).add('Heat res. restore', restoresNeeded);
	cost.add('Moktang totem', quantity);

	if (!user.owns(cost)) {
		return `You don't have the required items to fight Moktang: ${cost}.${
			!hasDwarven ? ' Tip: Dwarven armor reduces the amount of brews needed.' : ''
		}`;
	}

	await user.removeItemsFromBank(cost);
	await ClientSettings.updateBankSetting('moktang_cost', cost);
	await trackLoot({
		changeType: 'cost',
		totalCost: cost,
		id: 'moktang',
		type: 'Monster',
		users: [
			{
				id: user.id,
				cost
			}
		]
	});

	await ActivityManager.startTrip<MoktangTaskOptions>({
		userID: user.id,
		channelId,
		qty: quantity,
		duration,
		type: 'Moktang'
	});

	const boostMessages = timeToKill.messages.map(formatMoktangBoostMessage).join(', ');
	const missingBoostMessages = timeToKill.missed.map(formatMoktangBoostMessage).join(', ');

	return `${user.minionName} is now off to kill Moktang ${quantity}x times, their trip will take ${formatDuration(
		duration
	)}. Removed ${cost}.
**Boosts:** ${boostMessages}${missingBoostMessages.length > 0 ? `\n**Missing:** ${missingBoostMessages}` : ''}`;
}
