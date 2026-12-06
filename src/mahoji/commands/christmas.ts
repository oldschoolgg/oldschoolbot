import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	christmasDayRewards,
	christmasGoalRewards,
	generateChristmasImage,
	getCachedChristmasImage,
	getChristmasSnow,
	getUserChristmas,
	getUserChristmasSnow,
	setUserChristmas
} from '@/lib/bso/christmas2026.js';
import storyTree from '@/lib/bso/christmas2026Story.json' with { type: 'json' };

import { ButtonBuilder, ButtonStyle, collectSingleInteraction, SpecialResponse } from '@oldschoolgg/discord';
import { getNextUTCReset, Time } from '@oldschoolgg/toolkit';
import { Bank, Items, itemID } from 'oldschooljs';

import { type ChristmasHead, chatBoxMessage, isAnimationFormat } from '@/lib/canvas/chatBoxMessage.js';

async function runChristmasStory(interaction: MInteraction, user: MUser) {
	let nodeId = storyTree.start;
	const messageIdPrefix = `CHRISTMAS_STORY_${user.id}_`;
	const interactionDeadline = Date.now() + Time.Second * 45;
	let messageId: string | undefined;
	while (true) {
		const node = storyTree.nodes[nodeId as keyof typeof storyTree.nodes];
		const file = await chatBoxMessage({
			head: node.head as ChristmasHead,
			content: node.text,
			format: isAnimationFormat(user.user.animation_format) ? user.user.animation_format : undefined
		});
		const buttons = node.choices.map((choice, index) =>
			new ButtonBuilder()
				.setCustomId(`${messageIdPrefix}${nodeId}_${index}`)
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
		if (!node.choices.length || !messageId) return SpecialResponse.RespondedManually;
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
			const leaveChoice = node.choices.find(choice =>
				/\b(no|cancel|leave|quit|sorry|on your own)\b/i.test(choice.label)
			);
			if (leaveChoice) {
				nodeId = leaveChoice.next;
				continue;
			}
			await interaction.baseEditReply({ components: [] });
			return SpecialResponse.RespondedManually;
		}
		await selected.silentButtonAck();
		const choiceIndex = Number(selected.customId?.split('_').at(-1));
		const choice = node.choices[choiceIndex];
		if (!choice) {
			await interaction.baseEditReply({ components: [] });
			return SpecialResponse.RespondedManually;
		}
		nodeId = choice.next;
	}
}

const treeParts = [
	BSOItem.CHRISTMAS_TREE_STAND,
	BSOItem.CHRISTMAS_TREE_BASE,
	BSOItem.CHRISTMAS_TREE,
	BSOItem.SHATTERED_ORNAMENTS,
	BSOItem.TANGLED_TINSEL,
	BSOItem.CHRISTMAS_TREE_STAR
];
const niceTeaser =
	'Santa considers dedicated players “Nice” this year. Confirmed 100% second-hand from a real elf fanatic... well, his hair dryer... actually, the hair dryer’s mum. It was five o’clock somewhere, if you know what I mean....';

export const christmasCommand = defineCommand({
	name: 'christmas',
	description: 'Join the Christmas event, check the shared snow goal, or claim rewards.',
	flags: ['REQUIRES_LOCK'],
	options: [
		{
			type: 'String',
			name: 'action',
			description: 'What would you like to do?',
			required: false,
			choices: ['daily', 'story', 'goals', 'claim', 'assemble'].map(action => ({
				name: action,
				value: action
			}))
		}
	],
	run: async ({ user, interaction, options }) => {
		const action = options.action ?? 'daily';
		if (action === 'daily' || action === 'day') {
			const settings = getUserChristmas(user);
			const claimed = settings.claimed!;
			const claimedCount =
				settings.daysClaimed ?? Object.values(claimed.toJSON()).reduce((sum, qty) => sum + qty, 0);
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
			const file = await chatBoxMessage({
				itemID: itemID(reward.item),
				content: `Day ${claimedCount + 1} of 12: ${reward.message} You received ${quantity.toLocaleString()} × ${reward.item}.${claimedCount + 1 < christmasDayRewards.length ? '' : ' Merry Christmas!'}`,
				quantity: reward.qty,
				format: isAnimationFormat(user.user.animation_format) ? user.user.animation_format : undefined
			});
			return { content: '', files: [file] };
		}
		if (action === 'story') return runChristmasStory(interaction, user);

		if (action === 'goals') {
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
					content: `Your minion has gathered ${personal.toLocaleString()} snow. Together, we have ${total.toLocaleString()} / ${finalGoal.toLocaleString()}. ${eventStory}\n\n${niceTeaser}`,
					files: [{ name: 'christmas-goals.png', buffer: image }]
				};
			}
			await interaction.replyWithResponse({
				content:
					`Your minion has ${personal.toLocaleString()} snow; the team has ${total.toLocaleString()} gathered. ` +
					`${eventStory} I’ll bring back the festive tally shortly.\n\n` +
					`${niceTeaser}\n\n❄️ **Generating image.....** Oooh are you excited??? 🎄`
			});
			const generated = generateChristmasImage(total);
			const delay = new Promise<void>(resolve => setTimeout(resolve, 10_000));
			const [rendered] = await Promise.all([generated, delay]);
			await interaction.followUp({ files: [{ name: 'christmas-goals.png', buffer: rendered }] });
			return SpecialResponse.RespondedManually;
		}

		if (action === 'assemble') {
			const bank = new Bank(user.bank);
			const missing = treeParts.filter(id => bank.amount(id) < 1);
			if (missing.length)
				return `The finished tree needs every piece: ${missing.map(id => Items.getOrThrow(id).name).join(', ')}.`;
			const materials = new Bank();
			for (const id of treeParts) materials.add(id);
			await user.transactItems({
				itemsToRemove: materials,
				itemsToAdd: new Bank().add(BSOItem.FINISHED_CHRISTMAS_TREE),
				collectionLog: true
			});
			return 'You fit the stand, base, evergreen, shattered ornaments, tangled tinsel, and star together into a finished Christmas tree.';
		}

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
