import { BSOItem } from '@/lib/bso/BSOItem.js';
import { clAdjustedDroprate } from '@/lib/bso/bsoUtil.js';
import {
	awardChristmasSnow,
	christmasEventEnd,
	christmasStart,
	getUserChristmas,
	setUserChristmas
} from '@/lib/bso/christmas2026.js';
import { ASSIGNMENT_TRIP_COSTS, ASSIGNMENT_TRIP_ITEM, getActiveAssignment } from '@/lib/bso/commands/islandUpgrades.js';
import { tearsOfGuthixIronmanReqs, tearsOfGuthixSkillReqs } from '@/lib/bso/commands/tearsOfGuthixCommand.js';
import { DISCO_EVENT_END_DATE, isDiscoEventActive } from '@/lib/bso/discoBloodbath.js';
import { discoHandler } from '@/lib/bso/discoHandler.js';
import { handleCrateSpawns } from '@/lib/bso/handleCrateSpawns.js';
import { gods } from '@/lib/bso/minigames/divineDominion.js';
import { mysteriousStepData } from '@/lib/bso/mysteryTrail.js';
import { MysteryBoxes } from '@/lib/bso/openables/tables.js';
import { chargePortentIfHasCharges, getAllPortentCharges, PortentID } from '@/lib/bso/skills/divination.js';
import { calculateZygomiteLoot } from '@/lib/bso/skills/farming/zygomites.js';
import { InventionID, inventionBoosts, inventionItemBoost } from '@/lib/bso/skills/invention/inventions.js';
import { RuneTable, WilvusTable, WoodTable } from '@/lib/bso/tables/seedTable.js';
import { DougTable, PekyTable } from '@/lib/bso/tables/sharedTables.js';

import { type ButtonBuilder, bold, EmbedBuilder } from '@oldschoolgg/discord';
import { Emoji, getNextUTCReset, notEmpty, Time } from '@oldschoolgg/toolkit';
import { MathRNG, randArrItem, randInt, roll } from 'node-rng';
import { cryptoRng } from 'node-rng/crypto';
import { Bank, EItem, type ItemBank, itemID, SimpleTable, toKMB } from 'oldschooljs';

import { activity_type_enum } from '@/prisma/main.js';
import { MessageBuilder } from '@/discord/MessageBuilder.js';
import { mentionCommand, resolveSendable } from '@/discord/utils.js';
import { ClueTiers } from '@/lib/clues/clueTiers.js';
import { buildClueButtons } from '@/lib/clues/clueUtils.js';
import { combatAchievementTripEffect } from '@/lib/combat_achievements/combatAchievements.js';
import { BitField, CONSTANTS, globalConfig, PerkTier } from '@/lib/constants.js';
import { handleGrowablePetGrowth } from '@/lib/growablePets.js';
import { handlePassiveImplings } from '@/lib/implings.js';
import { triggerRandomEvent } from '@/lib/randomEvents.js';
import { canShowAutoFarmButton } from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import type { ActivityTaskData } from '@/lib/types/minions.js';
import { MUserClass } from '@/lib/user/MUser.js';
import {
	makeAutoContractButton,
	makeAutoFarmButton,
	makeAutoRummageToggleButton,
	makeAutoSlayButton,
	makeBirdHouseTripButton,
	makeClaimDailyButton,
	makeNewSlayerTaskButton,
	makeOpenCasketButton,
	makeOpenSeedPackButton,
	makeRepeatTripButton,
	makeTearsOfGuthixButton
} from '@/lib/util/interactions.js';
import { hasSkillReqs, perHourChance } from '@/lib/util/smallUtils.js';
import { alching } from '@/mahoji/commands/laps.js';
import { handleTriggerArchon } from '@/mahoji/lib/abstracted_commands/archonCommand.js';
import { isUsersDailyReady } from '@/mahoji/lib/abstracted_commands/dailyCommand.js';
import { canRunAutoContract } from '@/mahoji/lib/abstracted_commands/farmingContractCommand.js';
import { readState } from '@/mahoji/lib/abstracted_commands/islandCommand.js';
import { handleTriggerShootingStar } from '@/mahoji/lib/abstracted_commands/shootingStarsCommand.js';

const activitiesToTrackAsPVMGPSource: activity_type_enum[] = [
	'GroupMonsterKilling',
	'Yama',
	'MonsterKilling',
	'Raids',
	'ClueCompletion'
];

const BOOALA_BASE_DROPRATE = (Time.Hour / Time.Minute) * 25;
const BOOALA_FINALE_DURATION = Time.Day * 3;

async function rollBuriedTreasurePrize(userID: string, rng: RNGProvider) {
	return prisma.$transaction(async tx => {
		const storage = await tx.clientStorage.findFirst({
			where: { id: globalConfig.clientID },
			select: { buried_treasure_bank: true, buried_treasure_winners: true }
		});
		const buriedTreasureBank = (storage?.buried_treasure_bank ?? {}) as ItemBank;
		if (Object.keys(buriedTreasureBank).length === 0) return null;
		const winners = (storage?.buried_treasure_winners ?? {}) as Record<string, ItemBank>;
		const table = new SimpleTable<number>();
		for (const [id, quantity] of Object.entries(buriedTreasureBank)) table.add(Number(id), quantity);
		const item = table.roll(rng);
		if (item === null) return null;
		const updatedBank = new Bank(buriedTreasureBank).remove(item, 1);
		const updatedWinner = new Bank(winners[userID] ?? {}).add(item, 1);
		await tx.clientStorage.update({
			where: { id: globalConfig.clientID },
			data: {
				buried_treasure_bank: updatedBank.toJSON(),
				buried_treasure_winners: { ...winners, [userID]: updatedWinner.toJSON() }
			}
		});
		return item;
	});
}

function booalaDroprate(user: MUser, date = new Date()) {
	let droprate = BOOALA_BASE_DROPRATE;
	if (date.getDay() === 0 || date.getDay() === 6) droprate /= 2;
	if (date.getMonth() === 9 && date.getDate() >= 25) droprate /= 2;
	if (date.getTime() >= DISCO_EVENT_END_DATE.getTime() - BOOALA_FINALE_DURATION) {
		droprate *= user.cl.has(BSOItem.BOOALA) ? 2 : 0.5;
	}
	return clAdjustedDroprate(user, BSOItem.BOOALA, droprate, 2);
}

export interface TripFinishEffectOptions {
	data: ActivityTaskData;
	user: MUser;
	loot: Bank | null;
	messages: string[];
	components: ButtonBuilder[];
	embeds: EmbedBuilder[];
	lastDailyTimestamp: bigint | null;
	lastTearsOfGuthixTimestamp: bigint | null;
	perkTier: PerkTier;
	rng: RNGProvider;

	// BSO
	portents?: Awaited<ReturnType<typeof getAllPortentCharges>>;
}

type TripEffectReturn = {
	itemsToAddWithCL?: Bank;
	itemsToRemove?: Bank;
	contentAppendix?: string;
	files?: SendableFile[];
};

export interface TripFinishEffect {
	name: string;
	requiredPerkTier?: PerkTier;
	fn: (options: TripFinishEffectOptions) => Promise<TripEffectReturn | undefined | void>;
}

const tripFinishEffects: TripFinishEffect[] = [
	{
		name: 'Buried Treasure',
		fn: async ({ data, user, messages, rng }) => {
			const storage = await prisma.clientStorage.findFirst({
				where: { id: globalConfig.clientID },
				select: { buried_treasure_winners: true }
			});
			const winners = (storage?.buried_treasure_winners ?? {}) as Record<string, ItemBank>;
			const total = Object.values(winners).reduce(
				(sum, bank) => sum + Object.values(bank).reduce((a, b) => a + b, 0),
				0
			);
			const mine = Object.values(winners[user.id] ?? {}).reduce((a, b) => a + b, 0);
			let chance = 1000;
			for (let i = 0; i < Math.max(1, total - 50) - mine; i++) chance *= 1.05;
			chance *= 1.3 ** mine;
			const found = new Bank();
			for (let i = 0; i < Math.floor(data.duration / Time.Minute); i++) {
				if (!rng.roll(Math.ceil(chance))) continue;
				const item = await rollBuriedTreasurePrize(user.id, rng);
				if (item === null) break;
				found.add(item);
			}
			if (found.length === 0) return;
			await user.transactItems({ itemsToAdd: found, dontAddToTempCL: true, collectionLog: false });
			messages.push(
				`# 🏴‍☠️🏴‍☠️🏴‍☠️\n🤯 A buried cache was pried loose... **You just found one of Cyr's Treasure Chests!!!** It contains ${found}.`
			);
		}
	},
	{
		name: 'Track GP Analytics',
		fn: async ({ data, loot }) => {
			if (loot && activitiesToTrackAsPVMGPSource.includes(data.type)) {
				const GP = loot.amount(EItem.COINS);
				if (typeof GP === 'number') {
					await ClientSettings.updateClientGPTrackSetting('gp_pvm', GP);
				}
			}
			return {};
		}
	},
	{
		name: 'Christmas 2026',
		fn: async ({ data, user, rng, messages, embeds }) => {
			const rewards = new Bank();
			const files: SendableFile[] = [];
			const weGotLogs = data.type === 'Woodcutting' && data.logID === itemID('Logs');
			if (weGotLogs && data.christmasTreeSearch) {
				const { chatBoxMessage } = await import('@/lib/canvas/chatBoxMessage.js');
				files.push(
					await chatBoxMessage({
						content: 'Your minion found a lovely Solstice tree!',
						itemID: BSOItem.SOLSTICE_TREE
					})
				);
				await user.transactItems({ itemsToAdd: new Bank().add(BSOItem.SOLSTICE_TREE), collectionLog: true });
			}

			const eventData = getUserChristmas(user);
			const previousHollyAshHints = eventData.hollyAshHints ?? [];
			if (user.cl.has(BSOItem.HOLLY_ASH) && !eventData.examinedHollyAsh && previousHollyAshHints.length < 3) {
				const availableHints = [
					'You have a feeling this ash is special.',
					'The ashes seem to hold a trace of warmth, despite the cold.',
					'The Holly ash seems to carry a faint scent of pine.'
				]
					.map((message, index) => ({ message, index }))
					.filter(hint => !previousHollyAshHints.includes(hint.index));
				let hollyAshHint: (typeof availableHints)[number] | undefined;
				for (let minute = 0; minute < Math.floor(data.duration / Time.Minute); minute++) {
					if (rng.roll(50)) {
						hollyAshHint = randArrItem(availableHints);
						break;
					}
				}
				if (hollyAshHint) {
					const { chatBoxMessage } = await import('@/lib/canvas/chatBoxMessage.js');
					files.push(
						await chatBoxMessage({
							content: hollyAshHint.message,
							title: 'Something has happened!',
							itemID: BSOItem.HOLLY_ASH
						})
					);
					await setUserChristmas(user, {
						...eventData,
						hollyAshHints: [...previousHollyAshHints, hollyAshHint.index]
					});
				}
			}
			if (
				!weGotLogs &&
				(eventData.personalSnow ?? 0) >= 250 &&
				!user.cl.has(BSOItem.SOLSTICE_TREE) &&
				data.finishDate >= Date.parse('2026-12-03T00:00:00Z') &&
				data.finishDate < Date.parse('2026-12-27T00:00:00Z') &&
				rng.roll(3)
			) {
				const hint = `Your minion spots a tree with unusual holiday spirit. Go looking for it with ${mentionCommand('chop')}`;
				if (embeds.length >= 10) messages.push(hint);
				else embeds.push(new EmbedBuilder().setDescription(hint).setColor(0x87ceeb));
			}

			let snowyBoxQuantity = 0;
			const tripStart = data.finishDate - data.duration;
			const eventMinutes = Math.max(
				0,
				Math.floor(
					(Math.min(data.finishDate, christmasEventEnd) - Math.max(tripStart, christmasStart)) / Time.Minute
				)
			);
			for (let x = 0; x < eventMinutes; x++) {
				if (rng.roll(50 * 60)) snowyBoxQuantity++;
			}
			rewards.add(BSOItem.SNOWY_MYSTERY_BOX, snowyBoxQuantity);
			if (snowyBoxQuantity > 0)
				messages.push(
					`Your minion found ${snowyBoxQuantity} Snowy mystery box${snowyBoxQuantity === 1 ? '' : 'es'}!`
				);

			const result = await awardChristmasSnow({
				userId: user.id,
				duration: data.duration,
				finishDate: data.finishDate,
				rng
			});
			if (!result) return snowyBoxQuantity > 0 || files.length ? { itemsToAddWithCL: rewards, files } : undefined;
			if (result.snow)
				messages.push(
					`\n\n❄️ Your minion gathered ${result.snow} snowflake${result.snow === 1 ? '' : 's'} for the counter-gale.`
				);
			if (result.personalSnow >= 500 && !result.ornamentsClaimed)
				embeds.push(
					new EmbedBuilder()
						.setDescription(
							bold(
								`🎄 Your snow stash is big enough for Christmas tree ornaments. Try crafting with Zak? ${mentionCommand('craft')}.`
							)
						)
						.setColor(0x2e8b57)
				);
			if (result.personalSnow >= 750 && !result.tinselClaimed)
				embeds.push(
					new EmbedBuilder()
						.setDescription(
							bold(
								`✨ Your snow stash is big enough for tangled tinsel. Try fletching with Zippy? ${mentionCommand('fletch')}`
							)
						)
						.setColor(0xd4af37)
				);
			if (result.quotaReached) {
				embeds.push(
					new EmbedBuilder()
						.setTitle(bold('‼️ Daily Quota Reached!'))
						.setDescription(
							bold(
								`You can only earn Snow for the first 10 hours of trips each day (resets at 00:00 GMT <t:${result.resetTimestamp}:R>). You can still earn other rewards, like the pet if you're lucky, but no more snow!`
							)
						)
						.setColor(0x87ceeb)
				);
			}
			if (snowyBoxQuantity > 0 || files.length) return { itemsToAddWithCL: rewards, files };
		}
	},
	{
		name: 'Disco Bloodbath Raves',
		fn: discoHandler
	},
	{
		name: 'Halloween2026Pet',
		fn: async ({ data, messages, user, rng }) => {
			if (!isDiscoEventActive() || data.duration <= Time.Minute * 10) return;

			const droprate = booalaDroprate(user);
			const minutes = Math.floor(data.duration / Time.Minute);
			for (let i = 0; i < minutes; i++) {
				if (!rng.roll(droprate)) continue;
				const loot = new Bank().add(BSOItem.BOOALA);
				messages.push(
					`\n${Emoji.Booala} BOO! A meandering, menacing,  miniature joins your minion. Why don't Koala start with an M? You received ${loot}.\n`
				);
				return { itemsToAddWithCL: loot };
			}
		}
	},
	{
		name: 'Implings',
		fn: async ({ data, messages, user }) => {
			const imp = await handlePassiveImplings(user, data, messages);
			if (imp && imp.bank.length > 0) {
				messages.push(`Caught ${imp.bank}`);
				await user.statsBankUpdate('passive_implings_bank', imp.bank);
				return {
					itemsToAddWithCL: imp.bank
				};
			}
			return {};
		}
	},
	{
		name: 'Growable Pets',
		fn: async args => {
			await handleGrowablePetGrowth(args);
		}
	},
	{
		name: 'Random Events',
		fn: async ({ data, messages, user, rng }) => {
			return triggerRandomEvent(user, data.type, data.duration, messages, rng);
		}
	},
	{
		name: 'Loot Doubling',
		fn: async ({ data, messages, user, loot }) => {
			const cantBeDoubled = ['GroupMonsterKilling', 'KingGoldemar', 'Ignecarus', 'Inferno', 'Alching', 'Agility'];
			if (!loot || data.cantBeDoubled || cantBeDoubled.includes(data.type) || data.duration < Time.Minute * 20) {
				return;
			}

			const chanceOfDoubling = user.hasEquipped('Mr. E') ? 12 : 15;
			const initialRollSuccess = roll(chanceOfDoubling);
			if (initialRollSuccess) {
				const otherLoot = new Bank().add(MysteryBoxes.roll());
				const bonusLoot = new Bank().add(loot).add(otherLoot);

				messages.push(`<:mysterybox:680783258488799277> **You received 2x loot and ${otherLoot}.**`);

				await Promise.all([
					await user.statsBankUpdate('doubled_loot_bank', bonusLoot),
					await ClientSettings.updateBankSetting('trip_doubling_loot', bonusLoot)
				]);
				return {
					itemsToAddWithCL: bonusLoot
				};
			}
		}
	},
	{
		name: 'Custom Pet Perk',
		fn: async ({ data, messages, user }) => {
			const pet = user.user.minion_equippedPet;
			const minutes = Math.floor(data.duration / Time.Minute);
			if (minutes < 5) return;

			const bonusLoot = new Bank();

			switch (pet) {
				case itemID('Peky'): {
					for (let i = 0; i < minutes; i++) {
						if (roll(10)) {
							bonusLoot.add(PekyTable.roll());
						}
					}
					await user.statsBankUpdate('peky_loot_bank', bonusLoot);
					messages.push(
						`<:peky:787028037031559168> Peky flew off and got you some seeds during this trip: ${bonusLoot}.`
					);
					break;
				}
				case itemID('Obis'): {
					const rolls = minutes / 3;
					for (let i = 0; i < rolls; i++) {
						bonusLoot.add(RuneTable.roll());
					}
					await user.statsBankUpdate('obis_loot_bank', bonusLoot);
					messages.push(
						`<:obis:787028036792614974> Obis did some runecrafting during this trip and got you: ${bonusLoot}.`
					);
					break;
				}
				case itemID('Brock'): {
					const rolls = minutes / 3;
					for (let i = 0; i < rolls; i++) {
						bonusLoot.add(WoodTable.roll());
					}
					await user.statsBankUpdate('brock_loot_bank', bonusLoot);
					messages.push(
						`<:brock:787310793183854594> Brock did some woodcutting during this trip and got you: ${bonusLoot}.`
					);
					break;
				}
				case itemID('Wilvus'): {
					const rolls = minutes / 6;
					for (let i = 0; i < rolls; i++) {
						bonusLoot.add(WilvusTable.roll());
					}
					await user.statsBankUpdate('wilvus_loot_bank', bonusLoot);
					messages.push(
						`<:wilvus:787320791011164201> Wilvus did some pickpocketing during this trip and got you: ${bonusLoot}.`
					);
					break;
				}
				case itemID('Smokey'): {
					for (let i = 0; i < minutes; i++) {
						if (roll(450)) {
							bonusLoot.add(MysteryBoxes.roll());
						}
					}
					await user.statsBankUpdate('smokey_loot_bank', bonusLoot);
					if (bonusLoot.length > 0) {
						messages.push(
							`<:smokey:787333617037869139> Smokey did some walking around while you were on your trip and found you ${bonusLoot}.`
						);
					}
					break;
				}
				case itemID('Doug'): {
					for (let i = 0; i < minutes / 2; i++) {
						bonusLoot.add(DougTable.roll());
					}
					await user.statsBankUpdate('doug_loot_bank', bonusLoot);
					messages.push(`Doug mined you these items: ${bonusLoot}.`);
					break;
				}
				case itemID('Harry'): {
					for (let i = 0; i < minutes; i++) {
						bonusLoot.add('Banana', randInt(1, 3));
					}
					await user.statsBankUpdate('harry_loot_bank', bonusLoot);
					messages.push(`<:harry:749945071104819292>: ${bonusLoot}.`);
					break;
				}
				default: {
				}
			}

			return {
				itemsToAddWithCL: bonusLoot
			};
		}
	},
	{
		name: 'Voidling',
		fn: async ({ data, messages, user }) => {
			if (!user.allItemsOwned.has('Voidling')) return;
			const voidlingEquipped = user.usingPet('Voidling');
			const alchResult = alching({
				user,
				tripLength: voidlingEquipped
					? data.duration * (user.hasEquipped('Magic master cape') ? 3 : 1)
					: data.duration / (user.hasEquipped('Magic master cape') ? 1 : randInt(6, 7)),
				isUsingVoidling: true
			});
			if (alchResult !== null) {
				if (!user.owns(alchResult.bankToRemove)) {
					messages.push(
						`Your Voidling couldn't do any alching because you don't own ${alchResult.bankToRemove}.`
					);
				}

				await Promise.all([
					ClientSettings.updateBankSetting('magic_cost_bank', alchResult.bankToRemove),
					ClientSettings.updateClientGPTrackSetting('gp_alch', alchResult.bankToAdd.amount('Coins'))
				]);
				const hasMasterCape = user.hasEquipped('Magic master cape');
				messages.push(
					`<:Voidling:886284972380545034> ${alchResult.maxCasts}x ${
						alchResult.itemToAlch.name
					} ${toKMB(alchResult.bankToAdd.amount('Coins'))} GP ${
						!voidlingEquipped && !hasMasterCape ? '<:bank:739459924693614653>⏬' : ''
					}${hasMasterCape ? '<:Magicmastercape:1115026341314703492>⏫' : ''}`
				);
				return {
					itemsToAddWithCL: alchResult.bankToAdd,
					itemsToRemove: alchResult.bankToRemove
				};
			} else if (user.favAlchs(Time.Minute * 30).length !== 0) {
				messages.push(
					"Your Voidling didn't alch anything because you either don't have any nature runes or fire runes."
				);
			}
		}
	},
	{
		name: 'Invention Effects',
		fn: async ({ data, messages, user }) => {
			if (user.hasEquippedOrInBank('Silverhawk boots') && data.duration >= Time.Minute * 5) {
				const costRes = await inventionItemBoost({
					user,
					inventionID: InventionID.SilverHawkBoots,
					duration: data.duration
				});
				if (costRes.success) {
					const xpToReceive = inventionBoosts.silverHawks.passiveXPCalc(
						data.duration,
						user.skillLevel('agility')
					);
					await user.statsUpdate({
						silverhawk_boots_passive_xp: {
							increment: xpToReceive
						}
					});
					await user.addXP({
						skillName: 'agility',
						amount: xpToReceive,
						multiplier: false,
						duration: data.duration
					});
					messages.push(`+${toKMB(xpToReceive)} Agility XP from Silverhawk boots (${costRes.messages})`);
				}
			}
		}
	},
	{
		name: 'Message in a Bottle',
		fn: async ({ data, messages }) => {
			const underwaterTrips: activity_type_enum[] = [
				activity_type_enum.UnderwaterAgilityThieving,
				activity_type_enum.DepthsOfAtlantis
			];
			if (!underwaterTrips.includes(data.type)) return;
			if (!roll(500)) return;
			messages.push('You found a message in a bottle!');
			const bottleLoot = new Bank().add('Message in a bottle');
			return {
				itemsToAddWithCL: bottleLoot
			};
		}
	},
	{
		name: 'Crate Spawns',
		fn: async ({ data, messages, user }) => {
			const crateRes = handleCrateSpawns(user, data.duration, 'trip', messages);
			if (crateRes && crateRes.length > 0) {
				messages.push(bold(`You found ${crateRes}!`));
				return {
					itemsToAddWithCL: crateRes
				};
			}
		}
	},
	{
		name: 'God Favour',
		fn: async ({ data, user }) => {
			if (!('mi' in data)) return;
			if (data.type !== 'MonsterKilling') return;
			const favourableGod = gods.find(g => g.friendlyMonsters.includes(data.mi as number));
			if (!favourableGod) return;
			const unfavorableGods = gods.filter(g => g.name !== favourableGod.name);
			await user.addToGodFavour(
				unfavorableGods.map(g => g.name).filter(g => g !== 'Guthix'),
				data.duration
			);
		}
	},
	{
		name: 'Combat Achievements',
		fn: combatAchievementTripEffect
	},
	{
		name: 'Mysterious trail',
		fn: async ({ data, user, messages }) => {
			if (user.skillsAsLevels.hunter < 100) return;
			if (!user.owns('Mysterious clue (1)')) return;
			if (user.user.bso_mystery_trail_current_step_id === null) return;
			const { step, stepData, previousStepData, nextStep } = user.getMysteriousTrailData();
			if (!step || !(await step.didPass(data))) {
				return;
			}
			if (stepData.loot) {
				if (user.cl.has(stepData.loot)) return;
				await user.addItemsToBank({ items: stepData.loot, collectionLog: true });
			}
			if (previousStepData?.clueItem && user.owns(previousStepData.clueItem.id)) {
				await user.removeItemsFromBank(new Bank().add(previousStepData.clueItem.id));
			}
			if (nextStep) {
				await user.update({
					bso_mystery_trail_current_step_id: user.user.bso_mystery_trail_current_step_id + 1
				});
				messages.push(`❔You found ${stepData.loot}.`);
			} else {
				if (user.bitfield.includes(BitField.HasUnlockedYeti)) return;
				await user.update({
					bitfield: {
						push: BitField.HasUnlockedYeti
					}
				});
				for (const item of [
					...Object.values(mysteriousStepData).map(i => i.clueItem?.id),
					itemID('Mysterious clue (1)')
				].filter(notEmpty)) {
					if (user.owns(item)) {
						try {
							await user.removeItemsFromBank(new Bank().add(item));
						} catch (err) {
							Logging.logError(err as Error);
						}
					}
				}
				const message = `${
					user.minionName
				} arrives at the snowy area north of rellekka, finding a giant, monstrous Yeti. At his feet, lay a slain animal. The Yeti looks at ${
					user.minionName
				}, and prepares to attack. Use ${globalClient.mentionCommand('k')} to fight the yeti!.`;
				messages.push(bold(message));
			}
		}
	},
	{
		name: 'Divine eggs',
		fn: async ({ data, user, portents, messages, rng }) => {
			const skillingTypes: activity_type_enum[] = [
				activity_type_enum.Fishing,
				activity_type_enum.Mining,
				activity_type_enum.Woodcutting,
				activity_type_enum.MemoryHarvest,
				activity_type_enum.Farming,
				activity_type_enum.Hunter
			];
			if (!skillingTypes.includes(data.type)) return;
			const fiveMinuteSegments = Math.floor(data.duration / (Time.Minute * 5));
			if (fiveMinuteSegments < 1) return;
			if (!portents) return;
			const charges = portents[PortentID.RebirthPortent];
			if (!charges) return;
			let eggsReceived = 0;
			for (let i = 0; i < fiveMinuteSegments; i++) {
				perHourChance(
					Time.Minute * 5,
					2,
					() => {
						eggsReceived += 1;
					},
					rng
				);
			}
			eggsReceived = Math.min(eggsReceived, charges);
			if (eggsReceived === 0) return;
			const loot = new Bank().add('Divine egg', eggsReceived);
			const chargeResult = await chargePortentIfHasCharges({
				user,
				portentID: PortentID.RebirthPortent,
				charges: eggsReceived
			});
			if (chargeResult.didCharge) {
				messages.push(
					`You received ${loot}, your Rebirth portent has ${chargeResult.portent.charges_remaining}x charges remaining.`
				);
				return {
					itemsToAddWithCL: loot
				};
			}
		}
	},
	{
		name: 'Moonlight mutator',
		fn: async ({ data, user, messages }) => {
			if (!user.bank.has('Moonlight mutator')) return;
			if (user.user.disabled_inventions.includes(InventionID.MoonlightMutator)) return;

			const minutes = Math.floor(data.duration / Time.Minute);
			if (minutes < 1) return;
			const { loot, cost } = calculateZygomiteLoot(minutes, user.bank);

			if (cost.length > 0 || loot.length > 0) {
				if (cost.length > 0 && !user.bank.has(cost)) {
					console.error(`User ${user.id} doesn't ML ${cost.toString()}`);
					return;
				}

				if (cost.length > 0 && loot.length === 0) {
					messages.push(`<:moonlightMutator:1220590471613513780> Mutated ${cost}, but all died`);
				} else if (loot.length > 0) {
					messages.push(`<:moonlightMutator:1220590471613513780> Mutated ${cost}; ${loot} survived`);
				}

				return {
					itemsToAddWithCL: loot,
					itemsToRemove: cost
				};
			}
		}
	},
	{
		name: 'Shooting Stars',
		fn: async ({ user, data, components, rng }) => {
			await handleTriggerShootingStar({ user, data, components, rng });
		}
	},
	{
		name: 'Archon',
		fn: async ({ user, data, components }) => {
			await handleTriggerArchon(user, data, components);
		}
	},
	{
		name: 'Open Casket Button',
		fn: async ({ loot, components }) => {
			const casketReceived = loot ? ClueTiers.find(i => loot?.has(i.id)) : undefined;
			if (casketReceived) components.push(makeOpenCasketButton(casketReceived));
		}
	},
	{
		name: 'Birdhouse Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components }) => {
			const birdHousedetails = user.fetchBirdhouseData();
			if (birdHousedetails.isReady && !user.bitfield.includes(BitField.DisableBirdhouseRunButton)) {
				components.push(makeBirdHouseTripButton());
			}
		}
	},
	{
		name: 'Autocontract Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components }) => {
			if (user.bitfield.includes(BitField.DisableAutoFarmContractButton)) return;
			const canRun = Boolean(await canRunAutoContract(user));
			if (!canRun) return;
			components.push(makeAutoContractButton());
		}
	},
	{
		name: 'Autofarm Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components }) => {
			if (user.bitfield.includes(BitField.DisableAutoFarmButton)) return;
			const canShow = await canShowAutoFarmButton(user);
			if (!canShow) return;
			components.push(makeAutoFarmButton());
		}
	},
	{
		name: 'Claim Daily Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components }) => {
			if (user.bitfield.includes(BitField.DisableDailyButton)) return;

			const { isReady } = await isUsersDailyReady(user);
			if (isReady) {
				components.push(makeClaimDailyButton());
			}
		}
	},
	{
		name: 'Tears of Guthix Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components, lastTearsOfGuthixTimestamp }) => {
			if (user.bitfield.includes(BitField.DisableTearsOfGuthixButton)) return;
			const lastPlayedDate = Number(lastTearsOfGuthixTimestamp);
			const nextReset = getNextUTCReset(lastPlayedDate, CONSTANTS.TEARS_OF_GUTHIX_CD);
			const ready = nextReset < Date.now();
			const meetsSkillReqs = hasSkillReqs(user, tearsOfGuthixSkillReqs)[0];
			const meetsIronmanReqs = user.user.minion_ironman ? hasSkillReqs(user, tearsOfGuthixIronmanReqs)[0] : true;

			if (user.QP >= 43 && ready && meetsSkillReqs && meetsIronmanReqs) {
				components.push(makeTearsOfGuthixButton());
			}
		}
	},
	{
		name: 'Clue Buttons',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components, loot, perkTier }) => {
			components.push(...buildClueButtons(loot ?? null, perkTier, user));
		}
	},
	{
		name: 'Slayer Task Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components, data }) => {
			const { currentTask } = await user.fetchSlayerInfo();
			if (
				(currentTask === null || currentTask.quantity_remaining <= 0) &&
				['MonsterKilling', 'Yama', 'Inferno', 'FightCaves'].includes(data.type)
			) {
				components.push(makeNewSlayerTaskButton());
			} else if (!user.bitfield.includes(BitField.DisableAutoSlayButton)) {
				components.push(makeAutoSlayButton());
			}
		}
	},
	{
		name: 'Open Seed Pack Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ components, loot }) => {
			if (loot?.has('Seed pack')) {
				components.push(makeOpenSeedPackButton());
			}
		}
	},
	{
		name: 'Vale Offerings - Toggle Auto Rummage',
		fn: async ({ components, data }) => {
			if (data.type === 'ValeTotems') {
				components.push(makeAutoRummageToggleButton());
			}
		}
	},
	{
		name: 'Yeti Clue',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, messages }) => {
			if (user.owns('Mysterious clue (1)') || user.bitfield.includes(BitField.HasUnlockedYeti)) return;
			if (!MathRNG.roll(10)) return;
			const mysteriousMessage = randArrItem([
				'Traveller, I need your help... Use this clue to guide you.',
				'I have a task for you.... Use this clue to guide you.',
				'I have a quest for you... Use this clue to guide you.',
				'Duty calls. Use this clue to guide you.'
			]);

			const mysteriousLoot = new Bank().add('Mysterious clue (1)');
			if (user.user.bso_mystery_trail_current_step_id === null) {
				await user.update({
					bso_mystery_trail_current_step_id: 1
				});
			}
			messages.push(
				`${bold('A mysterious figure approaches you...')} ${mysteriousMessage} (You received ${mysteriousLoot})`
			);
			return {
				itemsToAddWithCL: mysteriousLoot
			};
		}
	},
	{
		name: 'Island Worker Focus Cost',
		fn: async ({ user, data, messages }) => {
			const { maintenance, assignment } = readState(user);
			if (!assignment) return;
			const active = getActiveAssignment(assignment, maintenance, Date.now());
			if (!active) return;

			const isBoss =
				active === 'boss' &&
				[
					'MonsterKilling',
					'Yama',
					'GroupMonsterKilling',
					'BossEvent',
					'BurningDominion',
					'Archon',
					'KalphiteKing',
					'Moktang',
					'Naxxus',
					'VasaMagus',
					'Ignecarus',
					'KingGoldemar'
				].includes(data.type);

			const isMinigame =
				active === 'minigame' &&
				[
					'Minigame',
					'BarbarianAssault',
					'GiantsFoundry',
					'GuardiansOfTheRift',
					'PestControl',
					'FistOfGuthix',
					'MonkeyRumble',
					'StealingCreation',
					'TinkeringWorkshop',
					'BaxtorianBathhouses',
					'OuraniaDeliveryService',
					'TuraelsTrials'
				].includes(data.type);

			const isGathering =
				active === 'gathering' &&
				['Mining', 'ArchaicMining', 'Woodcutting', 'AncientMycology', 'Fishing', 'GemstoneFishing'].includes(
					data.type
				);

			if (!isBoss && !isMinigame && !isGathering) return;

			const costItem = ASSIGNMENT_TRIP_ITEM[active];
			const costQty = ASSIGNMENT_TRIP_COSTS[active];
			const costBank = new Bank().add(costItem, costQty);

			if (user.owns(costBank)) {
				messages.push(`Focused workers: Removed ${costQty}x ${costItem}`);
				return {
					itemsToRemove: costBank
				};
			}
		}
	}
];

type OSBSendableMessage = string | MessageBuilder | BaseSendableMessage;

export async function handleTripFinish(
	user: MUser,
	_channelId: string,
	_message: OSBSendableMessage,
	_data: ActivityTaskData,
	_loot?: Bank | null,
	_messages?: string[]
): Promise<void>;

export async function handleTripFinish(params: {
	user: MUser;
	channelId: string;
	message: OSBSendableMessage;
	data: ActivityTaskData;
	loot?: Bank | null;
	messages?: string[];
}): Promise<void>;

export async function handleTripFinish(
	userOrParams:
		| MUser
		| {
				user: MUser;
				channelId: string;
				message: OSBSendableMessage;
				data: ActivityTaskData;
				loot?: Bank | null;
				messages?: string[];
		  },
	_channelId?: string,
	_message?: OSBSendableMessage,
	_data?: ActivityTaskData,
	_loot?: Bank | null,
	_messages?: string[]
) {
	const {
		data,
		user,
		loot,
		channelId,
		messages: inputMessages,
		message: inputMessage
	} = userOrParams instanceof MUserClass
		? {
				user: userOrParams as MUser,
				channelId: _channelId!,
				message: _message!,
				data: _data!,
				loot: _loot!,
				messages: _messages
			}
		: userOrParams;

	Logging.logDebug(`Handling trip finish for ${user.logName} (${data.type})`);
	const message =
		inputMessage instanceof MessageBuilder
			? inputMessage
			: typeof inputMessage === 'string'
				? new MessageBuilder().setContent(inputMessage)
				: new MessageBuilder(inputMessage);

	const perkTier = await user.fetchPerkTier();

	const { last_tears_of_guthix_timestamp, last_daily_timestamp } =
		perkTier > PerkTier.One
			? await user.fetchStats()
			: { last_tears_of_guthix_timestamp: null, last_daily_timestamp: null };

	const messages: string[] = inputMessages ?? [];

	const components: ButtonBuilder[] = [];
	const embeds: EmbedBuilder[] = [];
	components.push(makeRepeatTripButton());

	const portents = await getAllPortentCharges(user);
	const itemsToAddWithCL = new Bank();
	const itemsToRemove = new Bank();
	const contentAppendices: string[] = [];
	const files: SendableFile[] = [];
	for (const effect of tripFinishEffects) {
		if (effect.requiredPerkTier && perkTier < effect.requiredPerkTier) continue;
		const start = performance.now();
		const res = await effect.fn({
			data,
			user,
			loot: loot ?? null,
			components,
			embeds,
			messages,
			portents,
			lastDailyTimestamp: last_daily_timestamp,
			lastTearsOfGuthixTimestamp: last_tears_of_guthix_timestamp,
			perkTier,
			rng: cryptoRng
		});
		if (res?.itemsToAddWithCL) itemsToAddWithCL.add(res.itemsToAddWithCL);
		if (res?.itemsToRemove) itemsToRemove.add(res.itemsToRemove);
		if (res?.contentAppendix) contentAppendices.push(res.contentAppendix);
		if (res?.files) files.push(...res.files);
		const end = performance.now();
		const duration = end - start;
		Logging.logPerf({
			text: `TripEffect.${effect.name}`,
			duration
		});
	}
	if (itemsToAddWithCL.length > 0 || itemsToRemove.length > 0) {
		await user.transactItems({ itemsToAdd: itemsToAddWithCL, collectionLog: true, itemsToRemove });
	}
	for (const file of files) message.addFile(file);

	if (contentAppendices.length > 0) {
		message.addContent(contentAppendices.join(''));
	}

	if (messages.length > 0) {
		message.addContent(`\n**Messages:** ${messages.join(', ')}`);
	}

	if (components.length > 0) {
		message.addComponents(components);
	}
	for (const embed of embeds) message.addEmbed(embed);

	message.addAllowedUserMentions([user.id]);
	if ('users' in data) {
		message.addAllowedUserMentions(data.users);
	}

	try {
		await globalClient.sendMessageOrWebhook(channelId, message);
	} catch (_err: unknown) {
		const err = _err as Error;
		const context = { channelId, username: user.logName, userId: user.id, activity: data.type };
		const msg = await resolveSendable(message);
		Logging.logError(err, { context, msg });
	}
}
