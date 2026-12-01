import { EquipmentSlot } from '@oldschoolgg/gear';
import { Events, Time } from '@oldschoolgg/toolkit';
import { Bank, ECreature, EItem, itemID } from 'oldschooljs';

import { MAX_LEVEL } from '@/lib/constants.js';
import { hasWildyHuntGearEquipped } from '@/lib/gear/functions/hasWildyHuntGearEquipped.js';
import { trackLoot } from '@/lib/lootTrack.js';
import { calcLootXPHunting, generateHerbiTable } from '@/lib/skilling/functions/calcsHunter.js';
import Hunter, { hunterOutfitBonus } from '@/lib/skilling/skills/hunter/hunter.js';
import type { HunterActivityTaskOptions } from '@/lib/types/minions.js';
import { PeakTier } from '@/lib/util/peaks.js';
import { skillingPetDropRate } from '@/lib/util.js';

const chinchompaPets = new Map<number, { name: string; baseRate: number }>([
	[ECreature.CHINCHOMPA, { name: 'Baby chinchompa (grey)', baseRate: 131_395 }],
	[ECreature.CARNIVOROUS_CHINCHOMPA, { name: 'Baby chinchompa (red)', baseRate: 98_373 }],
	[ECreature.BLACK_CHINCHOMPA, { name: 'Baby chinchompa (black)', baseRate: 82_758 }]
]);

const riskDeathNumbers = [
	{
		peakTier: PeakTier.High,
		extraChance: -80
	},
	{
		peakTier: PeakTier.Medium,
		extraChance: -20
	},
	{
		peakTier: PeakTier.Low,
		extraChance: 80
	}
];

export const hunterTask: MinionTask = {
	type: 'Hunter',
	async run(data: HunterActivityTaskOptions, { user, handleTripFinish, rng }) {
		const { creatureID, quantity, channelId, usingHuntPotion, wildyPeak, duration, usingStaminaPotion } = data;
		const userBank = user.bank;
		const currentLevel = user.skillsAsLevels.hunter;
		const currentHerbLevel = user.skillsAsLevels.herblore;
		let gotPked = false;
		let died = false;
		let diedStr = '';
		let pkStr = '';
		let pkedQuantity = 0;

		const creature = Hunter.Creatures.find(c => c.id === creatureID);

		if (!creature) {
			Logging.logError(`Invalid creature ID provided: ${creatureID}`);
			return;
		}

		const crystalImpling = creature.name === 'Crystal impling';

		const graceful = user.hasGracefulEquipped();

		const experienceScore = await user.getCreatureScore(creature.id);

		let [successfulQuantity, xpReceived] = calcLootXPHunting({
			currentLevel: Math.min(Math.floor(currentLevel + (usingHuntPotion ? 2 : 0)), MAX_LEVEL),
			creature,
			quantity,
			usingStaminaPotion,
			graceful,
			experienceScore,
			outfitMod: hunterOutfitBonus(user),
			rng
		});

		if (crystalImpling) {
			// Limit it to a max of 22 crystal implings per hour
			successfulQuantity = Math.min(successfulQuantity, Math.round((21 / 60) * duration) + 1);
		}

		if (creature.wildy) {
			let riskPkChance = creature.id === ECreature.BLACK_CHINCHOMPA ? 100 : 200;
			riskPkChance +=
				riskDeathNumbers.find(_peaktier => _peaktier.peakTier === wildyPeak?.peakTier)?.extraChance ?? 0;
			let riskDeathChance = 20;
			// The more experienced the less chance of death.
			riskDeathChance += Math.min(Math.floor(((await user.getCreatureScore(creature.id)) ?? 1) / 100), 200);

			// Gives lower death chance depending on what the user got equipped in wildy.
			const [, , score] = hasWildyHuntGearEquipped(user.gear.wildy.raw());
			riskDeathChance += score;
			for (let i = 0; i < duration / Time.Minute; i++) {
				if (rng.roll(riskPkChance)) {
					gotPked = true;
					break;
				}
			}
			if (gotPked && rng.roll(riskDeathChance)) {
				died = true;
				const cost = new Bank().add('Saradomin brew(4)', 10).add('Super restore(4)', 5);
				if (userBank.has(cost)) {
					await user.transactItems({ itemsToRemove: cost });
				}
				const newGear = user.gear.wildy.raw();
				newGear[EquipmentSlot.Body] = null;
				newGear[EquipmentSlot.Legs] = null;
				await user.updateGear([{ setup: 'wildy', gear: newGear }]);
				pkedQuantity = 0.5 * successfulQuantity;
				xpReceived *= 0.8;
				diedStr =
					'Your minion got killed during the activity and lost gear, catch quantity, 10x Saradomin brew and 5x Super restore.';
			}
			if (gotPked && !died) {
				if (userBank.amount('Saradomin brew(4)') >= 10 && userBank.amount('Super restore(4)') >= 5) {
					const lostBrew = rng.randInt(1, 10);
					const lostRestore = rng.randInt(1, 5);
					const cost = new Bank().add('Saradomin brew(4)', lostBrew).add('Super restore(4)', lostRestore);
					await user.transactItems({ itemsToRemove: cost });

					pkStr = `Your minion got attacked during the activity, escaped and lost some catch quantity, and ${cost}.`;
					pkedQuantity = 0.1 * successfulQuantity;
					xpReceived *= 0.9;
				}
			}
		}

		let creatureTable = creature.table;
		let magicSecStr = '';
		let herbXP = 0;
		let xpStr = '';
		if (creature.id === ECreature.HERBIBOAR) {
			creatureTable = generateHerbiTable(
				user.skillLevel('herblore'),
				user.hasEquippedOrInBank('Magic secateurs')
			);
			if (user.hasEquippedOrInBank('Magic secateurs')) {
				magicSecStr = ' Extra herbs for Magic secateurs';
			}
			// TODO: Check wiki in future for herblore xp from herbiboar
			if (currentHerbLevel >= 31) {
				herbXP += quantity * rng.randInt(25, 75);
				xpStr = await user.addXP({
					skillName: 'herblore',
					amount: herbXP,
					duration
				});
			}
		}

		const loot = new Bank();
		const actualQty = successfulQuantity - pkedQuantity;
		for (let i = 0; i < actualQty; i++) {
			loot.add(creatureTable.roll());
		}

		let collectionLog: true | Bank = true;
		let babyChinDrop: string | undefined;
		const babyChin = chinchompaPets.get(creature.id);
		if (babyChin) {
			const petId = itemID(babyChin.name);
			const { petDropRate } = skillingPetDropRate(user, 'hunter', babyChin.baseRate);

			for (let i = 0; i < actualQty; i++) {
				if (rng.roll(petDropRate)) {
					loot.add(petId);
				}
			}

			const petQuantity = loot.amount(petId);
			if (petQuantity > 0) {
				babyChinDrop = babyChin.name;
				if (petId !== EItem.BABY_CHINCHOMPA) {
					collectionLog = loot.clone().add(EItem.BABY_CHINCHOMPA, petQuantity);
				}
			}
		}

		const scoreToAdd = Math.floor(successfulQuantity);
		if (scoreToAdd > 0) {
			await user.incrementCreatureScore(creature.id, scoreToAdd);
		}

		await user.transactItems({
			collectionLog,
			itemsToAdd: loot
		});
		xpStr += await user.addXP({
			skillName: 'hunter',
			amount: xpReceived,
			duration
		});

		let str = `${user}, ${user.minionName} finished hunting ${creature.name}${
			crystalImpling
				? '. '
				: ` ${quantity}x times, due to clever creatures you missed out on ${
						quantity - successfulQuantity
					}x catches. `
		}${xpStr}\n\nYou received: ${loot}.${magicSecStr.length > 1 ? magicSecStr : ''}`;

		if (gotPked && !died) {
			str += `\n${pkStr}`;
		}

		if (died) {
			str += `\n${diedStr}`;
		}

		if (babyChinDrop || loot.has('Herbi')) {
			globalClient.emit(
				Events.ServerNotification,
				`**${user.usernameOrMention}'s** minion, ${user.minionName}, just received a ${
					babyChinDrop ? `**${babyChinDrop}**` : '**Herbi** <:Herbi:357773175318249472>'
				} while hunting a ${creature.name}, their Hunter level is ${currentLevel}!`
			);
		}

		await ClientSettings.updateBankSetting('hunter_loot', loot);
		await trackLoot({
			id: creature.name,
			changeType: 'loot',
			duration,
			kc: quantity,
			totalLoot: loot,
			type: 'Skilling',
			users: [
				{
					id: user.id,
					duration,
					loot
				}
			]
		});

		handleTripFinish({ user, channelId, message: str, data, loot });
	}
};
