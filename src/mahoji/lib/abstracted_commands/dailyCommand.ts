import { Emoji, isWeekend, uniqueArr } from '@oldschoolgg/toolkit';

import { MessageBuilder } from '@/discord/MessageBuilder.js';
import { CONSTANTS } from '@/lib/constants.js';
import pets from '@/lib/data/pets.js';
import { getRandomTriviaQuestions } from '@/lib/roboChimp.js';
import dailyRoll from '@/lib/simulation/dailyTable.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

export async function isUsersDailyReady(
	user: MUser
): Promise<{ isReady: true } | { isReady: false; durationUntilReady: number }> {
	const stats = await user.fetchStats();
	const currentDate = Date.now();
	const lastVoteDate = Number(stats.last_daily_timestamp);
	const difference = currentDate - lastVoteDate;

	if (difference < CONSTANTS.DAILY_COOLDOWN) {
		const duration = Date.now() - (lastVoteDate + CONSTANTS.DAILY_COOLDOWN);
		return { isReady: false, durationUntilReady: duration };
	}

	return { isReady: true };
}

async function reward(rng: RNGProvider, user: MUser, triviaCorrect: boolean): Promise<MessageBuilder> {
	const member = await globalClient.fetchMainServerMember(user.id);

	const loot = dailyRoll(1, triviaCorrect);

	const bonuses = [];

	let coinsToGive = loot.amount('Coins');

	if (isWeekend()) {
		coinsToGive *= 2;
		bonuses.push(Emoji.MoneyBag);
	}

	if (member) {
		coinsToGive = Math.floor(coinsToGive * 1.5);
		bonuses.push(Emoji.OSBot);
	}

	if (user.hasMinion) {
		coinsToGive /= 1.5;
	}

	if (rng.roll(73)) {
		coinsToGive = Math.floor(coinsToGive * 1.73);
		bonuses.push(Emoji.Joy);
	}

	if (rng.roll(5000)) {
		if (rng.roll(2)) {
			bonuses.push(Emoji.Bpaptu);
		} else {
			coinsToGive += 1_000_000_000;
			bonuses.push(Emoji.Diamond);
		}
	}

	if (!triviaCorrect) {
		coinsToGive = Math.floor(coinsToGive * 0.4);
	}

	if (user.isIronman) {
		coinsToGive = 0;
	}

	loot.set('Coins', Math.floor(coinsToGive));

	const correct = triviaCorrect ? 'correct' : 'incorrect';
	const reward = triviaCorrect
		? "I've picked you some random items as a reward..."
		: "Even though you got it wrong, here's a little reward...";

	let dmStr = `${bonuses.join('')} **${Emoji.Diango} Diango says..** That's ${correct}! ${reward}\n`;

	if (triviaCorrect && rng.roll(13)) {
		const pet = rng.pick(pets);
		await user.giveBotMessagePet(pet);
		dmStr += `\n**${pet.name}** pet! ${pet.emoji ?? ''}`;
	}

	if (coinsToGive) {
		ClientSettings.updateClientGPTrackSetting('gp_daily', coinsToGive);
	}

	const { itemsAdded, previousCL } = await user.transactItems({
		collectionLog: true,
		itemsToAdd: loot
	});

	return new MessageBuilder().setContent(`${dmStr}\nYou received ${loot}`).addBankImage({
		bank: itemsAdded,
		title: `Daily Loot`,
		previousCL,
		showNewCL: true
	});
}

export async function dailyCommand(rng: RNGProvider, interaction: MInteraction, user: MUser): CommandResponse {
	const check = await isUsersDailyReady(user);
	if (!check.isReady) {
		return `**${Emoji.Diango} Diango says...** You can claim your next daily ${formatTripDuration(
			user,
			check.durationUntilReady
		)}.`;
	}

	await user.statsUpdate({
		last_daily_timestamp: Date.now()
	});

	const [question, ...fakeQuestions] = await getRandomTriviaQuestions();
	const allAnswers = uniqueArr(rng.shuffle([question, ...fakeQuestions].map(q => q.answers[0])));

	const choice = await globalClient.pickStringWithButtons({
		interaction,
		options: allAnswers.map(answer => ({ label: answer, id: answer })),
		content: `**${Emoji.Diango} Diango asks ${user.badgedUsername}...** ${question.question}`
	});
	if (!choice) return reward(rng, user, false);
	return reward(rng, user, question.answers.includes(choice.choice.label!));
}
