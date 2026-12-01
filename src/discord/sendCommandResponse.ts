import type { BaseSendableMessage, SendableMessage } from '@oldschoolgg/discord';

import { splitSendableMessage } from '@/discord/splitSendableMessage.js';
import { resolveBotSendableMessage } from '@/discord/utils.js';

export async function sendCommandResponse(interaction: OSInteraction, response: SendableMessage): Promise<void> {
	const extraSettings = await Cache.getExtraSettings();
	let message = await resolveBotSendableMessage(response);
	const { deferred, replied } = interaction;
	const initialEphemeral = (replied || deferred) && interaction.ephemeral;
	const ephemeral = message.ephemeral === true || (initialEphemeral && extraSettings.return_ephemeral === 'default');
	const visibilityMatches = ephemeral === initialEphemeral;
	const edit = replied && extraSettings.edit_reply === 'edit' && visibilityMatches;

	if (edit && initialEphemeral && message.ephemeral !== true && (message.content?.length ?? 0) > 2000) {
		message = {
			...message,
			content: 'The result was too long (over 2000 characters), please read the attached file.',
			files: [...(message.files ?? []), { name: 'result.txt', buffer: Buffer.from(message.content!) }],
			ephemeral: true
		};
	}

	message = { ...message, ephemeral };
	const parts = splitSendableMessage(message);
	if (!replied && deferred && !visibilityMatches) {
		// Discord locks visibility at deferral. Complete and clear the loading reply before sending the result.
		///p	qawait interaction.baseReply({ content: '\u200b', ephemeral: initialEphemeral });
		await interaction.deleteReply().catch(err => Logging.logError(err as Error));
		await interaction.followUp(parts.shift()!);
	} else if (!replied || edit) {
		await interaction.reply(parts.shift()!);
	}

	for (const part of parts) {
		await sendPart(interaction, part, extraSettings.return_behavior, ephemeral);
	}
}

async function sendPart(
	interaction: OSInteraction,
	part: BaseSendableMessage,
	behavior: 'prefer_webhooks' | 'prefer_followUps',
	ephemeral: boolean
): Promise<void> {
	if (!ephemeral && behavior === 'prefer_webhooks') {
		const sent = await globalClient.sendToWebhook(interaction.channelId, part).catch(err => {
			Logging.logError(err as Error);
			return null;
		});
		if (sent) return;
	}
	try {
		await interaction.followUp(part);
		return;
	} catch (err) {
		Logging.logError(err as Error);
		if (ephemeral) throw err;
	}
	if (behavior === 'prefer_followUps') {
		const sent = await globalClient.sendMessageOrWebhook(interaction.channelId, part);
		if (!sent) throw new Error('Could not deliver command response.');
	} else {
		await globalClient.sendMessage(interaction.channelId, part);
	}
}
