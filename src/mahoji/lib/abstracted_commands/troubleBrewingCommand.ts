import { Time } from '@oldschoolgg/toolkit';

import type { MinigameActivityTaskOptionsWithNoChanges } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

export async function troubleBrewingStartCommand(user: MUser, channelId: string) {
	if (await user.minionIsBusy()) return `${user.minionName} is busy.`;

	const timePerGame = Time.Minute * 20;
	const maxTripLength = await user.calcMaxTripLength('TroubleBrewing');
	const quantity = Math.floor(maxTripLength / timePerGame);
	const duration = quantity * timePerGame;

	await ActivityManager.startTrip<MinigameActivityTaskOptionsWithNoChanges>({
		quantity,
		userID: user.id,
		duration,
		type: 'TroubleBrewing',
		channelId,
		minigameID: 'trouble_brewing'
	});

	return `${user.minionName} is now doing ${quantity}x games of Trouble Brewing! They are expected to finish ${formatTripDuration(user, duration)}.`;
}
