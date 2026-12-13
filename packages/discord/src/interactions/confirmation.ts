import { ButtonBuilder } from '@discordjs/builders';
import { ButtonStyle } from 'discord-api-types/v10';

import type { BaseSendableMessage } from '../client/types.js';
import { createInteractionCollector } from './interactionCollector.js';
import type { MInteraction } from './MInteraction.js';

export const InteractionID = {
	CONFIRM: 'CONFIRM',
	CANCEL: 'CANCEL'
};

enum StopReason {
	AllConfirmed = 'all_confirmed',
	UserCancelled = 'user_cancelled',
	Timeout = 'timeout'
}

export type InteractionConfirmationMessage =
	| string
	| ({ content: string; timeout?: number; embeds?: BaseSendableMessage['embeds'] } & (
			| { ephemeral?: false; users?: string[] }
			| { ephemeral?: boolean; users?: undefined }
	  ));

export interface InteractionConfirmationOptions {
	swap?: boolean;
	buttons?: ButtonBuilder[];
}

export async function interactionConfirmation(
	interaction: MInteraction,
	message: InteractionConfirmationMessage,
	{ swap = false, buttons }: InteractionConfirmationOptions = {}
): Promise<void> {
	const ephemeral = typeof message !== 'string' ? (message.ephemeral ?? false) : false;
	interaction.isConfirmation = true;
	const content = typeof message === 'string' ? message : message.content;
	const embeds = typeof message === 'string' ? undefined : message.embeds;
	const users: string[] =
		typeof message !== 'string' ? (message.users ?? [interaction.userId]) : [interaction.userId];
	const timeout: number = typeof message !== 'string' ? (message.timeout ?? 15_000) : 15_000;

	const confirmRow: ButtonBuilder[] = buttons
		? [...buttons]
		: [
				new ButtonBuilder()
					.setCustomId(InteractionID.CONFIRM)
					.setLabel('Confirm')
					.setStyle(ButtonStyle.Primary),
				new ButtonBuilder().setCustomId(InteractionID.CANCEL).setLabel('Cancel').setStyle(ButtonStyle.Secondary)
			];

	if (!confirmRow.some(button => 'custom_id' in button.data && button.data.custom_id === InteractionID.CONFIRM)) {
		throw new Error('Confirmation buttons must include a CONFIRM button.');
	}
	if (swap) confirmRow.reverse();

	// await interaction.defer({ ephemeral });

	const response = await interaction.replyWithResponse({
		content: `${content}\n\nYou have ${Math.floor(timeout / 1000)} seconds to confirm.`,
		components: confirmRow,
		embeds,
		ephemeral,
		allowedMentions: { users: interaction.actorUserId ? users.filter(id => id !== interaction.userId) : users }
	});

	const confirms = new Set();

	return new Promise<void>((resolve, reject) => {
		const collector = createInteractionCollector({
			interaction,
			messageId: response?.message_id,
			timeoutMs: timeout,
			users,
			maxCollected: Infinity
		});

		collector.on('collect', async buttonInteraction => {
			if (!users.includes(buttonInteraction.userId)) {
				buttonInteraction.reply({
					ephemeral: true,
					content: `This confirmation isn't for you.`
				});
				return;
			}

			if (buttonInteraction.customId !== InteractionID.CONFIRM) {
				collector.stop(StopReason.UserCancelled);
				return;
			}

			if (confirms.has(buttonInteraction.userId)) {
				buttonInteraction.reply({ ephemeral: true, content: `You have already confirmed.` });
				return;
			}

			confirms.add(buttonInteraction.userId);

			if (buttonInteraction.customId === InteractionID.CONFIRM) {
				buttonInteraction.silentButtonAck();
				// All users have confirmed
				if (confirms.size === users.length) {
					collector.stop(StopReason.AllConfirmed);
					resolve();
				} else {
					const unconfirmedUsernames = await Promise.all(
						users.filter(i => !confirms.has(i)).map(i => interaction.client.fetchUserUsername(i))
					);

					await interaction.reply({
						content: `${content}\n\n${confirms.size}/${users.length} confirmed. Waiting for ${unconfirmedUsernames.join(', ')}...`,
						components: confirmRow,
						embeds,
						allowedMentions: {
							users: interaction.actorUserId ? users.filter(id => id !== interaction.userId) : users
						}
					});
				}
			}
		});

		collector.on('end', async (collected, reason) => {
			if (reason === StopReason.AllConfirmed) {
				await interaction.reply({ components: [] });
				return resolve();
			}
			if (reason === StopReason.UserCancelled) {
				await interaction.reply({ content: `The confirmation was cancelled.`, components: [], embeds: [] });
				return reject(new Error('SILENT_ERROR'));
			}
			if (reason === StopReason.Timeout || collected.size !== users.length) {
				await interaction.reply({ content: `You ran out of time to confirm.`, components: [], embeds: [] });
				reject(new Error('SILENT_ERROR'));
			}
		});
	});
}
