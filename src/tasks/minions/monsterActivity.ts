import { isDoubleLootActive } from '@/lib/bso/doubleLoot.js';
import { EBSOMonster } from '@/lib/bso/EBSOMonster.js';
import { MysteryBoxes } from '@/lib/bso/openables/tables.js';
import {
	type MidPVMEffectArgs,
	oriEffect,
	rollForBSOThings,
	type UserStatsNeededForMidPvmEffects
} from '@/lib/bso/pvmEffects.js';

import { calcPerHour, calcWhatPercent, Emoji, reduceNumByPercent, Time, uniqueArr } from '@oldschoolgg/toolkit';
import { roll } from 'node-rng';
import { Bank, EMonster, type ItemBank, type MonsterKillOptions, MonsterSlayerMaster, Monsters } from 'oldschooljs';
import { clone, isDeepEqual } from 'remeda';

import type { BitField } from '@/lib/constants.js';
import { trackLoot } from '@/lib/lootTrack.js';
import killableMonsters from '@/lib/minions/data/killableMonsters/index.js';
import { addMonsterXPRaw } from '@/lib/minions/functions/addMonsterXPRaw.js';
import announceLoot from '@/lib/minions/functions/announceLoot.js';
import type { AttackStyles } from '@/lib/minions/functions/index.js';
import type { KillableMonster } from '@/lib/minions/types.js';
import { SlayerTaskUnlocksEnum } from '@/lib/slayer/slayerUnlocks.js';
import { type CurrentSlayerInfo, calculateSlayerPoints } from '@/lib/slayer/slayerUtil.js';
import type { SlayerMaster } from '@/lib/slayer/types.js';
import type { GearBank } from '@/lib/structures/GearBank.js';
import { type KCBank, safelyMakeKCBank } from '@/lib/structures/KCBank.js';
import { UpdateBank } from '@/lib/structures/UpdateBank.js';
import type { MonsterActivityTaskOptions } from '@/lib/types/minions.js';
import { ashSanctifierEffect } from '@/lib/util/ashSanctifier.js';
import calculateGearLostOnDeathWilderness from '@/lib/util/calculateGearLostOnDeathWilderness.js';
import { increaseWildEvasionXp } from '@/lib/util/calcWildyPkChance.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';
import { calculateSimpleMonsterDeathChance } from '@/lib/util/smallUtils.js';

function handleSlayerTaskCompletion({
	slayerContext,
	updateBank,
	hasKourendElite,
	monster,
	slayerMaster
}: {
	hasKourendElite: boolean;
	slayerContext: ReturnType<typeof getSlayerContext>;
	updateBank: UpdateBank;
	monster: KillableMonster;
	slayerMaster: SlayerMaster;
}) {
	if (!slayerContext.isOnTask) {
		throw new Error('handleSlayerTaskCompletion called when not on task.');
	}
	const isWildyTask = slayerContext.isUsingKrystilia;
	const key = isWildyTask ? 'slayer_wildy_task_streak' : 'slayer_task_streak';
	const currentStreak = slayerContext.statsWithStreaks[key];
	const newStreak = currentStreak + 1;
	const points = calculateSlayerPoints(newStreak, slayerContext.slayerMaster, hasKourendElite);

	updateBank.userStats[key] = {
		increment: 1
	};
	updateBank.userUpdates.slayer_points = {
		increment: points
	};

	let message = `**You've completed ${newStreak} ${isWildyTask ? 'wilderness ' : ''}tasks and received ${points} points; giving you a total of ${slayerContext.slayerPoints + points}; return to a Slayer master.**`;
	if (slayerContext.assignedTask.isBoss) {
		updateBank.xpBank.add('slayer', 5000);
		message += ' You received 5000 bonus Slayer XP for doing a boss task.';
	}

	let mysteryBoxChance = 25;
	if (slayerMaster.id >= 4) {
		mysteryBoxChance -= 20;
	}
	mysteryBoxChance = reduceNumByPercent(
		mysteryBoxChance,
		calcWhatPercent(monster.timeToFinish, Time.Minute * 15) / 3
	);
	mysteryBoxChance = Math.floor(mysteryBoxChance);
	mysteryBoxChance = Math.max(1, mysteryBoxChance);
	if (roll(mysteryBoxChance)) {
		const boxLoot = MysteryBoxes.roll();
		updateBank.itemLootBank.add(boxLoot);
		message += ` You received ${boxLoot} for completing your task.`;
	}

	return message;
}

export type SlayerContext = ReturnType<typeof getSlayerContext>;
function getSlayerContext({
	slayerInfo,
	monsterID,
	quantityKilled,
	slayerUnlocks
}: {
	slayerInfo: CurrentSlayerInfo;
	monsterID: number;
	quantityKilled: number;
	slayerUnlocks: SlayerTaskUnlocksEnum[];
}) {
	const isOnTask =
		slayerInfo.assignedTask !== null &&
		slayerInfo.currentTask !== null &&
		slayerInfo.assignedTask.monsters.includes(monsterID);

	const hasSuperiorsUnlocked = slayerUnlocks.includes(SlayerTaskUnlocksEnum.BiggerAndBadder);

	if (!isOnTask) return { isOnTask, hasSuperiorsUnlocked };
	const quantityRemaining = slayerInfo.currentTask.quantity_remaining;
	const slayerTaskMonsterID = slayerInfo.currentTask.monster_id;
	const slayerMaster = slayerInfo.slayerMaster;

	const quantitySlayed = Math.min(quantityRemaining, quantityKilled);

	let effectiveSlayed = quantitySlayed;

	// If the task is NOT Zammy, you get 2 per Zammy kill
	// (Not on Zammy task but Killing Kril means must be a greater demons task)
	if (monsterID === EMonster.KRIL_TSUTSAROTH && slayerTaskMonsterID !== Monsters.KrilTsutsaroth.id) {
		effectiveSlayed = quantitySlayed * 2;
	} else if (monsterID === EMonster.KREEARRA && slayerTaskMonsterID !== Monsters.Kreearra.id) {
		// 4 Aviansies
		effectiveSlayed = quantitySlayed * 4;
	} else if (
		monsterID === EMonster.GROTESQUE_GUARDIANS &&
		slayerUnlocks.includes(SlayerTaskUnlocksEnum.DoubleTrouble)
	) {
		effectiveSlayed = quantitySlayed * 2;
	}

	const quantityLeft = Math.max(0, quantityRemaining - effectiveSlayed);
	const isUsingKrystilia = slayerMaster.id === 8;

	return {
		isOnTask,
		hasSuperiorsUnlocked,
		quantitySlayed,
		effectiveSlayed,
		quantityLeft,
		isUsingKrystilia,
		...slayerInfo
	};
}

interface newOptions {
	type: 'MonsterKilling';
	user: MUser;
	monster: KillableMonster;
	q: number;
	iQty?: number;
	usingCannon?: boolean;
	cannonMulti?: boolean;
	chinning?: boolean;
	bob?: number;
	died?: boolean;
	pkEncounters?: number;
	hasWildySupplies?: boolean;
	isInWilderness?: boolean;
	duration: number;
	hasEliteCA: boolean;
	hasKourendHard: boolean;
	hasKourendElite: boolean;
	kcBank: KCBank;
	gearBank: GearBank;
	metamorphUnlocks?: Bank;
	slayerInfo: CurrentSlayerInfo;
	slayerUnlocks: SlayerTaskUnlocksEnum[];
	tertiaryItemPercentageChanges: ReturnType<MUser['buildTertiaryItemChanges']>;
	attackStyles: AttackStyles[];
	bitfield: readonly BitField[] | BitField[];
	cl: Bank;
	disabledInventions: number[];
	stats: UserStatsNeededForMidPvmEffects;
	rng: RNGProvider;
}

export function doMonsterTrip(data: newOptions) {
	let {
		user,
		monster,
		q: quantity,
		usingCannon,
		cannonMulti,
		bob: burstOrBarrage,
		died,
		pkEncounters,
		hasWildySupplies,
		isInWilderness,
		hasEliteCA,
		hasKourendHard,
		kcBank,
		gearBank,
		tertiaryItemPercentageChanges,
		slayerInfo,
		slayerUnlocks,
		hasKourendElite,
		attackStyles,
		duration,
		bitfield,
		cl,
		disabledInventions,
		rng
	} = data;
	const currentKC = kcBank.amount(monster.id);
	const updateBank = new UpdateBank();

	const isRevenantMonster = monster.name.includes('Revenant');

	let skulled = false;
	if (isRevenantMonster) skulled = true;

	const messages: string[] = [];

	// Wilderness PK Encounters and PK Deaths, handle remaining anti-pk supplies if any
	if (hasWildySupplies) {
		const antiPKSupplies = new Bank()
			.add('Saradomin brew(4)', Math.max(1, Math.floor(duration / (4 * Time.Minute))))
			.add('Super restore(4)', Math.max(1, Math.floor(duration / (8 * Time.Minute))))
			.add('Cooked karambwan', Math.max(1, Math.floor(duration / (4 * Time.Minute))));

		for (let i = 0; i < (pkEncounters ?? -1); i++) {
			if (rng.percentChance(2) || died) {
				antiPKSupplies.clear();
				break;
			} else if (rng.percentChance(10)) {
				antiPKSupplies
					.remove('Saradomin brew(4)', 1)
					.remove('Super restore(4)', 1)
					.remove('Cooked karambwan', 1);
			}
		}

		// Return remaining anti-pk supplies
		if (antiPKSupplies.amount('Saradomin brew(4)') > 0) {
			updateBank.itemLootBank.add(antiPKSupplies);
		}
	}

	if (pkEncounters && pkEncounters > 0) {
		// Handle lost kc quantity because of pkers
		const lostQuantity = Math.max(
			Math.round((quantity / (Math.round(duration / Time.Minute) * (died ? 1 : 2))) * pkEncounters),
			1
		);
		if (lostQuantity > 0) {
			quantity -= lostQuantity;
			quantity = Math.max(0, quantity);
			messages.push(
				`You missed out on ${lostQuantity}x kills because of pk encounters${died ? ' and death' : ''}`
			);
		}

		// Handle death
		if (died) {
			// 1 in 20 to get smited without antiPKSupplies and 1 in 300 if the user has super restores
			const hasPrayerLevel = gearBank.skillsAsLevels.prayer >= 25;
			const protectItem = rng.roll(hasWildySupplies ? 300 : 20) ? false : hasPrayerLevel;
			const userGear = { ...clone(gearBank.gear.wildy.raw()) };

			const calc = calculateGearLostOnDeathWilderness({
				gear: userGear,
				smited: hasPrayerLevel && !protectItem,
				protectItem: hasPrayerLevel,
				after20wilderness: !!(monster.pkBaseDeathChance && monster.pkBaseDeathChance >= 5),
				skulled
			});

			let reEquipedItems = false;
			const itemsToReplace = new Bank().add(calc.lostItems).add(calc.gearThatBroke);
			if (!gearBank.bank.has(itemsToReplace)) {
				updateBank.gearChanges.push({ setup: 'wildy', gear: calc.newGear });
			} else {
				updateBank.itemCostBank.add(itemsToReplace);
				reEquipedItems = true;
			}

			if (calc.gearToRefund.length > 0) {
				updateBank.itemLootBankNoCL.add(calc.gearToRefund);
				messages.push(`Your ${calc.gearThatBroke} broke, turning into ${calc.gearToRefund} in your bank.`);
			}

			messages.push(
				`${
					hasPrayerLevel && !protectItem
						? "Oh no! While running for your life, you panicked, got smited and couldn't protect a 4th item. "
						: ''
				}You died, you lost a lot of loot, and these equipped items: ${calc.lostItems}..${
					reEquipedItems ? ' Your minion equips similar lost items from bank.' : ''
				}`
			);
		}
	}

	// Monster deaths
	let deaths = 0;
	if (monster.deathProps) {
		const deathChance = calculateSimpleMonsterDeathChance({ ...monster.deathProps, currentKC });
		for (let i = 0; i < quantity; i++) {
			if (rng.percentChance(deathChance)) {
				deaths++;
			}
		}
	}
	quantity -= deaths;
	const wiped = quantity === 0;

	const awakenedMonsters = [
		Monsters.AwakenedDukeSucellus.id,
		Monsters.AwakenedTheLeviathan.id,
		Monsters.AwakenedTheWhisperer.id,
		Monsters.AwakenedVardorvis.id
	];
	const isAwakened = awakenedMonsters.includes(monster.id);
	if (
		quantity > 0 &&
		!gearBank.bank.has('Ancient blood ornament kit') &&
		awakenedMonsters.every(id => kcBank.has(id) || monster.id === id) &&
		isAwakened
	) {
		messages.push('You received an **Ancient blood ornament kit**!');
		updateBank.itemLootBank.add('Ancient blood ornament kit', 1);
	}

	const slayerContext = getSlayerContext({
		slayerInfo,
		monsterID: monster.id,
		quantityKilled: quantity,
		slayerUnlocks
	});

	const superiorTable = slayerContext.hasSuperiorsUnlocked && monster.superior ? monster.superior : undefined;
	const isInCatacombs =
		(!(usingCannon || cannonMulti) ? (monster.existsInCatacombs ?? undefined) : undefined) && !isInWilderness;

	const hasRingOfWealthI = gearBank.gear.wildy.hasEquipped('Ring of wealth (i)') && isInWilderness;
	if (hasRingOfWealthI) {
		messages.push('\nYour clue scroll chance is doubled due to wearing a Ring of Wealth (i).');
	}

	const killOptions: MonsterKillOptions = {
		onSlayerTask: slayerContext.isOnTask,
		slayerMaster: slayerContext.isOnTask ? slayerContext.slayerMaster.osjsEnum : undefined,
		hasSuperiors: superiorTable,
		inCatacombs: isInCatacombs,
		lootTableOptions: {
			tertiaryItemPercentageChanges
		}
	};

	// Calculate superiors and assign loot.
	let newSuperiorCount = 0;

	if (superiorTable && slayerContext.isOnTask) {
		if (!(isInWilderness && monster.name === 'Bloodveld')) {
			let superiorDroprate = 200;
			if (isInWilderness) {
				superiorDroprate *= 0.9;
				messages.push('\n10% more common superiors due to Wilderness Slayer.');
			}
			if (hasEliteCA) {
				superiorDroprate *= 0.75;
				messages.push(`\n${Emoji.CombatAchievements} 25% more common superiors due to Elite CA tier.`);
			}

			for (let i = 0; i < quantity; i++) {
				if (rng.roll(superiorDroprate)) {
					newSuperiorCount++;
				}
			}

			if (gearBank.hasEquippedOrInBank('Slayer master cape')) {
				newSuperiorCount *= 2;
				messages.push('Your Slayer master cape doubled your superior spawn rate.');
			}
		}
	}

	// Loot
	const finalQuantity = quantity - newSuperiorCount;

	const loot = wiped
		? new Bank()
		: monster.table.kill(
				oriEffect({ gearBank, quantity: finalQuantity, duration, messages, monster: monster.name }),
				monster.id === Monsters.MoonsofPeril.id ? { ...killOptions, cl: data.cl, rng } : killOptions
			);
	if (isDoubleLootActive(duration)) {
		loot.multiply(2);
		messages.push('**Double loot activated!**');
	}

	if (!wiped) {
		if (monster.specialLoot) {
			monster.specialLoot({
				loot,
				ownedItems: gearBank.bank,
				metamorphUnlocks: data.metamorphUnlocks,
				quantity: finalQuantity,
				cl: data.cl,
				bitfield
			});
		}
		if (
			monster.id === Monsters.Unicorn.id &&
			gearBank.hasEquipped('Iron dagger') &&
			!gearBank.hasEquippedOrInBank('Clue hunter cloak') &&
			!gearBank.hasEquippedOrInBank('Clue hunter boots')
		) {
			loot.add('Clue hunter boots', 1);
			loot.add('Clue hunter cloak', 1);
			messages.push('While killing a Unicorn, you discover some strange clothing - you pick them up');
		}
		if (newSuperiorCount) {
			// TODO: remove drop from superiors in osjs? remove the rng keys
			loot.add(superiorTable?.kill(newSuperiorCount).set('Brimstone key', 0));
			if (isInCatacombs) loot.add('Dark totem base', newSuperiorCount);
			if (isInWilderness) loot.add("Larran's key", newSuperiorCount);
			if (killOptions.slayerMaster === MonsterSlayerMaster.Konar) loot.add('Brimstone key', newSuperiorCount);
		}
		if (isInWilderness && monster.name === 'Hill giant') {
			for (let i = 0; i < quantity; i++) {
				if (rng.roll(128)) {
					loot.add('Giant key');
				}
			}
		}
		const bullBones = loot.amount('Bull bones');
		if (bullBones > 0) {
			loot.remove('Bull bones', bullBones);
			updateBank.collectionLogOnlyBank.add('Bull bones', bullBones);
			updateBank.xpBank.add('prayer', bullBones * 40);
			messages.push(`Your minion buried ${bullBones} bull bones.`);
		}
		updateBank.itemLootBank.add(loot);
		updateBank.xpBank.add(
			addMonsterXPRaw({
				user,
				rng,
				monsterID: monster.id,
				quantity,
				duration,
				isOnTask: slayerContext.isOnTask,
				taskQuantity: slayerContext.isOnTask ? slayerContext.quantitySlayed : null,
				minimal: true,
				usingCannon,
				cannonMulti,
				burstOrBarrage,
				superiorCount: newSuperiorCount,
				attackStyles
			})
		);
		if (hasKourendHard) {
			const ashSanctifierResult = ashSanctifierEffect({
				hasKourendElite,
				updateBank,
				gearBank,
				bitfield,
				duration
			});
			if (ashSanctifierResult) {
				messages.push(ashSanctifierResult.message);
			}
		}
	}

	if (newSuperiorCount) {
		updateBank.userStats.slayer_superior_count = {
			increment: newSuperiorCount
		};
		messages.push(`You slayed ${newSuperiorCount}x superior monsters.`);
	}

	if (slayerContext.isOnTask) {
		if (slayerContext.quantityLeft === 0) {
			messages.push(
				handleSlayerTaskCompletion({
					slayerContext,
					updateBank,
					hasKourendElite,
					monster,
					slayerMaster: slayerContext.slayerMaster
				})
			);
		} else {
			messages.push(
				`You killed ${slayerContext.effectiveSlayed}x of your ${
					slayerContext.currentTask?.quantity_remaining
				} remaining kills, you now have ${slayerContext.quantityLeft} kills remaining.`
			);
		}
	}

	if (deaths > 0) {
		messages.push(`You died ${deaths}x times.`);
	}
	if (monster.effect) {
		const effectResult = monster.effect({
			quantity,
			monster,
			loot,
			gearBank,
			metamorphUnlocks: data.metamorphUnlocks,
			updateBank,
			rng
		});
		if (effectResult) {
			if (effectResult.loot) updateBank.itemLootBank.add(effectResult.loot);
			if (effectResult.xpBank) updateBank.xpBank.add(effectResult.xpBank);
			if (effectResult.messages) messages.push(...effectResult.messages);
		}
	}

	const midTripArgs: MidPVMEffectArgs = {
		gearBank,
		updateBank,
		messages,
		disabledInventions,
		duration,
		slayerContext,
		quantity,
		monster,
		cl,
		userStats: data.stats,
		slayerUnlocks,
		bitfield
	};
	rollForBSOThings(midTripArgs);

	if (!wiped) updateBank.kcBank.add(monster.id, quantity);
	const newKC = kcBank.amount(monster.id) + quantity;

	return {
		slayerContext,
		quantity,
		messages,
		newKC,
		updateBank,
		monster
	};
}

export const monsterTask: MinionTask = {
	type: 'MonsterKilling',
	async run(data: MonsterActivityTaskOptions, { user, handleTripFinish, rng }) {
		const { duration } = data;
		if (data.mi === EBSOMonster.KOSCHEI) {
			await globalClient.sendMessageOrWebhook(data.channelId, {
				content: `${user}, ${user.minionName} failed to defeat Koschei the deathless.`
			});
			return;
		}
		const stats = await prisma.userStats.upsert({
			where: {
				user_id: BigInt(user.id)
			},
			select: {
				monster_scores: true,
				recently_killed_monsters: true,
				on_task_monster_scores: true,
				on_task_with_mask_monster_scores: true,
				metamorph_unlocks: true
			},
			create: { user_id: BigInt(user.id) },
			update: {}
		});
		const slayerInfo = await user.fetchSlayerInfo();
		const monster = killableMonsters.find(mon => mon.id === data.mi)!;
		const attackStyles = data.attackStyles ?? user.getAttackStyles();
		const { slayerContext, quantity, newKC, messages, updateBank } = doMonsterTrip({
			...data,
			user,
			monster,
			tertiaryItemPercentageChanges: user.buildTertiaryItemChanges(
				user.hasEquipped('Ring of wealth (i)'),
				data.isInWilderness,
				slayerInfo.assignedTask?.monster?.id === data.mi
			),
			gearBank: user.gearBank,
			metamorphUnlocks: new Bank(stats.metamorph_unlocks as ItemBank),
			kcBank: safelyMakeKCBank(stats.monster_scores),
			hasKourendHard: user.hasDiary('kourend&kebos.hard'),
			hasKourendElite: user.hasDiary('kourend&kebos.elite'),
			slayerInfo,
			slayerUnlocks: user.user.slayer_unlocks,
			attackStyles,
			hasEliteCA: user.hasCompletedCATier('elite'),
			bitfield: user.bitfield,
			cl: user.cl,
			disabledInventions: user.user.disabled_inventions,
			stats: {
				onTaskMonsterScores: stats.on_task_monster_scores as ItemBank,
				onTaskWithMaskMonsterScores: stats.on_task_with_mask_monster_scores as ItemBank
			},
			rng
		});
		if (slayerContext.isOnTask) {
			await prisma.slayerTask.update({
				where: {
					id: slayerContext.currentTask.id
				},
				data: {
					quantity_remaining: slayerContext.quantityLeft
				}
			});
		}

		if (data.isInWilderness) {
			await increaseWildEvasionXp(user, duration);
		}

		const recentlyKilledMonsters = uniqueArr([data.mi, ...stats.recently_killed_monsters]).slice(0, 6);
		if (!isDeepEqual(recentlyKilledMonsters, stats.recently_killed_monsters)) {
			await prisma.userStats.update({
				where: { user_id: BigInt(user.id) },
				data: {
					recently_killed_monsters: recentlyKilledMonsters
				}
			});
		}

		await trackLoot({
			totalCost: updateBank.itemCostBank,
			id: monster.name,
			type: 'Monster',
			changeType: 'cost',
			users: [
				{
					id: user.id,
					cost: updateBank.itemCostBank
				}
			]
		});

		await trackLoot({
			totalLoot: updateBank.itemLootBank,
			id: monster.name.toString(),
			type: 'Monster',
			changeType: 'loot',
			kc: quantity,
			duration,
			users: [
				{
					id: user.id,
					loot: updateBank.itemLootBank,
					duration
				}
			]
		});

		const resultOrError = await updateBank.transact(user, { isInWilderness: data.isInWilderness });
		if (typeof resultOrError === 'string') {
			Logging.logError(
				new Error(`${user.logName} monster activity updateBank transact error: ${resultOrError}`),
				{
					user_id: user.id,
					monster_id: monster.id.toString(),
					quantity: quantity.toString()
				}
			);
			return;
		}
		const { itemTransactionResult, rawResults } = resultOrError;
		messages.push(...rawResults.filter(r => typeof r === 'string' && r.trim().length > 0));
		const str = `${user}, ${user.minionName} finished killing ${quantity} ${monster.name} (${calcPerHour(data.q, data.duration).toFixed(1)}/hr), you now have ${newKC} KC.`;

		let image: Awaited<ReturnType<typeof makeBankImage>> | undefined;

		if (itemTransactionResult && itemTransactionResult.itemsAdded.length > 0) {
			announceLoot({
				user,
				monsterID: monster.id,
				loot: itemTransactionResult.itemsAdded,
				notifyDrops: monster.notifyDrops
			});
			image = await makeBankImage({
				bank: itemTransactionResult.itemsAdded,
				title: `Loot From ${quantity} ${monster.name}:`,
				user,
				previousCL: itemTransactionResult?.previousCL
			});
		}

		return handleTripFinish({
			user,
			channelId: data.channelId,
			message: {
				content: str,
				files: [image]
			},
			data,
			loot: itemTransactionResult?.itemsAdded ?? null,
			messages
		});
	}
};
