import { burningDominionCommand } from '@/lib/bso/commands/dominionCommand.js';
import { igneCommand } from '@/lib/bso/commands/igneCommand.js';
import { defaultIslandUpgrades, type IslandUpgradeTiers } from '@/lib/bso/commands/islandUpgrades.js';
import { kgCommand } from '@/lib/bso/commands/kgCommand.js';
import { kkCommand } from '@/lib/bso/commands/kkCommand.js';
import { moktangCommand } from '@/lib/bso/commands/moktangCommand.js';
import { naxxusCommand } from '@/lib/bso/commands/naxxusCommand.js';
import { vasaCommand } from '@/lib/bso/commands/vasaCommand.js';
import { handleDTD } from '@/lib/bso/handleDTD.js';

import { stringMatches, Time } from '@oldschoolgg/toolkit';
import { Monsters } from 'oldschooljs';

import { colosseumCommand } from '@/lib/colosseum.js';
import type { PvMMethod } from '@/lib/constants.js';
import { trackLoot } from '@/lib/lootTrack.js';
import { revenantMonsters } from '@/lib/minions/data/killableMonsters/revs.js';
import type { MonsterActivityTaskOptions, YamaActivityTaskOptions } from '@/lib/types/minions.js';
import findMonster from '@/lib/util/findMonster.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';
import { generateDailyPeakIntervals } from '@/lib/util/peaks.js';
import { calculateSimpleMonsterDeathChance } from '@/lib/util/smallUtils.js';
import { newMinionKillCommand } from '@/mahoji/lib/abstracted_commands/minionKill/newMinionKill.js';
import { nexCommand } from '@/mahoji/lib/abstracted_commands/nexCommand.js';
import { nightmareCommand } from '@/mahoji/lib/abstracted_commands/nightmareCommand.js';
import { getPOH } from '@/mahoji/lib/abstracted_commands/pohCommand.js';
import { temporossCommand } from '@/mahoji/lib/abstracted_commands/temporossCommand.js';
import { wintertodtCommand } from '@/mahoji/lib/abstracted_commands/wintertodtCommand.js';
import { zalcanoCommand } from '@/mahoji/lib/abstracted_commands/zalcanoCommand.js';

const invalidMonsterMsg = "That isn't a valid monster.\n\nFor example, `/k name:zulrah quantity:5`";

export async function minionKillCommand(
	user: MUser,
	interaction: OSInteraction,
	channelId: string,
	name: string,
	rng: RNGProvider,
	inputQuantity: number | undefined,
	method: PvMMethod | undefined,
	wilderness: boolean | undefined,
	_solo: boolean | undefined
): CommandResponse {
	if (inputQuantity !== undefined && (!Number.isSafeInteger(inputQuantity) || inputQuantity < 1)) {
		return 'Quantity must be a positive whole number.';
	}
	if (await user.minionIsBusy()) {
		return 'Your minion is busy.';
	}
	const { minionName } = user;

	if (!name) return invalidMonsterMsg;

	if (user.usingPet('Ishi')) {
		name = 'Ogress Warrior';
	}
	if (stringMatches(name, 'colosseum')) return colosseumCommand(interaction, inputQuantity);
	if (stringMatches(name, 'doom')) return 'Use `/delves doom` to fight the Doom of Mokhaiotl.';
	if (stringMatches(name, 'zalcano')) return zalcanoCommand(rng, user, channelId, inputQuantity);
	if (stringMatches(name, 'tempoross')) return temporossCommand(user, channelId, inputQuantity);
	if (name.toLowerCase().includes('nightmare')) return nightmareCommand(user, channelId, name, inputQuantity);
	if (name.toLowerCase().includes('wintertodt')) return wintertodtCommand(user, channelId);
	if (['igne ', 'ignecarus'].some(i => name.toLowerCase().includes(i))) {
		return igneCommand(interaction, user, channelId, name, inputQuantity);
	}
	if (['kg', 'king goldemar'].some(i => name.toLowerCase().includes(i))) {
		return kgCommand(interaction, user, channelId, name, inputQuantity);
	}
	if (['kk', 'kalphite king'].some(i => name.toLowerCase().includes(i)))
		return kkCommand(interaction, user, channelId, name, inputQuantity);
	if (name.toLowerCase().includes('nex')) return nexCommand(interaction, user, channelId, name, inputQuantity);
	if (name.toLowerCase().includes('moktang')) return moktangCommand(user, channelId, inputQuantity);
	if (name.toLowerCase().includes('naxxus')) return naxxusCommand(user, channelId, inputQuantity);
	if (['vasa', 'vasa magus'].some(i => name.toLowerCase().includes(i))) {
		return vasaCommand(interaction, user, channelId, inputQuantity);
	}
	if (['burning dominion', 'dominion', 'burning'].some(i => name.toLowerCase().includes(i))) {
		return burningDominionCommand(interaction, user, channelId, name, inputQuantity);
	}

	let monster = findMonster(name);

	const matchedRevenantMonster = revenantMonsters.find(revenantMonster =>
		revenantMonster.aliases.some(alias => stringMatches(alias, name))
	);
	if (matchedRevenantMonster) {
		monster = matchedRevenantMonster;
	}

	if (!monster) return invalidMonsterMsg;

	const [hasReqs, reason] = await user.hasMonsterRequirements(monster);
	if (!hasReqs) {
		return typeof reason === 'string' ? reason : "You don't have the requirements to fight this monster";
	}

	const slayerInfo = await user.fetchSlayerInfo();

	const pkEvasionExperience = await user.fetchUserStat('pk_evasion_exp');

	const royalTitansGroupIDs = [Monsters.Branda.id, Monsters.Eldric.id, Monsters.RoyalTitans.id];

	const kcs = await user.getAllKCs();
	let kcForBonus = kcs[monster.id];

	if (royalTitansGroupIDs.includes(monster.id)) {
		kcForBonus = kcs.BRANDA + kcs.ELDRIC + kcs.ROYAL_TITANS;
	}

	const result = newMinionKillCommand({
		gearBank: user.gearBank,
		attackStyles: user.getAttackStyles(),
		currentSlayerTask: slayerInfo,
		monster,
		isTryingToUseWildy: wilderness ?? false,
		monsterKC: kcForBonus,
		inputPVMMethod: method,
		maxTripLength: await user.calcMaxTripLength('MonsterKilling'),
		pkEvasionExperience,
		poh: await getPOH(user.id),
		inputQuantity,
		combatOptions: user.combatOptions,
		slayerUnlocks: user.user.slayer_unlocks,
		favoriteFood: user.user.favorite_food,
		bitfield: user.bitfield,
		disabledInventions: user.user.disabled_inventions,
		hasWildyEliteDiary: user.hasDiary('wilderness.elite'),
		currentPeak: generateDailyPeakIntervals().currentPeak,
		islandUpgrades: (user.user.island_upgrades as IslandUpgradeTiers) ?? defaultIslandUpgrades,
		rng
	});

	if (typeof result === 'string') {
		return result;
	}

	if (!user.allItemsOwned.has(result.updateBank.itemCostBank)) {
		return `You don't have the items needed to kill this monster. You're missing: ${result.updateBank.itemCostBank.clone().remove(user.allItemsOwned)}`;
	}

	const updateResult = await result.updateBank.transact(user, { isInWilderness: result.isInWilderness });
	if (typeof updateResult === 'string') {
		return updateResult;
	}

	const dtdResult = await handleDTD(monster, user);
	if (typeof dtdResult === 'string') {
		return dtdResult;
	}

	if (updateResult.message.length > 0) result.messages.push(updateResult.message);

	if (updateResult.totalCost.length > 0) {
		result.messages.push(`Removing items: ${updateResult.totalCost}`);
	}

	if (result.updateBank.itemCostBank.length > 0) {
		await ClientSettings.updateBankSetting('economyStats_PVMCost', result.updateBank.itemCostBank);
		await trackLoot({
			id: monster.name,
			totalCost: result.updateBank.itemCostBank,
			type: 'Monster',
			changeType: 'cost',
			users: [
				{
					id: user.id,
					cost: result.updateBank.itemCostBank
				}
			]
		});
	}

	const { bob, usingCannon, cannonMulti, chinning, died, pkEncounters, hasWildySupplies } = result.currentTaskOptions;
	if (monster.id === Monsters.Yama.id) {
		await ActivityManager.startTrip<YamaActivityTaskOptions>({
			type: 'Yama',
			userID: user.id,
			channelId,
			duration: dtdResult ? Time.Second * 5 : result.duration,
			quantity: result.quantity,
			iQty: inputQuantity,
			leader: user.id,
			users: [user.id],
			solo: true,
			perKillTime: result.duration / result.quantity,
			teamMembers: [
				{
					id: user.id,
					contribution: 100,
					deathChance:
						dtdResult || !monster.deathProps
							? 0
							: calculateSimpleMonsterDeathChance({ ...monster.deathProps, currentKC: kcForBonus }),
					kc: kcForBonus ?? 0,
					attackStyles: result.attackStyles
				}
			]
		});
	} else
		await ActivityManager.startTrip<MonsterActivityTaskOptions>({
			mi: monster.id,
			userID: user.id,
			channelId,
			q: result.quantity,
			iQty: inputQuantity,
			duration: dtdResult ? Time.Second * 5 : result.duration,
			type: 'MonsterKilling',
			usingCannon: !usingCannon ? undefined : usingCannon,
			cannonMulti: !cannonMulti ? undefined : cannonMulti,
			chinning: !chinning ? undefined : chinning,
			bob: !bob ? undefined : bob,
			died,
			pkEncounters,
			hasWildySupplies,
			isInWilderness: result.isInWilderness ? true : undefined,
			attackStyles: result.attackStyles,
			onTask: result.isOnTask
		});

	let response = `${minionName} is now killing ${result.quantity}x ${monster.name}, ${dtdResult ? `using a <:deathtouched_dart:822674661967265843> **Deathtouched dart**, it'll take around ${formatTripDuration(user, Time.Second * 5)}` : `It'll take around ${formatTripDuration(user, result.duration)} to finish`}. Attack styles used: ${result.attackStyles.join(', ')}.`;

	if (result.messages.length > 0) {
		response += `\n\n${result.messages.join(', ')}`;
	}

	return response;
}
