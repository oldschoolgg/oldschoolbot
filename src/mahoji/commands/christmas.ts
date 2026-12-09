import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	christmasDayRewards,
	christmasEventEnd,
	christmasGoalRewards,
	generateChristmasImage,
	getCachedChristmasImage,
	getChristmasSnow,
	getClaimedDaysFromLoot,
	getUserChristmas,
	getUserChristmasSnow,
	setUserChristmas,
	winterSolsticeTreePartOrder,
	winterSolsticeTreeRequirements
} from '@/lib/bso/christmas2026.js';
import storyTree from '@/lib/bso/christmas2026Story.json' with { type: 'json' };

import { ButtonBuilder, ButtonStyle, collectSingleInteraction, SpecialResponse } from '@oldschoolgg/discord';
import { getNextUTCReset, Time } from '@oldschoolgg/toolkit';
import { Bank, Items, itemID } from 'oldschooljs';

import {
	type ChristmasHead,
	chatBoxMessage,
	isAnimationFormat,
	splitChatBoxContent
} from '@/lib/canvas/chatBoxMessage.js';

async function runChristmasStory(interaction: MInteraction, user: MUser) {
	let nodeId = storyTree.start;
	const messageIdPrefix = `CHRISTMAS_STORY_${user.id}_`;
	const interactionDeadline = Date.now() + Time.Second * 45;
	let messageId: string | undefined;
	while (true) {
		const node = storyTree.nodes[nodeId as keyof typeof storyTree.nodes];
		const pages = splitChatBoxContent(node.text, node.head as ChristmasHead);
		let pageIndex = 0;
		while (true) {
			const file = await chatBoxMessage({
				head: node.head as ChristmasHead,
				content: pages[pageIndex]!,
				format: isAnimationFormat(user.user.animation_format) ? user.user.animation_format : undefined
			});
			const choices = pageIndex < pages.length - 1 ? [{ label: 'Continue', next: nodeId }] : node.choices;
			const buttons = choices.map((choice, index) =>
				new ButtonBuilder()
					.setCustomId(`${messageIdPrefix}${nodeId}_${pageIndex}_${index}`)
					.setLabel(choice.label)
					.setStyle(index === 0 ? ButtonStyle.Primary : ButtonStyle.Secondary)
			);
			if (!messageId) {
				const response = await interaction.replyWithResponse({
					content: '',
					files: [file],
					components: buttons,
					withResponse: true
				});
				messageId = response?.message_id;
			} else {
				await interaction.baseEditReply({
					content: '',
					files: [file],
					components: buttons,
					clearAttachments: true
				});
			}
			if (!choices.length || !messageId) return SpecialResponse.RespondedManually;
			const remainingTime = interactionDeadline - Date.now();
			const selected =
				remainingTime > 0
					? await collectSingleInteraction({
							interaction,
							messageId,
							channelId: interaction.channelId,
							users: [user.id],
							timeoutMs: remainingTime
						})
					: undefined;
			if (!selected) {
				await interaction.baseEditReply({ components: [] });
				return SpecialResponse.RespondedManually;
			}
			await selected.silentButtonAck();
			const parts = selected.customId?.split('_') ?? [];
			const choiceIndex = Number(parts.at(-1));
			const selectedPage = Number(parts.at(-2));
			if (selectedPage < pages.length - 1) {
				pageIndex++;
				continue;
			}
			const choice = node.choices[choiceIndex];
			if (!choice) {
				await interaction.baseEditReply({ components: [] });
				return SpecialResponse.RespondedManually;
			}
			nodeId = choice.next;
			break;
		}
	}
}

export const christmasCommand = defineCommand({
	name: 'christmas',
	description: 'Join the Christmas event, check the shared snow goal, or claim rewards.',
	flags: ['REQUIRES_LOCK'],
	options: [
		{ type: 'Subcommand', name: 'daily', description: 'Claim today’s Christmas reward.' },
		{ type: 'Subcommand', name: 'story', description: 'Hear Santa’s account of the Christmas event.' },
		{ type: 'Subcommand', name: 'goals', description: 'Check shared Christmas progress.' },
		{ type: 'Subcommand', name: 'claim', description: 'Claim unlocked Christmas rewards.' },
		{ type: 'Subcommand', name: 'assemble', description: 'Inspect the Christmas assembly.' }
	],
	run: async ({ user, interaction, options }) => {
		if (Date.now() >= christmasEventEnd) {
			const file = await chatBoxMessage({
				head: 'santa',
				content:
					'The last snowflake has settled, and the Christmas celebration has come to a close. Thank you for making this season so bright!'
			});
			return { content: '', files: [file] };
		}

		if (options.daily) {
			const settings = getUserChristmas(user);
			const claimed = settings.claimed;

			const claimedCount = getClaimedDaysFromLoot(claimed);
			if (settings.daysClaimed && settings.daysClaimed !== claimedCount) {
				Logging.logError(
					`User ${user.username} has claimed ${claimedCount} days, but their settings.daysClaimed is ${settings.daysClaimed}`,
					{ user_id: user.id, eventData: settings }
				);
			}
			if (claimedCount >= christmasDayRewards.length) return 'You have claimed all 12 Days of Christmas rewards.';
			const now = Date.now();
			const day = Math.floor(now / Time.Day);
			const nextReset =
				settings.lastClaimDay === undefined ? 0 : getNextUTCReset(settings.lastClaimDay * Time.Day, Time.Day);
			if (now < nextReset) {
				return {
					content: `You have already claimed today. Your next reward is available <t:${Math.floor(nextReset / 1000)}:R>.`
				};
			}
			const reward = christmasDayRewards[claimedCount]!;
			const quantity = reward.qty ?? 1;
			const rewardBank = new Bank().add(reward.item, quantity);
			await user.transactItems({
				itemsToAdd: rewardBank,
				collectionLog: true
			});
			claimed.add(reward.item, quantity);
			await setUserChristmas(user, {
				...settings,
				claimed,
				daysClaimed: claimedCount + 1,
				lastClaimDay: claimedCount === 0 ? undefined : day
			});
			const content = `Day ${claimedCount + 1} of 12: ${reward.message} You received ${quantity.toLocaleString()} × ${reward.item}.${claimedCount + 1 < christmasDayRewards.length ? '' : ' Merry Christmas!'}`;
			const pages = splitChatBoxContent(content, undefined, itemID(reward.item));
			const files = await Promise.all(
				pages.map(page =>
					chatBoxMessage({
						itemID: itemID(reward.item),
						content: page,
						quantity: reward.qty,
						format: isAnimationFormat(user.user.animation_format) ? user.user.animation_format : undefined
					})
				)
			);
			return { content: '', files };
		}
		if (options.story) return runChristmasStory(interaction, user);

		if (options.goals) {
			const total = await getChristmasSnow();
			const personal = getUserChristmasSnow(user);
			const finalGoal = christmasGoalRewards[christmasGoalRewards.length - 1].snow;
			const eventStory =
				total >= finalGoal
					? 'The snow wall has redirected the gale winds at the North Wind, driven it away, and relit the solstice village.'
					: `The North Wind is trying to freeze the solstice village. ${Math.max(0, finalGoal - total).toLocaleString()} snowflakes remain to build the wall and redirect the gale winds.`;
			const image = await getCachedChristmasImage();
			if (image) {
				return {
					content: `Your minion has gathered ${personal.toLocaleString()} snow. Together, we have ${total.toLocaleString()} / ${finalGoal.toLocaleString()}. ${eventStory}`,
					files: [{ name: 'christmas-goals.png', buffer: image }]
				};
			}
			await interaction.replyWithResponse({
				content:
					`Your minion has ${personal.toLocaleString()} snow; the team has ${total.toLocaleString()} gathered. ` +
					`${eventStory} I’ll bring back the festive tally shortly.\n\n❄️ **Generating image...**`
			});
			const generated = generateChristmasImage(total);
			const delay = new Promise<void>(resolve => setTimeout(resolve, 10_000));
			const [rendered] = await Promise.all([generated, delay]);
			await interaction.followUp({ files: [{ name: 'christmas-goals.png', buffer: rendered }] });
			return SpecialResponse.RespondedManually;
		}

		if (options.assemble) {
			const settings = getUserChristmas(user);
			if ((settings.daysClaimed ?? 0) < christmasDayRewards.length)
				return 'You must claim all 12 Days of Christmas rewards before assembling the Winter Solstice tree.';
			const availablePairs = winterSolsticeTreeRequirements.ornaments.choices.filter(
				choice =>
					user.bank.has(choice.item) && choice.pairsWith !== undefined && user.bank.has(choice.pairsWith)
			);
			const missingPart = winterSolsticeTreePartOrder.find(part => {
				if (part === 'ornaments' || part === 'tinsel') return availablePairs.length === 0;
				return !user.bank.has(winterSolsticeTreeRequirements[part].choices[0]!.item);
			});
			if (missingPart) {
				const requirement = winterSolsticeTreeRequirements[missingPart];
				const file = await chatBoxMessage({
					content: `Hmm, it seems to be missing something... Maybe ${requirement.referredAs}?`
				});
				return { content: '', files: [file] };
			}
			let selectedPair = availablePairs[0]!;
			if (availablePairs.length > 1) {
				const file = await chatBoxMessage({
					content:
						"Hmm... you're not sure what to do. Use the Shattered ornaments and Tangled tinsel? Or The Sparkling ornaments and Golden tinsel?"
				});
				const prompt = await interaction.replyWithResponse({
					content: '',
					files: [file],
					components: [
						new ButtonBuilder().setCustomId('tangled').setLabel('Tangled!').setStyle(ButtonStyle.Primary),
						new ButtonBuilder()
							.setCustomId('sparkling')
							.setLabel('Sparkling!')
							.setStyle(ButtonStyle.Secondary)
					],
					withResponse: true
				});
				const selected = prompt?.message_id
					? await collectSingleInteraction({
							interaction,
							messageId: prompt.message_id,
							channelId: interaction.channelId,
							users: [user.id],
							timeoutMs: Time.Second * 15
						})
					: undefined;
				if (!selected) {
					await interaction.baseEditReply({ components: [] });
					return SpecialResponse.RespondedManually;
				}
				await selected.silentButtonAck();
				await interaction.baseEditReply({ components: [] });
				selectedPair =
					selected.customId === 'tangled'
						? availablePairs.find(choice => choice.item === BSOItem.SHATTERED_ORNAMENTS)!
						: availablePairs.find(choice => choice.item === BSOItem.SPARKLING_ORNAMENTS)!;
			}
			const parts = new Bank();
			for (const part of winterSolsticeTreePartOrder) {
				if (part === 'ornaments' || part === 'tinsel') continue;
				parts.add(winterSolsticeTreeRequirements[part].choices[0]!.item);
			}
			parts.add(selectedPair.item).add(selectedPair.pairsWith!);

			const rewardItem = Items.getOrThrow(BSOItem.WINTER_SOLSTICE_TREE);
			await user.transactItems({
				itemsToRemove: parts,
				itemsToAdd: new Bank().add(rewardItem),
				collectionLog: true
			});

			const file = await chatBoxMessage({
				content: `You did it! You have finished building the ${rewardItem.name}.`,
				itemID: rewardItem.id
			});
			return { content: '', files: [file] };
		}
		if (!options.claim) return 'Choose a Christmas action.';

		const total = await getChristmasSnow();
		const personal = getUserChristmasSnow(user);
		if (personal < 1)
			return 'Finish a minion trip to join the snow drive and become eligible for the shared rewards.';
		const settings = getUserChristmas(user);
		const already = new Set((settings.claimedGoals as number[] | undefined) ?? []);
		const eligible = christmasGoalRewards.filter(
			(goal, index) =>
				total >= goal.snow &&
				!already.has(index) &&
				(goal !== christmasGoalRewards[christmasGoalRewards.length - 1] || personal >= 100)
		);
		if (!eligible.length)
			return personal < 100 && total >= christmasGoalRewards[christmasGoalRewards.length - 1].snow
				? `You have ${personal} snow. Reach 100 snow to qualify for the Christmas Mystery Box.`
				: 'No new shared Christmas rewards are unlocked for you yet.';
		const loot = new Bank();
		for (const goal of eligible) loot.add(goal.item);
		const claimedGoals = [...already, ...eligible.map(goal => christmasGoalRewards.indexOf(goal))];
		await user.transactItems({
			itemsToAdd: loot,
			collectionLog: true
		});
		await setUserChristmas(user, { ...settings, claimedGoals });
		return `Shared snow goals rewarded you with ${loot}!`;
	}
});
