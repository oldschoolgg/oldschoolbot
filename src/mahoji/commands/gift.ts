import { SpecialResponse } from '@oldschoolgg/discord';
import { miniID, truncateString } from '@oldschoolgg/toolkit';
import { Bank, type ItemBank } from 'oldschooljs';

import { GiftBoxStatus } from '@/prisma/main.js';
import { BOT_TYPE } from '@/lib/constants.js';
import itemIsTradeable from '@/lib/util/itemIsTradeable.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';
import { parseBank } from '@/lib/util/parseStringBank.js';
import { containsBlacklistedWord, isValidNickname } from '@/lib/util/smallUtils.js';

export const giftCommand = defineCommand({
	name: 'gift',
	flags: ['REQUIRES_LOCK'],
	description: 'Create gifts for other users, or open one you received.',
	options: [
		{
			type: 'Subcommand',
			name: 'open',
			description: 'Open one of the gifts you have.',
			options: [
				{
					type: 'String',
					name: 'gift',
					description: 'The gift to open.',
					required: true,
					autocomplete: async ({ value, userId }: StringAutoComplete) => {
						const gifts = await prisma.giftBox.findMany({
							where: {
								owner_id: userId,
								status: GiftBoxStatus.Sent
							}
						});
						return gifts
							.filter(g => {
								if (!value) return true;
								const str = g.name ?? g.id;
								return str.toLowerCase().includes(value.toLowerCase());
							})
							.map(g => ({ name: g.name ? `${g.name} (${g.id})` : g.id, value: g.id }));
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'list',
			description: 'List the boxes you have.',
			options: []
		},
		{
			type: 'Subcommand',
			name: 'create',
			description: 'Create a gift.',
			options: [
				{
					type: 'String',
					name: 'items',
					description: 'The items to put in this gift.',
					required: true
				},
				{
					type: 'String',
					name: 'name',
					description: 'A name for your gift (optional).',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'send',
			description: 'Send someone a gift.',
			options: [
				{
					type: 'String',
					name: 'gift',
					description: 'The gift to send.',
					required: true,
					autocomplete: async ({ value, userId }: StringAutoComplete) => {
						const gifts = await prisma.giftBox.findMany({
							where: {
								creator_id: userId,
								status: GiftBoxStatus.Created
							}
						});
						return gifts
							.filter(g => {
								if (!value) return true;
								const str = g.name ?? g.id;
								return str.toLowerCase().includes(value.toLowerCase());
							})
							.map(g => ({ name: g.name ? `${g.name} (${g.id})` : g.id, value: g.id }));
					}
				},
				{
					type: 'User',
					name: 'user',
					description: 'The user to send it to.',
					required: true
				}
			]
		}
	],
	run: async ({ options, user, interaction }) => {
		if (user.isIronman) {
			return 'Ironmen cannot use this command.';
		}

		if (options.list) {
			const giftsCreatedNotSent = await prisma.giftBox.findMany({
				where: {
					creator_id: user.id,
					status: GiftBoxStatus.Created
				}
			});

			const giftsOwnedButNotOpened = await prisma.giftBox.findMany({
				where: {
					owner_id: user.id,
					status: GiftBoxStatus.Sent
				}
			});

			return `**Gifts You Haven't Sent Yet:**
${giftsCreatedNotSent.map(g => `${g.name ? `${g.name} (${g.id})` : g.id}: ${new Bank(g.items as ItemBank)}`).join('\n')}

**Gifts You Haven't Opened Yet:**
${truncateString(giftsOwnedButNotOpened.map(g => `${g.name ? `${g.name} (${g.id})` : g.id}`).join('\n'), 1000)}`;
		}

		if (options.open) {
			const gift = await prisma.giftBox.findFirst({
				where: {
					id: options.open.gift,
					owner_id: user.id,
					status: GiftBoxStatus.Sent
				}
			});
			if (!gift) {
				return 'Invalid gift box.';
			}
			const loot = new Bank(gift.items as ItemBank);
			await prisma.giftBox.update({
				where: {
					id: gift.id
				},
				data: {
					status: GiftBoxStatus.Opened
				}
			});
			await user.addItemsToBank({
				items: loot,
				collectionLog: false
			});
			const image = await makeBankImage({
				bank: loot,
				title: gift.name ?? 'Gift Box',
				background: 33
			});
			return {
				content: 'You opened the gift box!',
				files: [image]
			};
		}

		if (options.create) {
			if (
				options.create.name &&
				(!isValidNickname(options.create.name) || containsBlacklistedWord(options.create.name))
			) {
				return 'That name cannot be used for your gift box; no special characters, less than 30 characters and no inappropriate words.';
			}
			const items = parseBank({
				inputBank: user.bankWithGP,
				inputStr: options.create.items,
				maxSize: 30
			});

			if (items.length === 0 || items.length > 20) {
				return 'You must provide at least one item, and no more than 20.';
			}

			for (const [item] of items.items()) {
				if (BOT_TYPE === 'OSB') {
					if (!itemIsTradeable(item.id, true)) {
						return `You cannot put ${item.name} in a gift box.`;
					}
				}
			}

			if (!user.bankWithGP.has(items)) {
				return 'You do not have the required items to create this gift box.';
			}

			await interaction.confirmation(
				`Are you sure you want to create this gift box? You will **lose these items**, and you **cannot get the items back**!

${items}`
			);

			await user.removeItemsFromBank(items);
			const gift = await prisma.giftBox.create({
				data: {
					id: miniID(5),
					creator_id: user.id,
					items: items.toJSON(),
					name: options.create.name,
					status: GiftBoxStatus.Created
				}
			});

			return `You wrapped up your items into a gift box! You can send it to someone with ${globalClient.mentionCommand(
				'gift',
				'send'
			)}. This gift box has an id of ${gift.id}${gift.name ? `, and is called \`${gift.name}\`` : ''}.`;
		}

		if (options.send) {
			if (!options.send.gift) {
				return 'You must provide a gift box to send.';
			}
			if (!options.send.user || options.send.user.user.id === user.id || options.send.user.user.bot) {
				return 'You must provide a valid user to send the gift box to.';
			}
			const recipient = await mUserFetch(options.send.user.user.id);
			if (recipient.isIronman || (await recipient.isBlacklisted())) {
				return 'This person cannot receive gift boxes.';
			}
			const giftBox = await prisma.giftBox.findFirst({
				where: {
					id: options.send.gift,
					creator_id: user.id,
					status: GiftBoxStatus.Created
				}
			});
			if (!giftBox || giftBox.status !== GiftBoxStatus.Created) {
				return 'Invalid gift box.';
			}

			await interaction.confirmation(
				`Are you sure you want to send this gift box (${giftBox.id}) to ${recipient.badgedUsername}? You cannot get it back.`
			);
			await prisma.giftBox.update({
				where: {
					id: giftBox.id
				},
				data: {
					owner_id: recipient.id,
					status: GiftBoxStatus.Sent
				}
			});
			await prisma.economyTransaction.create({
				data: {
					guild_id: interaction.guildId ? BigInt(interaction.guildId) : undefined,
					sender: BigInt(user.id),
					recipient: BigInt(recipient.id),
					items_sent: giftBox.items as string,
					items_received: undefined,
					type: 'gift'
				},
				select: { id: true }
			});
			await globalClient.sendMessage(interaction.channelId, {
				content: `You sent the gift box to ${recipient.mention}!`,
				allowedMentions: { users: [recipient.id] }
			});
			return SpecialResponse.RespondedManually;
		}

		return 'Invalid options.';
	}
});
