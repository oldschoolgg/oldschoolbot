import type { ButtonBuilder } from '@oldschoolgg/discord';
import { Emoji, notEmpty, stringMatches, sumArr, uniqueArr } from '@oldschoolgg/toolkit';
import { Bank, Items } from 'oldschooljs';

import { MessageBuilder } from '@/discord/MessageBuilder.js';
import { ClueTiers } from '@/lib/clues/clueTiers.js';
import { buildClueButtons } from '@/lib/clues/clueUtils.js';
import { BitField, MAX_CLUES_DROPPED, PerkTier } from '@/lib/constants.js';
import type { UnifiedOpenable } from '@/lib/openables.js';
import { allOpenables, getOpenableLoot } from '@/lib/openables.js';
import { displayCluesAndPets } from '@/lib/util/displayCluesAndPets.js';
import { FriendlyTask } from '@/lib/util/FriendlyTask.js';
import { patronMsg } from '@/lib/util/smallUtils.js';
import { addToOpenablesScores } from '@/mahoji/mahojiSettings.js';

const regex = /^(.*?)( \([0-9]+x Owned\))?$/;

export const OpenUntilItems = uniqueArr(allOpenables.map(i => i.allItems).flat(2))
	.map(id => Items.getOrThrow(id))
	.sort((a, b) => {
		if (b.name.includes('Clue')) return 1;
		if (a.name.includes('Clue')) return -1;
		return 0;
	});

export function userOpenUntilItems(user: MUser, selected?: UnifiedOpenable) {
	const openables = selected ? [selected] : allOpenables;
	return OpenUntilItems.filter(item =>
		openables.some(openable => {
			if (!openable.allItems.includes(item.id)) return false;
			const canOpenUntil = openable.canOpenUntil?.({ user, item });
			return canOpenUntil ? canOpenUntil === true : true;
		})
	);
}

export async function abstractedOpenUntilCommand(
	rng: RNGProvider,
	interaction: OSInteraction,
	user: MUser,
	name: string,
	openUntilItem: string,
	maxOpenQuantity?: number,
	result_quantity?: number
) {
	const messages: string[] = [];
	const targetQuantity = result_quantity ?? 1;
	if (targetQuantity < 1 || !Number.isInteger(targetQuantity)) {
		return 'The result quantity must be a positive integer.';
	}
	if (maxOpenQuantity !== undefined && (maxOpenQuantity < 1 || !Number.isInteger(maxOpenQuantity))) {
		return 'The quantity must be a positive integer.';
	}

	const perkTier = await user.fetchPerkTier();
	const unlimitedEnabled = user.bitfield.includes(BitField.UnlimitedOpenUntil);
	const chatMessage = Boolean(perkTier || user.bitfield.includes(BitField.OriginalCyrSupporter));
	name = name.replace(regex, '$1');
	const openableItem = allOpenables.find(o => o.aliases.some(alias => stringMatches(alias, name)));
	if (!openableItem) return "That's not a valid item.";
	const openable = allOpenables.find(i => i.openedItem === openableItem.openedItem);
	if (!openable) return "That's not a valid item.";
	const openUntil = Items.getItem(openUntilItem);
	if (!openUntil) {
		return `That's not a valid item to open until, you can only do it with items that you can get from ${openable.openedItem.name}.`;
	}
	if (!openable.allItems.includes(openUntil.id)) {
		return `${openable.openedItem.name} doesn't drop ${openUntil.name}.`;
	}

	const amountOfThisOpenableOwned = user.bank.amount(openableItem.id);
	if (amountOfThisOpenableOwned === 0) return "You don't own any of that item.";
	const canOpenUntil = openable.canOpenUntil?.({ user, item: openUntil });
	if (canOpenUntil && canOpenUntil !== true) {
		return canOpenUntil;
	}
	if (!maxOpenQuantity) {
		if (unlimitedEnabled) {
			if (chatMessage) {
				messages.push(
					`${Emoji.Seer} You didn't specify a quantity, so Open Until is using your unlimited default`
				);
			}
			maxOpenQuantity = amountOfThisOpenableOwned;
		} else {
			if (chatMessage) {
				messages.push(
					`${Emoji.Seer} **You didn't specify a quantity, so Open Until will open 1 by default (Specify more with the \`quantity\` \`option\`). You can change this to default to Unlimited with \`/config user toggle\`...**`
				);
			}
			maxOpenQuantity = 1;
		}
	}

	const targetClue = ClueTiers.find(t => t.scrollID === openUntil.id);
	const clueStack = sumArr(ClueTiers.map(t => user.bank.amount(t.scrollID)));

	if (targetClue && clueStack >= MAX_CLUES_DROPPED) {
		await interaction.confirmation(
			`You're trying to open until you receive a ${openUntil.name}, but you already have ${MAX_CLUES_DROPPED} clues banked, which is the maximum. You won't be able to receive more. Are you sure you want to continue?`
		);
	}

	const cost = new Bank();
	const loot = new Bank();
	let amountOpened = 0;
	let targetCount = 0;
	const maxOpenLimit = maxOpenQuantity ?? amountOfThisOpenableOwned;
	let realMax = Math.max(10_000, perkTier * 10_000);
	if (perkTier > 4 || user.bitfield.includes(BitField.OriginalCyrSupporter)) realMax = 100_000;
	const max = Math.min(realMax, amountOfThisOpenableOwned, maxOpenLimit);
	const yielder = new FriendlyTask(`OpenUntil`, {
		yieldAfterMs: 50,
		warnAfterMs: 500,
		data: {
			openable,
			openUntil,
			targetQuantity
		}
	});
	for (let i = 0; i < max; i++) {
		cost.add(openable.openedItem.id);
		const thisLoot = await getOpenableLoot({
			openable,
			quantity: 1,
			user,
			rng,
			openedCountOffset: amountOpened,
			previousLoot: loot,
			yielder
		});
		loot.add(thisLoot.bank);
		amountOpened++;
		targetCount = loot.amount(openUntil.id);
		if (targetCount >= targetQuantity) break;
		await yielder.checkpoint();
	}
	yielder.finish();

	return finalizeOpening({
		user,
		cost,
		loot,
		messages: [
			...messages,
			`You opened ${amountOpened}x ${openable.openedItem.name} ${
				targetCount === 0
					? `but you didn't get a ${openUntil.name}!`
					: targetCount >= targetQuantity
						? `and successfully obtained ${targetCount}x ${openUntil.name}.`
						: `but only received ${targetCount}/${targetQuantity}x ${openUntil.name}.`
			}`
		],
		openables: [openable],
		kcBank: new Bank().add(openable.openedItem.id, amountOpened)
	});
}

async function finalizeOpening({
	user,
	cost,
	loot,
	messages,
	openables,
	kcBank
}: {
	kcBank: Bank;
	user: MUser;
	cost: Bank;
	loot: Bank;
	messages: string[];
	openables: UnifiedOpenable[];
}): Promise<MessageBuilder> {
	const { bank } = user;
	if (!bank.has(cost)) return new MessageBuilder().setContent(`You don't have ${cost}.`);
	const newOpenableScores = await addToOpenablesScores(user, kcBank);
	await user.transactItems({ itemsToRemove: cost });

	const { previousCL } = await user.transactItems({
		itemsToAdd: loot,
		collectionLog: true,
		filterLoot: false
	});

	if (loot.has('Coins')) {
		await ClientSettings.updateClientGPTrackSetting('gp_open', loot.amount('Coins'));
	}

	const openedStr = openables
		.map(({ openedItem }) => `${newOpenableScores.amount(openedItem.id)}x ${openedItem.name}`)
		.join(', ');

	const perkTier = await user.fetchPerkTier();
	const components: ButtonBuilder[] = buildClueButtons(loot, perkTier, user);

	const response = new MessageBuilder()
		.setContent(
			`You have now opened a total of ${openedStr}
${messages.join(', ')}`.trim()
		)
		.addBankImage({
			bank: loot,
			title:
				openables.length === 1
					? `Loot from ${cost.amount(openables[0].openedItem.id)}x ${openables[0].name}`
					: 'Loot From Opening',
			user,
			previousCL,
			mahojiFlags: user.bitfield.includes(BitField.DisableOpenableNames) ? undefined : ['show_names']
		})
		.addComponents(components);

	response.addContent(displayCluesAndPets(user, loot));

	return response;
}

export async function abstractedOpenCommand(
	rng: RNGProvider,
	interaction: OSInteraction | null,
	user: MUser,
	_names: string[],
	_quantity: number | 'auto' = 1
): Promise<string | MessageBuilder> {
	const isOpenAll = _names.includes('all');
	const favorites = user.user.favoriteItems;

	const names = _names.map(i => i.replace(regex, '$1'));
	const openables = names.includes('all')
		? allOpenables.filter(({ openedItem }) => user.owns(openedItem.id) && !favorites.includes(openedItem.id))
		: names
				.map(name => allOpenables.find(o => o.aliases.some(alias => stringMatches(alias, name))))
				.filter(notEmpty);

	if (names.includes('all')) {
		if (openables.length === 0) return 'You have no openable items.';
		if ((await user.fetchPerkTier()) < PerkTier.Two) return patronMsg(PerkTier.Two);
		if (interaction) {
			await interaction.confirmation('Are you sure you want to open ALL your items?');
			void interaction.reply('Opening all your items...');
		}
	}

	if (openables.length === 0) return "That's not a valid item.";
	// This code will only execute if we're not in auto/all mode:
	if (typeof _quantity === 'number') {
		for (const openable of openables) {
			const tmpCost = new Bank().add(openable.id, _quantity);
			if (!user.owns(tmpCost)) return `You don't own ${tmpCost}`;
		}
	}
	const cost = new Bank();
	const kcBank = new Bank();
	const loot = new Bank();
	const messages: string[] = [];

	const yielder = new FriendlyTask(`Open`, {
		yieldAfterMs: 50,
		warnAfterMs: 500,
		data: {
			openables: isOpenAll ? 'all' : openables,
			quantity: _quantity,
			userId: user.id
		}
	});
	for (const openable of openables) {
		const { openedItem } = openable;
		const quantity = typeof _quantity === 'string' ? user.bank.amount(openedItem.id) : _quantity;
		await yielder.checkpoint();
		cost.add(openedItem.id, quantity);
		kcBank.add(openedItem.id, quantity);
		const thisLoot = await getOpenableLoot({ openable, quantity, user, rng, yielder });
		loot.add(thisLoot.bank);
		if (thisLoot.message) messages.push(thisLoot.message);
	}
	yielder.finish();

	return finalizeOpening({ user, cost, loot, messages, openables, kcBank });
}
