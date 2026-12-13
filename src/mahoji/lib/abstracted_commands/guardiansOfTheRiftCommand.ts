import { defaultMaintenanceTimestamps, getGlobalMinigameBonus } from '@/lib/bso/commands/islandUpgrades.js';

import { reduceNumByPercent, Time } from '@oldschoolgg/toolkit';
import { Bank, Items, itemID } from 'oldschooljs';

import { trackLoot } from '@/lib/lootTrack.js';
import { pickaxes, varrockArmours } from '@/lib/skilling/functions/miningBoosts.js';
import Runecraft from '@/lib/skilling/skills/runecraft.js';
import type { GuardiansOfTheRiftActivityTaskOptions } from '@/lib/types/minions.js';
import { determineRunes } from '@/lib/util/determineRunes.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

export async function guardiansOfTheRiftStartCommand(
	rng: RNGProvider,
	user: MUser,
	channelId: string,
	combinationRunes: boolean | undefined
) {
	const rcLevel = user.skillLevel('runecraft');
	if (rcLevel < 27) {
		return 'You need 27 Runecraft to access the Temple of the Eye.';
	}

	let timePerGame = Time.Minute * 10;
	const boosts = [];

	const rawUpgrades = (user.user.island_upgrades ?? {}) as any;
	const islandMaint = rawUpgrades.maintenance ?? defaultMaintenanceTimestamps;
	const islandAssign = rawUpgrades.assignment ?? null;
	const globalMinigameBonus = getGlobalMinigameBonus(rawUpgrades, islandMaint, islandAssign);
	if (globalMinigameBonus > 0) {
		timePerGame = reduceNumByPercent(timePerGame, globalMinigameBonus * 100);
		boosts.push(
			`${(globalMinigameBonus * 100).toFixed(0)}% faster games from Grand Conduit (Settlement Infrastructure)`
		);
	}

	const maxTripLength = await user.calcMaxTripLength('GuardiansOfTheRift');
	const quantity = Math.floor(maxTripLength / timePerGame);
	const duration = quantity * timePerGame;
	// Being reduced with ticks
	let minedFragments = 309;
	let barrierAndGuardian = 4;
	// Rolls based on points in gotr
	let rolls = 0;
	const { bank } = user;
	if (!combinationRunes) {
		combinationRunes = false;
	}
	// InventorySize depends on method within minigame, just approxing 28 inv size
	let inventorySize = 28;
	// For each pouch the user has, increase their inventory size.
	for (const pouch of Runecraft.pouches) {
		if (user.skillsAsLevels.runecraft < pouch.level) continue;
		if (bank.has(pouch.id)) inventorySize += pouch.capacity - 1;
		if (bank.has(pouch.id) && pouch.id === itemID('Colossal pouch')) break;
	}
	// Default bronze pickaxe, last in the array
	let currentPickaxe = pickaxes[pickaxes.length - 1];
	boosts.push(
		`**${currentPickaxe.ticksBetweenRolls}** ticks between rolls for ${Items.itemNameFromId(
			currentPickaxe.id
		)} while mining fragments`
	);

	// For each pickaxe, if they have it, give them its' bonus and break.
	for (const pickaxe of pickaxes) {
		if (!user.hasEquippedOrInBank([pickaxe.id]) || user.skillsAsLevels.mining < pickaxe.miningLvl) continue;
		currentPickaxe = pickaxe;
		boosts.pop();
		boosts.push(
			`**${pickaxe.ticksBetweenRolls}** ticks between rolls for ${Items.itemNameFromId(
				pickaxe.id
			)} while mining fragments`
		);
		break;
	}
	minedFragments /= currentPickaxe.ticksBetweenRolls;

	let armourEffect = 0;
	for (const armour of varrockArmours) {
		if (!user.hasEquippedOrInBank(armour.id)) continue;
		armourEffect = 10;
		boosts.push(
			`**${armourEffect}%** chance to mine an extra essence/fragment using ${Items.itemNameFromId(armour.id)}`
		);
		minedFragments *= 1.1;
		break;
	}

	if (user.skillsAsLevels.mining >= 99 && user.hasEquippedOrInBank('Mining cape')) {
		boosts.push('**5%** chance to mine an extra essence/fragment using Mining cape');
		minedFragments *= 1.05;
	}

	if (inventorySize > 28) {
		rolls += Math.max(Math.ceil(inventorySize / 28), 1);
		boosts.push(
			`Extra ${Math.max(Math.ceil(inventorySize / 28), 1)} rolls for +${
				inventorySize - 28
			} inv spaces from pouches`
		);
	}

	if (user.hasGracefulEquipped()) {
		boosts.push('Extra 2 Barriers/Guardians fixed for Full Graceful equipped');
		barrierAndGuardian += 2;
	}

	if (user.skillLevel('agility') < 56) {
		boosts.push('Heavily Reduced mined fragments and -1 rolls for not having Lvl 56 Agility short-cut');
		minedFragments *= 0.67;
		rolls -= 1;
	}

	if (user.skillsAsLevels.runecraft >= 99 && user.hasEquippedOrInBank('Runecraft cape') && inventorySize > 28) {
		barrierAndGuardian += 2;
		boosts.push('Extra 2 Barriers/Guardians fixed for Runecraft cape');
	} else if (user.skillsAsLevels.magic >= 67) {
		const NPCContactRuneCost = determineRunes(
			user,
			new Bank({ 'Astral rune': 1, 'Cosmic rune': 1, 'Air rune': 2 }).clone().multiply(quantity)
		);
		if (bank.has(NPCContactRuneCost)) {
			boosts.push('Extra 2 Barriers/Guardians fixed for NPC Contact');
			barrierAndGuardian += 2;
		}
	} else {
		boosts.push('-1 rolls for not having NPC Contact/Runecraft cape');
		rolls -= 1;
	}

	if (user.hasEquippedOrInBank('Abyssal lantern')) {
		const firemakingLevel = user.skillLevel('firemaking');
		boosts.push(
			`Extra 1 rolls and ${
				2 * Math.floor(firemakingLevel / 30)
			} Barriers/Guardians fixed for Abyssal lantern (${firemakingLevel} FM lvl)`
		);
		barrierAndGuardian += 2 * Math.floor(firemakingLevel / 30);
		rolls += 1;
	}

	const removeRunesAndNecks = new Bank();
	if (combinationRunes) {
		const tomeOfFire = user.hasEquipped(['Tome of fire', 'Tome of fire (empty)']) ? 0 : 7;
		const tomeOfWater = user.hasEquipped(['Tome of water', 'Tome of water (empty)']) ? 0 : 7;
		const magicImbueRuneCost = determineRunes(
			user,
			new Bank({ 'Astral rune': 2, 'Fire rune': tomeOfFire, 'Water rune': tomeOfWater })
				.clone()
				.multiply(quantity * 5)
		);
		if (user.skillsAsLevels.magic < 82 || !bank.has(magicImbueRuneCost)) {
			return `You need enough Magic Imbue runes and 82 Magic. You don't have enough runes and or Magic lvl. You need ${magicImbueRuneCost}`;
		}
		removeRunesAndNecks.add(magicImbueRuneCost);
		removeRunesAndNecks.add('Binding necklace', Math.max(quantity, 1));
		if (!user.owns(removeRunesAndNecks)) {
			return `You don't have enough Binding necklaces for this trip. You need ${Math.max(
				quantity,
				1
			)}x Binding necklace.`;
		}
		rolls += 2;
		boosts.push('Extra 2 rolls for Combination runecrafting');
		await user.removeItemsFromBank(removeRunesAndNecks);
		await ClientSettings.updateBankSetting('gotr_cost', removeRunesAndNecks);
		await trackLoot({
			id: 'guardians_of_the_rift',
			type: 'Minigame',
			totalCost: removeRunesAndNecks,
			changeType: 'cost',
			users: [
				{
					id: user.id,
					cost: removeRunesAndNecks
				}
			]
		});
	}

	// 5.5 rolls, 120 is average mined essences, 14 is averge created guardians/barriers per game at max efficiency
	minedFragments = Math.round(rng.randomVariation(minedFragments, 10));
	barrierAndGuardian = Math.round(rng.randomVariation(barrierAndGuardian, 10));
	rolls = Math.max(rolls, 1);

	await ActivityManager.startTrip<GuardiansOfTheRiftActivityTaskOptions>({
		quantity,
		userID: user.id,
		duration,
		type: 'GuardiansOfTheRift',
		channelId,
		minigameID: 'guardians_of_the_rift',
		minedFragments,
		barrierAndGuardian,
		rolls,
		combinationRunes
	});

	return `${user.minionName} is now doing ${quantity}x games of Guardians Of The Rift! They are expected to finish ${formatTripDuration(user, duration)}. ${boosts.length > 0 ? `\n**Boosts:** ${boosts.join(', ')}.` : ''}${
		combinationRunes ? `\nYour minion also consumed ${removeRunesAndNecks}.` : ''
	}`;
}
