/**
 * Maths lesson!
 * Samples how many times an event happens consecutively before it runs out
 * Examples: How many Cactus spines can you pluck before it runs out?
 *
 * Heavy math jargon ahead:
 * If each independent roll has event probability p, then P(N >= k) = p^k.
 * Let U be uniform on [0, 1). Solving U = p^k gives k = ln(U) / ln(p).
 * Since 1 - U is also uniform, floor(ln(1 - U) / ln(p)) samples the integer
 * streak length directly. This is the geometric distribution without looping
 * once per event, so rare stopping rolls cannot trap the caller in a long loop.
 */
export function sampleConsecutiveEvents(eventChance: number, rng: RNGProvider, log: boolean = false): number {
	const probability = Math.min(1, Math.max(0, eventChance));
	let randomValue: number | undefined;
	let count: number;

	if (probability === 1) {
		count = Number.POSITIVE_INFINITY;
	} else if (probability === 0) {
		count = 0;
	} else {
		randomValue = rng.randFloat(0, 1);
		count = Math.floor(Math.log(Math.max(Number.EPSILON, 1 - randomValue)) / Math.log(probability));
	}

	if (log) {
		Logging.logDebug(
			`sampleConsecutiveEvents(${JSON.stringify({ eventChance, probability, log, randomValue, epsilonFloor: Number.EPSILON, count })})`
		);
	}
	return count;
}

/** Samples the number of failed attempts before a success chance expressed as a percentage. */
export function sampleFailedAttempts(chanceOfSuccess: number, rng: RNGProvider, log: boolean = false): number {
	const successChance = Math.min(100, Math.max(0, chanceOfSuccess));
	const failedAttempts = sampleConsecutiveEvents(1 - successChance / 100, rng, log);
	if (log) {
		Logging.logDebug(`sampleFailedAttempts(${JSON.stringify({ chanceOfSuccess, successChance, failedAttempts })})`);
	}
	return failedAttempts;
}
