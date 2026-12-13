import { ButtonBuilder, ButtonStyle, collectSingleInteraction, SpecialResponse } from '@oldschoolgg/discord';
import { Emoji, Events, sleep } from '@oldschoolgg/toolkit';
import { Bank, toKMB } from 'oldschooljs';

import { BOT_TYPE } from '@/lib/constants.js';
import { MUserClass } from '@/lib/user/MUser.js';
import { mahojiParseNumber } from '@/mahoji/mahojiSettings.js';

async function checkBal(user: MUser, amount: number) {
	return user.GP >= amount;
}

async function handleFinishUpdates({
	guildId,
	winner,
	loser,
	amount
}: {
	guildId: string | null;
	amount: number;
	winner: MUser;
	loser: MUser;
}) {
	const taxRate = BOT_TYPE === 'OSB' ? 0.95 : 1;
	const winningAmount = amount * 2;
	const tax = winningAmount - Math.floor(winningAmount * taxRate);
	const dividedAmount = tax / 1_000_000;
	await Promise.all([
		loser.statsUpdate({
			duel_losses: {
				increment: 1
			}
		}),
		winner.statsUpdate({
			duel_wins: {
				increment: 1
			}
		}),
		ClientSettings.updateClientGPTrackSetting(
			'economyStats_duelTaxBank',
			Math.floor(Math.round(dividedAmount * 100) / 100)
		)
	]);

	const amountGPWinnerReceives = winningAmount - tax;

	const loot = new Bank().add('Coins', amountGPWinnerReceives);
	await winner.addItemsToBank({ items: loot, collectionLog: false });

	await prisma.economyTransaction.create({
		data: {
			guild_id: guildId ? BigInt(guildId) : null,
			sender: BigInt(loser.id),
			recipient: BigInt(winner.id),
			items_sent: new Bank().add('Coins').toJSON(),
			type: 'duel'
		}
	});
	return {
		amountGPWinnerReceives,
		taxPaid: tax
	};
}

export async function duelCommand(
	rng: RNGProvider,
	user: MUser,
	interaction: MInteraction,
	duelUser: MUser,
	targetAPIUser: MahojiUserOption,
	duelAmount?: string
) {
	const duelSourceUser = user;
	const duelTargetUser = duelUser;

	const amount = mahojiParseNumber({ input: duelAmount, min: 1, max: 500_000_000_000 });
	if (!amount) {
		const winner = Math.random() >= 0.5 ? duelSourceUser : duelTargetUser;
		return `${winner} won the duel against ${
			winner.id === duelSourceUser.id ? duelTargetUser : duelSourceUser
		} with ${Math.floor(Math.random() * 30 + 1)} HP remaining.`;
	}

	if (duelSourceUser.isIronman) return "You can't duel someone as an ironman.";
	if (duelTargetUser.isIronman) return "You can't duel someone who is an ironman.";
	if (duelSourceUser.id === duelTargetUser.id) return 'You cant duel yourself.';
	if (!(duelTargetUser instanceof MUserClass)) return "You didn't mention a user to duel.";
	await interaction.defer();
	if (await duelTargetUser.isBlacklisted()) return 'Target user is blacklisted.';
	if (targetAPIUser.user.bot) return 'You cant duel a bot.';

	if (!(await checkBal(duelSourceUser, amount))) {
		return 'You dont have have enough GP to duel that much.';
	}

	if (!(await checkBal(duelTargetUser, amount))) {
		return "That person doesn't have enough GP to duel that much.";
	}

	// The question goes first, without a ping: Discord only notifies the newest message in a burst from the same webhook.
	await interaction.followUp({
		content: `${duelTargetUser.username}, you're been challenged to a duel for ${toKMB(amount)}?`
	});

	// Send a separate message with the actual ping for the target user - this ensures notification
	// The buttons will be on a followUp to this, but buttons don't need to be on the pinging message
	const challengeMsg = await globalClient.sendMessage(interaction.channelId, {
		content: `${duelTargetUser.mention} you've been challenged to a duel for ${toKMB(amount)} GP!`,
		allowedMentions: { users: [duelTargetUser.id] }
	});

	// Confirmation message with buttons - reply to the challenge message
	const confirmation = await interaction.followUp({
		content: `${duelTargetUser.badgedUsername}, do you accept this duel?\nYou have 15 seconds to confirm.`,
		components: [
			new ButtonBuilder().setCustomId('DUEL_CONFIRM').setLabel('Confirm').setStyle(ButtonStyle.Primary),
			new ButtonBuilder().setCustomId('DUEL_CANCEL').setLabel('Cancel').setStyle(ButtonStyle.Secondary)
		],
		messageReference: { messageId: challengeMsg.id }
	});

	const clicked = await collectSingleInteraction({
		interaction,
		messageId: confirmation.id,
		channelId: interaction.channelId,
		users: [duelTargetUser.id],
		timeoutMs: 15_000
	});

	if (!clicked || clicked.customId !== 'DUEL_CONFIRM') {
		await interaction
			.editFollowUp(confirmation.id, {
				content: clicked ? 'The duel was cancelled.' : 'You ran out of time to confirm.',
				components: []
			})
			.catch(() => null);
		return SpecialResponse.RespondedManually;
	}
	const [sourceUserUsername, targetUserUsername] = await Cache.getBadgedUsernames([
		duelSourceUser.id,
		duelTargetUser.id
	]);

	await duelSourceUser.sync();
	await duelTargetUser.sync();
	if (!(await checkBal(duelSourceUser, amount)) || !(await checkBal(duelTargetUser, amount))) {
		return 'User appears to be less wealthy than expected (they lost some money before accepting...).';
	}

	const cost = new Bank().add('Coins', amount);
	await Promise.all([duelSourceUser.removeItemsFromBank(cost), duelTargetUser.removeItemsFromBank(cost)]);

	try {
		// Standalone messages: never edit/reply to the confirmation (buttons) message.
		await interaction.followUp({
			content: `${targetUserUsername} accepted the duel. You both enter the duel arena...`
		});
		await sleep(2000);

		await interaction.followUp({
			content: `${sourceUserUsername} and ${targetUserUsername} begin fighting...`
		});
		await sleep(2000);

		await interaction.followUp({ content: 'The fight is almost over...' });
		await sleep(2000);
	} catch (err) {
		Logging.logError({
			err: err,
			message: `Error during duel interaction replies between ${duelSourceUser.id} and ${duelTargetUser.id}, continuing`
		});
	}

	const [winner, loser] = rng.shuffle([duelSourceUser, duelTargetUser]);
	const { amountGPWinnerReceives, taxPaid } = await handleFinishUpdates({
		winner,
		loser,
		guildId: interaction.guildId ?? null,
		amount
	});

	if (amount >= 1_000_000_000) {
		globalClient.emit(
			Events.ServerNotification,
			`${Emoji.MoneyBag} **${winner.badgedUsername}** just won a **${toKMB(
				amount
			)}** GP duel against ${loser.badgedUsername}.`
		);
	}

	globalClient.emit(
		Events.EconomyLog,
		`${winner.mention} won ${amountGPWinnerReceives} GP in a duel with ${loser.mention}.`
	);

	await globalClient.sendMessage(interaction.channelId, {
		content: `Congratulations ${winner.mention}! You won ${toKMB(amountGPWinnerReceives)}, and paid ${toKMB(taxPaid)} tax.`,
		allowedMentions: { users: [winner.id, loser.id] }
	});
	return SpecialResponse.RespondedManually;
}
