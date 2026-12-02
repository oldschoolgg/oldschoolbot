import { bold } from '@oldschoolgg/discord';
import { formatDuration, reduceNumByPercent, stringMatches, Time, UserError } from '@oldschoolgg/toolkit';
import { Bank } from 'oldschooljs';

import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { quests } from '@/lib/minions/data/quests.js';
import removeFoodFromUser from '@/lib/minions/functions/removeFoodFromUser.js';
import { Thieving } from '@/lib/skilling/skills/thieving/index.js';
import { type Stealable, stealables } from '@/lib/skilling/skills/thieving/stealables.js';
import { calcLootXPChest } from '@/lib/skilling/skills/thieving/thievingUtils.js';
import type { PickpocketActivityTaskOptions } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';
import { calcLootXPPickpocketing } from '@/tasks/minions/pickpocketActivity.js';

export const stealCommand = defineCommand({
	name: 'steal',
	description: 'Sends your minion to steal to train Thieving.',
	attributes: {
		requiresMinion: true,
		requiresMinionNotBusy: true,
		examples: ['/steal name:Man']
	},
	options: [
		{
			type: 'String',
			name: 'name',
			description: 'The object you try to steal from.',
			required: true,
			autocomplete: cachedAutocomplete({
				async load({ getUser }) {
					const user = await getUser();
					return Thieving.stealables.filter(item => item.level <= user.skillLevel('thieving'));
				},
				match(candidates, { value }) {
					return candidates
						.filter(i => !value || i.name.toLowerCase().includes(value.toLowerCase()))
						.map(i => ({ name: i.name, value: i.name }));
				}
			})
		},
		{
			type: 'Integer',
			name: 'quantity',
			description: 'The quantity (defaults to max).',
			required: false,
			min_value: 1
		}
	],
	run: async ({ options, user, channelId, rng }) => {
		const stealable: Stealable | undefined = stealables.find(
			obj =>
				stringMatches(obj.name, options.name) ||
				stringMatches(obj.id.toString(), options.name) ||
				obj.aliases?.some(alias => stringMatches(alias, options.name))
		);

		if (!stealable) {
			return `That is not a valid NPC/Stall to pickpocket or steal from, try pickpocketing or stealing from one of the following: ${stealables
				.map(obj => obj.name)
				.join(', ')}.`;
		}

		if (stealable.qpRequired && user.QP < stealable.qpRequired) {
			return `You need at least **${stealable.qpRequired}** QP to ${
				stealable.type === 'pickpockable' ? 'pickpocket' : 'steal from'
			} a ${stealable.name}.`;
		}

		if (stealable.requiredQuests) {
			const incompleteQuest = stealable.requiredQuests.find(
				quest => !user.user.finished_quest_ids.includes(quest)
			);
			if (incompleteQuest) {
				return `You need to have completed the ${bold(
					quests.find(i => i.id === incompleteQuest)!.name
				)} quest to steal from ${stealable.name}.`;
			}
		}

		if (stealable.fireCapeRequired) {
			if (user.cl.amount('Fire cape') === 0) {
				return `In order to ${
					stealable.type === 'pickpockable' ? 'pickpocket this NPC' : 'steal from this stall'
				}, you need a fire cape in your collection log.`;
			}
		}

		if (user.skillsAsLevels.thieving < stealable.level) {
			return `${user.minionName} needs ${stealable.level} Thieving to ${
				stealable.type === 'pickpockable' ? 'pickpocket' : 'steal from'
			} a ${stealable.name}.`;
		}

		if (stealable.prayerLevelRequired && user.skillsAsLevels.prayer < stealable.prayerLevelRequired) {
			return `${user.minionName} needs ${stealable.prayerLevelRequired} Prayer to ${
				stealable.type === 'pickpockable' ? 'pickpocket' : 'steal from'
			} a ${stealable.name}.`;
		}

		let timeToTheft =
			stealable.type === 'pickpockable' ? (stealable.customTickRate ?? 2) * 600 : stealable.respawnTime;

		if (!timeToTheft) {
			Logging.logError(new Error('respawnTime missing from stealable object.'), {
				userID: user.id,
				stealable: stealable.name
			});
			return 'This NPC/Stall is missing variable respawnTime.';
		}

		const boosts = [];

		if (user.hasEquipped('Thieving master cape')) {
			timeToTheft = reduceNumByPercent(timeToTheft, 30);
			boosts.push('30% boost for Thieving master cape');
		}
		if (user.usingPet('Wilvus')) {
			timeToTheft = reduceNumByPercent(timeToTheft, 50);
			boosts.push('50% boost for Wilvus');
		}

		const maxTripLength =
			(stealable.name === 'Wealthy Citizen' ? 2 : 1) * (await user.calcMaxTripLength('Pickpocket'));

		let { quantity } = options;
		if (!quantity) quantity = Math.floor(maxTripLength / timeToTheft);

		const duration = quantity * timeToTheft;

		if (duration > maxTripLength) {
			return `${user.minionName} can't go on trips longer than ${formatDuration(
				maxTripLength
			)}, try a lower quantity. The highest amount of times you can ${
				stealable.type === 'pickpockable' ? 'pickpocket' : 'steal from'
			} a ${stealable.name} is ${Math.floor(maxTripLength / timeToTheft)}.`;
		}

		let successfulQuantity = 0;
		let xpReceived = 0;
		let damageTaken = 0;

		let str = `${user.minionName} is now going to ${
			stealable.type === 'pickpockable' ? 'pickpocket' : 'steal from'
		} a ${stealable.name} ${quantity}x times, they are expected to finish ${formatTripDuration(user, duration)}.`;

		const isRoguesCastleChest = stealable.name === "Rogues' Castle chest";
		const potionsToRemove = new Bank();

		if (stealable.name === 'Black knight guard') {
			const godFavour = await user.getGodFavour();
			if (godFavour.Zamorak < 90) {
				return 'Zamorak does not bid you access to the Dark Temple, where the Black knight guards are.';
			}
		}

		if (stealable.type === 'pickpockable') {
			const hasArdyHard = user.hasDiary('ardougne.hard');
			if (hasArdyHard) {
				boosts.push('+10% chance of success from Ardougne Hard diary');
			}

			[successfulQuantity, damageTaken, xpReceived] = calcLootXPPickpocketing(
				user.skillsAsLevels.thieving,
				stealable,
				quantity,
				user.hasEquipped(['Thieving cape', 'Thieving cape(t)']),
				hasArdyHard,
				user.hasEquippedOrInBank(["Thieves' armband"]),
				rng
			);

			if (user.hasEquipped(['Thieving cape', 'Thieving cape(t)', 'Thieving master cape'])) {
				boosts.push('+10% chance of success from Thieving cape');
			}

			if (Thieving.rogueOutfitPercentBonus(user) > 0) {
				boosts.push(
					`${Thieving.rogueOutfitPercentBonus(user)}% chance of x2 loot due to rogue outfit equipped`
				);
			}

			let removeFoodResult: Awaited<ReturnType<typeof removeFoodFromUser>>;
			try {
				removeFoodResult = await removeFoodFromUser({
					user,
					totalHealingNeeded: damageTaken,
					healPerAction: Math.ceil(damageTaken / quantity),
					activityName: 'Pickpocketing',
					attackStylesUsed: []
				});
			} catch (err: unknown) {
				if (err instanceof UserError) {
					return err.message;
				}
				throw err;
			}
			const foodRemoved = removeFoodResult.foodRemoved;

			await Promise.all([
				user.statsBankUpdate('steal_loot_bank', foodRemoved),
				await ClientSettings.updateBankSetting('economyStats_thievingCost', foodRemoved)
			]);
			str += ` Removed ${foodRemoved}.`;
		} else if (stealable.type === 'stall') {
			// Up to 5% fail chance, random
			successfulQuantity = Math.floor((quantity * rng.randInt(95, 100)) / 100);
			xpReceived = successfulQuantity * stealable.xp;
		} else {
			[successfulQuantity, xpReceived] = calcLootXPChest(user.skillsAsLevels.thieving, stealable, quantity, rng);

			if (isRoguesCastleChest) {
				const hasMediumDiary = user.hasDiary('wilderness.medium');
				const hasHardDiary = user.hasDiary('wilderness.hard');
				const hourlyPotionRate = rng.randInt(5, 10);
				const potionsRequired = Math.max(1, Math.ceil((duration / Time.Hour) * hourlyPotionRate));
				const blightedRestoreName = 'Blighted super restore(4)';
				const prayerPotionName = 'Prayer potion(4)';
				const blightedRestoreAmount = user.bank.amount(blightedRestoreName);
				const prayerPotionAmount = user.bank.amount(prayerPotionName);

				const blightedRestoreQuantity = Math.min(blightedRestoreAmount, potionsRequired);
				const remainingPotionsRequired = potionsRequired - blightedRestoreQuantity;

				if (prayerPotionAmount >= remainingPotionsRequired) {
					if (blightedRestoreQuantity > 0) {
						potionsToRemove.add(blightedRestoreName, blightedRestoreQuantity);
					}
					if (remainingPotionsRequired > 0) {
						potionsToRemove.add(prayerPotionName, remainingPotionsRequired);
					}
				} else {
					return `You need at least ${potionsRequired} total ${blightedRestoreName} or ${prayerPotionName} to keep Protect from Melee active while stealing from ${stealable.name}.`;
				}

				if (!hasMediumDiary) {
					boosts.push('-25% loot without Wilderness medium diary');
				} else if (hasHardDiary) {
					boosts.push('+25% loot with Wilderness hard diary');
				} else {
					boosts.push('Standard loot with Wilderness medium diary');
				}

				if (user.owns('Ring of wealth (i)')) {
					boosts.push('Ring of wealth (i) increases hard clue chance');
				}
			}
		}

		if (potionsToRemove.length > 0) {
			await user.removeItemsFromBank(potionsToRemove);
			str += ` Removed ${potionsToRemove}.`;
		}

		await ActivityManager.startTrip<PickpocketActivityTaskOptions>({
			monsterID: stealable.id,
			userID: user.id,
			channelId,
			quantity,
			duration,
			type: 'Pickpocket',
			damageTaken,
			successfulQuantity,
			xpReceived
		});

		if (boosts.length > 0) {
			str += `\n\n**Boosts:** ${boosts.join(', ')}.`;
		}

		return str;
	}
});
