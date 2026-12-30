import { calcWhatPercent, reduceNumByPercent, Time } from '@oldschoolgg/toolkit';

import type { MinigameActivityTaskOptionsWithNoChanges } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

export async function fishingTrawlerCommand(user: MUser, channelId: string) {
	if (await user.minionIsBusy()) return `${user.minionName} is busy.`;

	if (user.skillLevel('fishing') < 15) {
		return 'You need at least level 15 Fishing to do the Fishing Trawler.';
	}

	const tripsDone = await user.fetchMinigameScore('fishing_trawler');

	let tripLength = Time.Minute * 13;
	// 10% boost for 50 trips done
	const boost = Math.min(100, calcWhatPercent(tripsDone, 50)) / 10;
	tripLength = reduceNumByPercent(tripLength, boost);

	const quantity = Math.floor((await user.calcMaxTripLength('FishingTrawler')) / tripLength);
	const duration = quantity * tripLength;

	await ActivityManager.startTrip<MinigameActivityTaskOptionsWithNoChanges>({
		userID: user.id,
		channelId,
		type: 'FishingTrawler',
		minigameID: 'fishing_trawler',
		quantity,
		duration
	});

	return `${user.minionName} is now doing ${quantity}x Fishing Trawler trips, they are expected to finish ${formatTripDuration(user, duration)}.\n\n**Boosts:** ${boost}% boost for experience`;
}
