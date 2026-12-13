import { spawnLampIsReady } from '@/lib/bso/commands/spawnBoxLampCommand.js';
import { ItemContracts, resetBrokenContracts } from '@/lib/bso/itemContracts.js';
import { getUsersFishingContestDetails } from '@/lib/bso/minigames/fishingContest.js';
import { shortTameTripDesc, tameLastFinishedActivity } from '@/lib/bso/tames/tameUtil.js';

import { ButtonBuilder, ButtonStyle } from '@oldschoolgg/discord';
import { stripNonAlphanumeric, toTitleCase } from '@oldschoolgg/toolkit';

import { ClueTiers } from '@/lib/clues/clueTiers.js';
import { BitField, PerkTier } from '@/lib/constants.js';
import { EmojiId } from '@/lib/data/emojis.js';
import { InteractionID } from '@/lib/InteractionID.js';
import { minionBuyButton } from '@/lib/sharedComponents.js';
import {
	makeAutoContractButton,
	makeAutoSlayButton,
	makeBirdHouseTripButton,
	makeClaimDailyButton,
	makeCollectAllCampsButton,
	makeFishingContestButton,
	makeosbBsoLeaguesButton,
	makeSendICButton,
	makeSpawnLampButton
} from '@/lib/util/interactions.js';
import { minionStatus } from '@/lib/util/minionStatus.js';
import { makeRepeatTripButtons } from '@/lib/util/repeatStoredTrip.js';
import { isUsersDailyReady } from '@/mahoji/lib/abstracted_commands/dailyCommand.js';
import { canRunAutoContract } from '@/mahoji/lib/abstracted_commands/farmingContractCommand.js';
import { hasCampsReadyToCollect } from '@/mahoji/lib/abstracted_commands/islandCommand.js';

async function fetchFavoriteGearPresets(userID: string) {
	const pinnedPresets = await prisma.gearPreset.findMany({
		where: { user_id: userID, pinned_setup: { not: null } },
		orderBy: { times_equipped: 'desc' },
		take: 5
	});

	if (pinnedPresets.length === 0) return [];

	return pinnedPresets.map(i =>
		new ButtonBuilder()
			.setStyle(ButtonStyle.Secondary)
			.setCustomId(`GPE_${i.pinned_setup}_${stripNonAlphanumeric(i.name)}`)
			.setLabel(`Equip '${toTitleCase(i.name).replace(/_/g, ' ')}' to ${i.pinned_setup}`)
			.setEmoji({ id: EmojiId.Gear })
	);
}

async function fetchPinnedTrips(userID: string) {
	const pinnedPresets = await prisma.pinnedTrip.findMany({
		where: { user_id: userID },
		take: 5
	});

	if (pinnedPresets.length === 0) return [];

	return pinnedPresets.map(i =>
		new ButtonBuilder()
			.setStyle(ButtonStyle.Secondary)
			.setCustomId(`PTR_${i.id}`)
			.setLabel(`Repeat ${i.custom_name ?? i.activity_type}`)
			.setEmoji(i.emoji_id ? { id: i.emoji_id } : { name: '🔁' })
	);
}

export async function minionStatusCommand(
	user: MUser,
	channelId: string
): Promise<Required<Pick<BaseSendableMessage, 'content' | 'components'>>> {
	const perkTier = await user.fetchPerkTier();

	const currentActivity = await ActivityManager.getActivityOfUser(user.id);
	const minionIsBusy = Boolean(currentActivity);
	const birdhouseDetails = minionIsBusy ? { isReady: false } : user.fetchBirdhouseData();
	const [roboChimpUser, gearPresetButtons, pinnedTripButtons, fishingResult, dailyIsReady] = await Promise.all([
		Cache.getRoboChimpUser(user.id),
		minionIsBusy ? [] : fetchFavoriteGearPresets(user.id),
		minionIsBusy ? [] : fetchPinnedTrips(user.id),
		getUsersFishingContestDetails(user),
		isUsersDailyReady(user)
	]);

	if (!user.hasMinion) {
		return {
			content:
				"You haven't bought a minion yet! Click the button below to buy a minion and start playing the bot.",
			components: [minionBuyButton]
		};
	}

	const status = minionStatus(user, currentActivity);
	const buttons: ButtonBuilder[] = [];

	if (
		perkTier >= PerkTier.Four &&
		fishingResult.catchesFromToday.length === 0 &&
		!user.minionIsBusy &&
		['Contest rod', "Beginner's tackle box"].every(i => user.hasEquippedOrInBank(i))
	) {
		buttons.push(makeFishingContestButton());
	}

	if (dailyIsReady.isReady && !user.bitfield.includes(BitField.DisableDailyButton)) {
		buttons.push(makeClaimDailyButton());
	}

	if (minionIsBusy) {
		buttons.push(
			new ButtonBuilder()
				.setCustomId('CANCEL_TRIP')
				.setLabel('Cancel Trip')
				.setEmoji({ id: EmojiId.Minion })
				.setStyle(ButtonStyle.Secondary)
		);
	}

	if (!minionIsBusy && !user.bitfield.includes(BitField.DisableAutoSlayButton)) {
		buttons.push(makeAutoSlayButton());
	}

	buttons.push(
		new ButtonBuilder()
			.setCustomId('CHECK_PATCHES')
			.setLabel('Check Patches')
			.setEmoji({ id: EmojiId.Farming })
			.setStyle(ButtonStyle.Secondary)
	);

	if (hasCampsReadyToCollect(user)) {
		buttons.push(makeCollectAllCampsButton());
	}

	if (!minionIsBusy && birdhouseDetails.isReady && !user.bitfield.includes(BitField.DisableBirdhouseRunButton)) {
		buttons.push(makeBirdHouseTripButton());
	}

	if (
		!minionIsBusy &&
		(await canRunAutoContract(user)) &&
		!user.bitfield.includes(BitField.DisableAutoFarmContractButton)
	) {
		buttons.push(makeAutoContractButton());
	}

	if (!minionIsBusy) {
		const repeatButtons = await makeRepeatTripButtons(user);
		buttons.push(...repeatButtons);
	}

	const { bank } = user;

	if (!minionIsBusy && !user.bitfield.includes(BitField.DisableClueButtons)) {
		for (const tier of ClueTiers.filter(t => bank.has(t.scrollID))
			.reverse()
			.slice(0, 3)) {
			buttons.push(
				new ButtonBuilder()
					.setCustomId(`DO_${tier.name.toUpperCase()}_CLUE`)
					.setLabel(`Do ${tier.name} Clue`)
					.setEmoji({ id: EmojiId.ClueScroll })
					.setStyle(ButtonStyle.Secondary)
			);
		}
	}

	if (perkTier >= PerkTier.Two) {
		const { tame, species, activity } = await user.getTame();
		if (tame && !activity) {
			const lastTameAct = await tameLastFinishedActivity(user);
			const description = lastTameAct ? shortTameTripDesc(lastTameAct) : undefined;
			if (description && species) {
				buttons.push(
					new ButtonBuilder()
						.setCustomId(InteractionID.Commands.RepeatTameTrip)
						.setLabel(`Repeat ${description}`)
						.setEmoji({ id: species.emojiID })
						.setStyle(ButtonStyle.Secondary)
				);
			}
		}
	}

	const [spawnLampReady] = await spawnLampIsReady(user, channelId);
	if (spawnLampReady) {
		buttons.push(makeSpawnLampButton());
	}

	const icDetails = ItemContracts.getItemContractDetails(user);
	if (icDetails !== null) {
		if (perkTier >= PerkTier.Two && icDetails.currentItem && icDetails.owns) {
			buttons.push(makeSendICButton(icDetails.currentItem.name));
		}
	} else {
		await resetBrokenContracts(user);
		buttons.push(
			new ButtonBuilder()
				.setCustomId('IC_DETAILS')
				.setLabel('Broken IC Reset')
				.setEmoji({ name: '🚨' })
				.setStyle(ButtonStyle.Secondary)
				.setDisabled(true)
		);
	}

	if (roboChimpUser.leagues_points_total === 0) {
		buttons.push(makeosbBsoLeaguesButton());
	}

	if (gearPresetButtons.length > 0) {
		buttons.push(...gearPresetButtons);
	}
	if (pinnedTripButtons.length > 0) {
		buttons.push(...pinnedTripButtons);
	}

	return {
		content: status ?? '',
		components: buttons
	};
}
