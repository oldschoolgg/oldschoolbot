import { ButtonBuilder, ButtonStyle, collectSingleInteraction, SpecialResponse } from '@oldschoolgg/discord';
import { Events, formatOrdinal, sleep, stringMatches, stringSearch, Time } from '@oldschoolgg/toolkit';
import type { RNGProvider } from 'node-rng';
import { Bank, Items } from 'oldschooljs';
import { chunk } from 'remeda';

import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { petMetamorphChatMsg } from '@/lib/canvas/petMetamorphChatMsg.js';
import { allPetIDs } from '@/lib/data/CollectionsExport.js';
import { metamorphPetCreatables } from '@/lib/data/createables.js';
import { fetchPetMetamorphUnlocks } from '@/lib/minions/functions/petMetamorphUnlocks.js';
import { changePetMetamorph, unlockPetMetamorph } from '@/lib/minions/functions/unlockPetMetamorph.js';
import { allPetVariations, getPetVariation, type PetVariation } from '@/lib/petVariations.js';

async function loadPetTargetState(user: MUser, variations: Iterable<PetVariation>) {
	const forms = new Set([...variations].flatMap(variation => variation.metamorphs));
	const requirementFailures = new Map<PetVariation['metamorphs'][number], string>();
	const [unlocks] = await Promise.all([
		[...forms].some(form => form.requires !== undefined || form.unlockRequirement)
			? fetchPetMetamorphUnlocks(user)
			: new Bank(),
		Promise.all(
			[...forms]
				.filter(form => form.customRequirement)
				.map(async form => {
					const requirement = await form.customRequirement?.(user);
					if (typeof requirement === 'string') requirementFailures.set(form, requirement);
				})
		)
	]);
	return { unlocks, requirementFailures, bank: user.bankWithGP, isIronman: user.isIronman };
}

function getPetTargetsFromState(
	petId: number,
	variation: PetVariation,
	state: Awaited<ReturnType<typeof loadPetTargetState>>
) {
	return variation.metamorphs.map(form => {
		const petName = Items.getOrThrow(form.pet).name;
		const freeReturn = form.freeFrom?.includes(petId);
		const unlockItem =
			!freeReturn && form.requires !== undefined && !state.unlocks.has(form.requires) ? form.requires : undefined;

		const costs = freeReturn
			? []
			: (form.cost ?? []).map(cost =>
					state.isIronman && cost.amount('Coins') === 5_000_000
						? cost.clone().remove('Coins', 5_000_000).add('Coins', 500_000)
						: cost
				);
		const affordableCost = costs.find(cost =>
			state.bank.has(unlockItem === undefined ? cost : cost.clone().add(unlockItem))
		);
		const unlockRequirement = form.unlockRequirement?.(state.unlocks);
		const hidden = typeof unlockRequirement === 'string';
		const requirementFailure = hidden ? unlockRequirement : state.requirementFailures.get(form);
		const canChoose =
			requirementFailure === undefined &&
			(unlockItem === undefined || state.bank.has(unlockItem)) &&
			(costs.length === 0 || affordableCost !== undefined);
		const chance = form.chance ?? 1;
		const odds = chance > 1 ? ` (1 in ${chance.toLocaleString('en-US')})` : '';
		const unlockText = unlockItem === undefined ? '' : `${Items.getOrThrow(unlockItem).name} (one-time unlock)`;
		const costText = [unlockText, costs.join(' **OR** ')].filter(Boolean).join(' + ');

		return {
			petId: form.pet,
			petName,
			name: `${petName}${odds}`,
			chance,
			costText,
			requiredItem: form.requires,
			requirementFailure,
			hidden,
			unlockItem,
			affordableCost,
			canChoose,
			costs
		};
	});
}

async function getPetTargets(user: MUser, petId: number, variation: PetVariation) {
	return getPetTargetsFromState(petId, variation, await loadPetTargetState(user, [variation]));
}

type PetTarget = ReturnType<typeof getPetTargetsFromState>[number];

export const petMorphAutocomplete = cachedAutocomplete({
	async load({ getUser }) {
		const user = await getUser();
		const equippedPet = user.user.minion_equippedPet;
		const petIds = new Set(allPetIDs.filter(id => user.bank.has(id)));
		if (equippedPet !== null) petIds.add(equippedPet);

		const variations = new Map<number, PetVariation>();
		for (const petId of petIds) {
			const variation = getPetVariation(petId);
			if (variation) variations.set(petId, variation);
		}

		return { equippedPet, variations, state: await loadPetTargetState(user, variations.values()) };
	},
	match({ equippedPet, variations, state }, { value }) {
		const variation = equippedPet === null ? undefined : variations.get(equippedPet);
		if (equippedPet === null || !variation) return [];
		const query = value?.trim() ?? '';
		return getPetTargetsFromState(equippedPet, variation, state)
			.filter(
				target =>
					target.petId !== equippedPet &&
					target.canChoose &&
					(stringSearch(query, target.name) || (target.costText && stringSearch(query, target.costText)))
			)
			.slice(0, 25)
			.map(target => ({ name: target.name, value: String(target.petId) }));
	}
});

type RarePetTarget = Pick<PetTarget, 'petId' | 'petName' | 'chance'>;
type RandomPetForms = { commonPetIds: number[]; rareTargets: RarePetTarget[] };
type RandomPetChange = {
	startingPetId: number;
	variation: PetVariation;
	forms: RandomPetForms;
	selectedRareId?: number;
};

type PetChangeResult =
	| {
			message: string;
			petId?: number;
			choices?: { petId: number; name: string }[];
			onTimeout?: RandomPetChange | 'expired';
			randomChange?: undefined;
	  }
	| { randomChange: RandomPetChange };

function getRandomPetForms(targets: PetTarget[], selectedRareId?: number): RandomPetForms {
	const freeTargets = targets.filter(
		target => target.canChoose && target.unlockItem === undefined && target.costs.length === 0
	);
	return {
		commonPetIds: freeTargets.filter(target => target.chance === 1).map(target => target.petId),
		rareTargets: freeTargets.filter(
			target => target.chance > 1 && (selectedRareId === undefined || target.petId === selectedRareId)
		)
	};
}

function canRollAnotherForm(forms: RandomPetForms, currentPetId: number) {
	return (
		forms.commonPetIds.some(id => id !== currentPetId) ||
		forms.rareTargets.some(form => form.petId !== currentPetId)
	);
}

function rollPetMorph(forms: RandomPetForms, currentPetId: number, rolls: 1 | 10, rng: RNGProvider) {
	const rareTargets = forms.rareTargets.filter(form => form.petId !== currentPetId);
	const attempts = new Map<number, number>();
	for (let roll = 0; roll < rolls; roll++) {
		for (const target of rareTargets) {
			attempts.set(target.petId, roll + 1);
			if (rng.roll(target.chance)) return { nextPetId: target.petId, rolledRare: target, attempts };
		}
	}

	const otherPetIds = forms.commonPetIds.filter(petId => petId !== currentPetId);
	return {
		nextPetId: otherPetIds.length > 0 ? rng.pick(otherPetIds) : currentPetId,
		rolledRare: undefined,
		attempts
	};
}

function recordMetamorphAttempts(userId: string, attempts: Map<number, number>, awardedPetId?: number) {
	// Item transactions run this query after adding the rolled pet to the collection log.
	const awardedPetKey = awardedPetId?.toString() ?? null;
	return prisma.$executeRaw`
		INSERT INTO user_stats (user_id, metamorph_tracking)
		SELECT ${BigInt(userId)}, jsonb_object_agg(attempt.key, attempt.value)
		FROM users
		CROSS JOIN jsonb_each(${JSON.stringify(Object.fromEntries(attempts))}::jsonb) AS attempt
		WHERE users.id = ${userId}
			AND COALESCE((users."collectionLogBank"->>attempt.key)::int, 0) =
				CASE WHEN attempt.key = ${awardedPetKey}::text THEN 1 ELSE 0 END
		HAVING COUNT(*) > 0
		ON CONFLICT (user_id) DO UPDATE
		SET metamorph_tracking = user_stats.metamorph_tracking || (
			SELECT jsonb_object_agg(key, COALESCE((user_stats.metamorph_tracking->>key)::int, 0) + value::int)
			FROM jsonb_each_text(EXCLUDED.metamorph_tracking)
		)
	`;
}

async function preparePetChange(
	user: MUser,
	morph: string | undefined,
	interaction: MInteraction,
	fromButton = false
): Promise<PetChangeResult> {
	const petId = user.user.minion_equippedPet;
	if (!petId) return { message: "You don't have a pet equipped." };
	if (
		morph &&
		morph !== 'random' &&
		!allPetIDs.some(id => String(id) === morph || stringMatches(Items.getOrThrow(id).name, morph))
	) {
		return { message: "That's not a pet." };
	}
	const variation = getPetVariation(petId);
	if (!variation) {
		return {
			message: `Your equipped pet cannot change appearance. Supported base pets: ${allPetVariations
				.map(variation => Items.getOrThrow(variation.base).name)
				.join(', ')}.`
		};
	}
	const allTargets = await getPetTargets(user, petId, variation);
	const targets = allTargets.filter(target => target.petId !== petId);
	const randomChange = (selectedRareId?: number): RandomPetChange => ({
		startingPetId: petId,
		variation,
		forms: getRandomPetForms(allTargets, selectedRareId),
		selectedRareId
	});
	if (morph === 'random') {
		const change = randomChange();
		if (!canRollAnotherForm(change.forms, petId))
			return { message: 'Your equipped pet has no free forms to roll.' };
		return { randomChange: change };
	}

	const costNotice = variation.costNotice ? `\n\n${variation.costNotice}` : '';
	if (!morph) {
		const visibleTargets = targets.filter(target => !target.hidden);
		const choices = visibleTargets.filter(target => target.canChoose).map(({ petId, name }) => ({ petId, name }));
		let onTimeout: RandomPetChange | 'expired' | undefined;
		if (
			choices.length > 0 &&
			!visibleTargets.some(
				target =>
					target.costs.length > 0 ||
					target.unlockItem !== undefined ||
					target.requirementFailure !== undefined
			)
		) {
			const change = randomChange();
			const { metamorph_random_default: mode } = await ClientSettings.getExtraSettings();
			if (mode !== 'buttons' && mode !== 0 && mode !== false) return { randomChange: change };

			onTimeout = allTargets.some(target => target.petId === petId && target.chance > 1) ? 'expired' : change;
		}

		const forms = visibleTargets
			.map(target => {
				const detail = target.requirementFailure ?? target.costText;
				return detail ? `**${target.name}** - ${detail}` : `**${target.name}**`;
			})
			.join('\n');
		return {
			message: forms ? `Pet forms\n${forms}${costNotice}` : 'You have no other pet forms available.',
			choices,
			onTimeout
		};
	}

	const target = targets.find(target => String(target.petId) === morph || stringMatches(target.petName, morph));
	if (!target) return { message: 'Your equipped pet cannot change to that form.' };
	if (target.requirementFailure !== undefined) return { message: target.requirementFailure };
	if (!target.canChoose) {
		return { message: `You need ${target.costText} to change your pet to ${target.petName}.${costNotice}` };
	}

	const { unlockItem, requiredItem, affordableCost } = target;
	if (unlockItem !== undefined) {
		if (!fromButton || (affordableCost && variation.costNotice)) {
			const cost = new Bank(affordableCost).add(unlockItem);
			await interaction.confirmation(
				`Consume ${cost} to equip ${target.petName} and add it to your collection log?${costNotice}`
			);
		}
		return unlockPetMetamorph(user, petId, unlockItem, target.petId, affordableCost);
	}

	if (target.chance > 1) {
		return { randomChange: randomChange(target.petId) };
	}

	if (affordableCost && variation.costNotice) {
		await interaction.confirmation(
			`Do you want to pay ${affordableCost} to change your pet to ${target.petName}?${costNotice}`
		);
		await user.sync();
		if (user.user.minion_equippedPet !== petId) {
			return { message: 'Your equipped pet changed. Run the command again.' };
		}
		if (!user.bankWithGP.has(affordableCost)) {
			return { message: `You need ${affordableCost} to change your pet to ${target.petName}.` };
		}
	}
	await changePetMetamorph(user, target.petId, affordableCost);
	let message = `Your pet changed to ${target.petName}.`;
	if (
		requiredItem !== undefined &&
		!user.cl.has(target.petId) &&
		user.bank.has(requiredItem) &&
		metamorphPetCreatables.some(
			recipe => recipe.metamorphUnlockItem === requiredItem && recipe.name === target.petName
		)
	) {
		message += `\n\nUse ${globalClient.mentionCommand('create')} to consume your ${Items.getOrThrow(requiredItem).name} and get ${target.petName} on your collection log.`;
	}
	return { message, petId: target.petId };
}

const PET_CHANGE_RETRY_LIMIT = 10;
const PET_CHANGE_BUTTON_TIMEOUT = 10 * Time.Second;
const PET_CHANGE_REVEAL_DELAY = 10 * Time.Second;

async function showPetMorphResult(interaction: MInteraction, petId: number, message: string) {
	const text = [
		'Love your new pet! Take good care of them.',
		'Your new friend is lucky to have you. Appreciate them!',
		'Give your new pet all the love they deserve!'
	][Math.floor(Math.random() * 3)]!;
	await interaction.baseEditReply({
		content: message,
		files: [{ name: 'new_pet.png', buffer: await petMetamorphChatMsg({ content: text, petId }) }],
		components: []
	});
	return SpecialResponse.RespondedManually;
}

async function runRandomPetChange(
	interaction: MInteraction,
	user: MUser,
	buttonPrefix: string,
	change: RandomPetChange,
	rng: RNGProvider,
	allowRetries = true
) {
	const tryAgainId = `${buttonPrefix}TRY_AGAIN`;
	const thanksId = `${buttonPrefix}THANKS`;
	const components = [
		new ButtonBuilder().setCustomId(tryAgainId).setLabel('Try again').setStyle(ButtonStyle.Primary),
		new ButtonBuilder().setCustomId(thanksId).setLabel('Thanks!').setStyle(ButtonStyle.Secondary)
	];
	const pendingReply = (rareTargets: RarePetTarget[]) => ({
		content:
			rareTargets.length === 1
				? `Trying up to ten times for ${rareTargets[0]!.petName}…`
				: rareTargets.length > 0
					? 'Trying up to ten times for a rare form…'
					: 'Changing your pet…',
		components: components.map(button => new ButtonBuilder(button.toJSON()).setDisabled(true))
	});
	let petId = change.startingPetId;
	let forms = change.forms;
	let rolls: 1 | 10 = change.selectedRareId === undefined ? 1 : 10;
	let retries = rolls === 10 ? 1 : 0;
	let messageId: string | undefined;

	if (rolls === 10) {
		await interaction.baseEditReply(pendingReply(forms.rareTargets));
		await sleep(PET_CHANGE_REVEAL_DELAY);
	}

	while (true) {
		await user.sync();
		if (user.user.minion_equippedPet !== petId) {
			await interaction.baseEditReply({
				content: 'Your equipped pet changed. Run the command again.',
				components: []
			});
			return SpecialResponse.RespondedManually;
		}

		const { nextPetId, rolledRare, attempts } = rollPetMorph(forms, petId, rolls, rng);
		const changed = nextPetId !== petId;
		const trackingQuery = [...attempts.keys()].some(id => !user.cl.has(id))
			? recordMetamorphAttempts(user.id, attempts, rolledRare?.petId)
			: undefined;
		if (changed) {
			await changePetMetamorph(user, nextPetId, undefined, {
				rolledRare: Boolean(rolledRare),
				otherQueries: trackingQuery ? [trackingQuery] : undefined
			});
			petId = nextPetId;
		} else if (trackingQuery) {
			await user.transactItems({ otherQueries: [trackingQuery] });
		}
		if (rolledRare && rolledRare.chance >= 5000) {
			globalClient.emit(
				Events.ServerNotification,
				`${user.badgedUsername} just got their ${formatOrdinal(user.cl.amount(nextPetId))} **${rolledRare.petName}**`
			);
		}
		const petName = Items.getOrThrow(petId).name;
		const message = changed ? `Your pet changed to ${petName}.` : `Your pet is still ${petName}.`;

		if (!allowRetries || rolledRare || retries >= PET_CHANGE_RETRY_LIMIT) {
			return showPetMorphResult(interaction, petId, message);
		}

		forms = getRandomPetForms(await getPetTargets(user, petId, change.variation), change.selectedRareId);
		if (!canRollAnotherForm(forms, petId)) return showPetMorphResult(interaction, petId, message);

		await interaction.baseEditReply({ content: message, components });
		messageId ??= (await interaction.fetchReply()).id;
		const selected = await collectSingleInteraction({
			interaction,
			messageId,
			channelId: interaction.channelId,
			users: [user.id],
			timeoutMs: PET_CHANGE_BUTTON_TIMEOUT,
			filter: button => button.customId === tryAgainId || button.customId === thanksId
		});
		if (selected?.customId !== tryAgainId) {
			if (selected) await selected.silentButtonAck();
			return showPetMorphResult(interaction, petId, message);
		}

		retries++;
		rolls = forms.rareTargets.length > 0 ? 10 : 1;
		await selected.update(pendingReply(forms.rareTargets));
		if (rolls === 10) await sleep(PET_CHANGE_REVEAL_DELAY);
	}
}

export async function petChangeCommand(
	user: MUser,
	morph: string | undefined,
	interaction: MInteraction,
	rng: RNGProvider
) {
	if (await user.minionIsBusy()) {
		return `${user.minionName} is currently out on a trip, so you can't change their pet!`;
	}
	const buttonPrefix = `DYN_PET_CHANGE_${interaction.id}_`;
	const originalPetId = user.user.minion_equippedPet;
	let result = await preparePetChange(user, morph, interaction);
	let displayedChoices = false;

	if (!result.randomChange && result.choices?.length) {
		displayedChoices = true;
		const actions = new Map(
			result.choices.slice(0, 25).map(({ petId, name }) => [`${buttonPrefix}MORPH_${petId}`, { petId, name }])
		);
		await interaction.baseEditReply({
			content: result.message,
			components: chunk(
				Array.from(actions, ([id, { name }]) =>
					new ButtonBuilder().setCustomId(id).setLabel(name).setStyle(ButtonStyle.Primary)
				),
				5
			)
		});
		const sent = await interaction.fetchReply();
		const selected = await collectSingleInteraction({
			interaction,
			messageId: sent.id,
			channelId: interaction.channelId,
			users: [user.id],
			timeoutMs: PET_CHANGE_BUTTON_TIMEOUT,
			filter: button => button.customId !== null && actions.has(button.customId)
		});
		const selectedId = selected?.customId;
		const action = typeof selectedId === 'string' ? actions.get(selectedId) : undefined;
		if (!selected || !action) {
			const { onTimeout } = result;
			await interaction.baseEditReply(
				onTimeout === 'expired'
					? { content: 'Time ran out, please try again.', components: [] }
					: { components: [] }
			);
			if (onTimeout && onTimeout !== 'expired') {
				return runRandomPetChange(interaction, user, buttonPrefix, onTimeout, rng, false);
			}
			return SpecialResponse.RespondedManually;
		}
		await selected.silentButtonAck();
		await user.sync();
		if (user.user.minion_equippedPet !== originalPetId) {
			await interaction.baseEditReply({
				content: 'Your equipped pet changed. Run the command again.',
				components: []
			});
			return SpecialResponse.RespondedManually;
		}
		result = await preparePetChange(user, String(action.petId), interaction, true);
	}

	if (result.randomChange) return runRandomPetChange(interaction, user, buttonPrefix, result.randomChange, rng);
	if (result.petId) return showPetMorphResult(interaction, result.petId, result.message);
	if (displayedChoices || interaction.isConfirmation) {
		await interaction.baseEditReply({ content: result.message, components: [] });
		return SpecialResponse.RespondedManually;
	}
	return result.message;
}
