import { Time } from '@oldschoolgg/toolkit';

import { sampleFailedAttempts } from '@/lib/skilling/functions/geometricRoll.js';
import type { Ore } from '@/lib/skilling/types.js';

interface MiningTimeOptions {
	hasGlory: boolean;
	maxTripLength: number;
	quantity: number | undefined;
	ore: Ore;
	ticksBetweenRolls: number;
	glovesRate: number;
	armourEffect: number;
	miningCapeEffect: number;
	powermining: boolean;
	goldSilverBoost: boolean;
	miningLvl: number;
	passedDuration?: number;
	hasKaramjaMedium: boolean;
	rng: RNGProvider;
}

export function determineMiningTime({
	quantity,
	ore,
	ticksBetweenRolls,
	glovesRate,
	armourEffect,
	miningCapeEffect,
	powermining,
	goldSilverBoost,
	miningLvl,
	passedDuration,
	hasGlory,
	maxTripLength,
	hasKaramjaMedium,
	rng
}: MiningTimeOptions): [number, number] {
	let { intercept } = ore;
	if (ore.name === 'Gem rock' && hasGlory) {
		intercept *= 3;
		if (hasKaramjaMedium) {
			intercept *= 1.5;
		}
	}
	let timeElapsed = 0;

	const bankTime = goldSilverBoost ? ore.bankingTime / 3.3 : ore.bankingTime;
	const chanceOfSuccess = ore.slope * miningLvl + intercept;

	let effectiveTicksBetween = ticksBetweenRolls;
	let respawnTimeOrPick = ticksBetweenRolls > ore.respawnTime ? ticksBetweenRolls : ore.respawnTime;
	if (powermining && ore.name === 'Daeyalt essence rock') {
		effectiveTicksBetween /= 1.7;
		respawnTimeOrPick =
			effectiveTicksBetween > ore.respawnTime / 1.7 ? effectiveTicksBetween : ore.respawnTime / 1.7;
	}

	let newQuantity = 0;

	if (!passedDuration) {
		passedDuration = 0;
	}

	let userMaxTripTicks = (maxTripLength - passedDuration) / (Time.Second * 0.6);

	if (ore.name === 'Daeyalt essence rock') {
		if (!powermining) {
			userMaxTripTicks *= 2;
		}
	} else if (ore.name === 'Amethyst') {
		userMaxTripTicks *= 1.5;
	}

	while (timeElapsed < userMaxTripTicks) {
		const failedAttempts = sampleFailedAttempts(chanceOfSuccess, rng);
		if (!Number.isFinite(failedAttempts)) break;
		timeElapsed += failedAttempts * effectiveTicksBetween;
		if (!rng.percentChance(glovesRate)) {
			timeElapsed += respawnTimeOrPick;
		}
		newQuantity++;
		if (rng.percentChance(miningCapeEffect)) {
			newQuantity++;
		}
		if (rng.percentChance(armourEffect)) {
			newQuantity++;
		}
		// Add 28th of banking time every quantity
		if (!powermining) {
			timeElapsed += bankTime / 28;
		}
		if (quantity && newQuantity >= quantity) {
			break;
		}
	}
	return [timeElapsed * 0.6 * Time.Second, newQuantity];
}
