import { CHINCANNON_MESSAGES } from '@/lib/bso/bsoConstants.js';

import { bold } from '@oldschoolgg/discord';
import { Emoji, Events, formatOrdinal, isObject, Time, uniqueArr } from '@oldschoolgg/toolkit';
import { randArrItem } from 'node-rng';
import { Bank, type ItemBank, ItemGroups, resolveItems } from 'oldschooljs';

import { drawChestLootImage } from '@/lib/canvas/chestImage.js';
import { trackLoot } from '@/lib/lootTrack.js';
import { TeamLoot } from '@/lib/simulation/TeamLoot.js';
import { calcTOALoot, calculateXPFromRaid, toaOrnamentKits, toaPetTransmogItems } from '@/lib/simulation/toa.js';
import { getSuccessfulTOARaidCount, normalizeTOAUsers, type RaidLevel } from '@/lib/simulation/toaUtils.js';
import type { TOAOptions } from '@/lib/types/minions.js';
import { assert } from '@/lib/util/logError.js';

const purpleButNotAnnounced = resolveItems([
	"Elidinis' ward",
	"Osmumten's fang",
	'Lightbearer',
	'Masori mask',
	'Masori body',
	'Masori chaps'
]);

interface RaidResultUser {
	points: number;
	mUser: MUser;
	deaths: number;
	kc: number;
}

export const toaTask: MinionTask = {
	type: 'TombsOfAmascut',
	async run(data: TOAOptions, { handleTripFinish, rng }) {
		const { channelId, raidLevel, duration, leader, quantity, wipedRoom: _wipedRoom, cc: chincannonUser } = data;
		const detailedUsers = normalizeTOAUsers(data);
		const wipedRooms = Array.isArray(_wipedRoom) ? _wipedRoom : [_wipedRoom];
		assert(Array.isArray(detailedUsers[0]) && isObject(detailedUsers[0][0]), `${detailedUsers}`);
		const isSolo = detailedUsers[0].length === 1;
		const allUsers = await Promise.all(detailedUsers[0].map(async u => mUserFetch(u.id)));
		const leaderSoloUser = allUsers[0];
		const chinCannonUsed = data.cc != null;

		const previousCLs = allUsers.map(i => i.cl.clone());

		// Increment all users attempts
		await Promise.all(
			allUsers.map(i =>
				i.statsUpdate({
					toa_attempts: {
						increment: quantity
					}
				})
			)
		);

		let messages: string[] = [];

		// construct a message for the failed attempts
		let failedAttempts: number = 0;
		for (let i = 0; i < quantity; i++) {
			if (wipedRooms[i] !== null) {
				failedAttempts++;
			}
		}

		const failedAttemptsMessage: string = `Your team wiped in ${failedAttempts}/${quantity} of your Tombs of Amascut trips!`;

		if (failedAttempts > 0) {
			messages.push(failedAttemptsMessage);
		}

		// if all failed directly end here
		if (wipedRooms.every(i => i !== null)) {
			return handleTripFinish({
				user: allUsers[0],
				channelId,
				message: `${allUsers.map(i => i.toString()).join(' ')}\n${failedAttemptsMessage}`,
				data
			});
		}

		const totalLoot = new TeamLoot(ItemGroups.toaCL);

		const raidResults: Map<string, RaidResultUser> = new Map();
		for (const user of allUsers) {
			raidResults.set(user.id, {
				mUser: user,
				points: 0,
				deaths: 0,
				kc: await user.fetchMinigameScore('tombs_of_amascut')
			});
		}

		const itemsAddedTeamLoot = new TeamLoot();

		for (let x = 0; x < quantity; x++) {
			for (const { id, points, deaths } of detailedUsers[x]) {
				const currentUser = raidResults.get(id)!;
				currentUser.deaths += deaths.length;
				if (wipedRooms[x] === null) {
					currentUser.points += points;
					currentUser.kc += 1;
				}
				raidResults.set(id, currentUser);
			}
			if (wipedRooms[x] !== null) continue;
			const raidLoot = calcTOALoot({
				users: detailedUsers[x].map(i => {
					const fullUser = allUsers.find(u => u.id === i.id)!;
					return {
						id: i.id,
						points: i.points,
						cl: fullUser.cl,
						kc: raidResults.get(i.id)!.kc,
						deaths: i.deaths
					};
				}),
				raidLevel: raidLevel as RaidLevel,
				rng
			});
			for (const [userID, userLoot] of raidLoot.teamLoot.entries()) {
				totalLoot.add(userID, userLoot);
			}
			messages.push(...raidLoot.messages);
		}

		if (chinCannonUsed) {
			messages.push(`**${randArrItem(CHINCANNON_MESSAGES)}**`);
		}

		messages = uniqueArr(messages);
		const successfulRaidCount = getSuccessfulTOARaidCount({ quantity, wipedRooms });
		const minigameIncrementResult = await Promise.all(
			allUsers.map(u => u.incrementMinigameScore('tombs_of_amascut', successfulRaidCount))
		);

		let resultMessage = isSolo
			? `${leaderSoloUser}, your minion finished ${quantity === 1 ? 'a' : `${quantity}x`} Tombs of Amascut raid${
					quantity > 1 ? 's' : ''
				}! Your KC is now ${minigameIncrementResult[0].newScore}.\n`
			: `<@${leader}> Your Raid${quantity > 1 ? 's have' : ' has'} finished.\n`;

		const shouldShowImage = allUsers.length <= 3 && totalLoot.entries().every(i => i[1].length <= 6);

		for (const [userID, userData] of raidResults.entries()) {
			const { points, deaths, mUser: user } = userData;
			if (!chincannonUser) {
				await user.statsUpdate({
					total_toa_points: {
						increment: points
					}
				});
			}

			// If the user already has these in their bank they cannot get another
			for (const itemID of [...toaPetTransmogItems, ...toaOrnamentKits.map(i => i[0].id)]) {
				const fullUser = allUsers.find(u => u.id === userID)!;
				const userLoot = totalLoot.get(userID);
				if (fullUser.bank.has(itemID) && userLoot.has(itemID)) {
					totalLoot.remove(user.id, itemID, userLoot.amount(itemID));
				}
			}

			let str = 'Nothing';
			const currentStats = await user.fetchStats();
			if (!chincannonUser) {
				const { itemsAdded } = await user.transactItems({
					itemsToAdd: totalLoot.get(userID),
					collectionLog: true
				});

				itemsAddedTeamLoot.add(userID, itemsAdded);

				await user.statsUpdate({
					toa_raid_levels_bank: new Bank()
						.add(currentStats.toa_raid_levels_bank as ItemBank)
						.add(raidLevel, successfulRaidCount)
						.toJSON(),
					total_toa_duration_minutes: {
						increment: Math.floor(duration / Time.Minute)
					},
					toa_loot: new Bank(currentStats.toa_loot as ItemBank).add(totalLoot.get(userID)).toJSON()
				});

				const items = itemsAdded.items();

				const isPurple = items.some(([item]) => ItemGroups.toaPurpleItems.includes(item.id));
				if (
					items.some(
						([item]) =>
							ItemGroups.toaPurpleItems.includes(item.id) && !purpleButNotAnnounced.includes(item.id)
					)
				) {
					const itemsToAnnounce = itemsAdded.filter(item => ItemGroups.toaPurpleItems.includes(item.id));
					globalClient.emit(
						Events.ServerNotification,
						`${Emoji.Purple} ${
							user.badgedUsername
						} just received **${itemsToAnnounce}** on their ${formatOrdinal(
							minigameIncrementResult[0].newScore
						)} raid.`
					);
				}
				str = isPurple ? `${Emoji.Purple} ||${itemsAdded}||` : itemsAdded.toString();
			} else {
				await user.statsUpdate({
					toa_raid_levels_bank: new Bank()
						.add(currentStats.toa_raid_levels_bank as ItemBank)
						.add(raidLevel, successfulRaidCount)
						.toJSON(),
					total_toa_duration_minutes: {
						increment: Math.floor(duration / Time.Minute)
					}
				});

				user.statsBankUpdate('chincannon_destroyed_loot_bank', totalLoot.get(userID));
			}

			const deathStr = deaths === 0 ? '' : new Array(deaths).fill(Emoji.Skull).join(' ');
			if (!chincannonUser) {
				if (shouldShowImage) {
					resultMessage += `\n${deathStr} **${user}** ${bold(points.toLocaleString())} points`;
				} else {
					resultMessage += `\n${deathStr} **${user}** received: ${str} (${bold(
						points.toLocaleString()
					)} points)`;
				}
			}

			const xpPromises = calculateXPFromRaid({
				realDuration: duration,
				fakeDuration: data.fakeDuration,
				user,
				raidLevel,
				teamSize: detailedUsers.length,
				points: raidResults.get(user.id)!.points
			});
			const xpStrings = (await Promise.all(xpPromises)).filter(msg => msg.trim().length > 0);
			resultMessage += ` ${xpStrings.join(', ')}`;
		}

		if (messages.length > 0) {
			resultMessage += `\n\n${messages.join('\n')}`;
		}

		if (!chincannonUser) {
			await ClientSettings.updateBankSetting('toa_loot', totalLoot.totalLoot());
		}
		await trackLoot({
			totalLoot: totalLoot.totalLoot(),
			id: 'tombs_of_amascut',
			type: 'Minigame',
			changeType: 'loot',
			duration,
			kc: successfulRaidCount,
			users: allUsers.map(i => ({
				id: i.id,
				duration,
				loot: itemsAddedTeamLoot.get(i.id)
			}))
		});

		function makeCustomTexts(userID: string) {
			const user = raidResults.get(userID)!;
			return [
				{
					text: `${user.points.toLocaleString()} points`,
					x: 149,
					y: 150
				},
				{
					text: `${user.deaths} deaths`,
					x: 149,
					y: 165
				}
			];
		}

		if (isSolo) {
			const image = shouldShowImage
				? await drawChestLootImage({
						entries: [
							{
								loot: itemsAddedTeamLoot.totalLoot(),
								user: allUsers[0],
								previousCL: previousCLs[0],
								customTexts: makeCustomTexts(leaderSoloUser.id)
							}
						],
						type: 'Tombs of Amascut'
					})
				: undefined;
			return handleTripFinish({
				user: allUsers[0],
				channelId,
				message: { content: resultMessage, files: [image] },
				data,
				loot: itemsAddedTeamLoot.totalLoot()
			});
		}

		const img = shouldShowImage
			? await drawChestLootImage({
					entries: allUsers.map((u, index) => ({
						loot: itemsAddedTeamLoot.get(u.id),
						user: u,
						previousCL: previousCLs[index],
						customTexts: makeCustomTexts(u.id)
					})),
					type: 'Tombs of Amascut'
				})
			: undefined;

		return handleTripFinish({
			user: allUsers[0],
			channelId,
			message: { content: resultMessage, files: [img] },
			data
		});
	}
};
