import { transactMaterialsFromUser } from '@/lib/bso/skills/invention/inventions.js';

import { isFunction, reduceNumByPercent, stringMatches } from '@oldschoolgg/toolkit';
import { Bank } from 'oldschooljs';

import Createables from '@/lib/data/createables.js';
import { recordPetMetamorphUnlock } from '@/lib/minions/functions/unlockPetMetamorph.js';
import type { SkillNameType } from '@/lib/skilling/types.js';
import { formatList } from '@/lib/util/smallUtils.js';

export const createCommand = defineCommand({
	name: 'create',
	description: 'Allows you to create items, like godswords or spirit shields - and pack barrows armor sets.',
	options: [
		{
			type: 'String',
			name: 'item',
			description: 'The item you want to create/revert.',
			required: true,
			autocomplete: async ({ value }: StringAutoComplete) => {
				return Createables.filter(i =>
					!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
				).map(i => ({
					name: i.name,
					value: i.name
				}));
			}
		},
		{
			type: 'Integer',
			name: 'quantity',
			description: 'The amount you want to create.',
			required: false,
			min_value: 1,
			max_value: 1_000_000_000
		},
		{
			type: 'Boolean',
			name: 'showall',
			description: 'Show all creatable items.',
			required: false
		}
	],
	run: async ({ options, interaction, user }) => {
		const itemName = options.item?.toLowerCase();
		let { quantity } = options;
		if (options.showall) {
			return 'You can view all creatable items at: https://wiki.oldschool.gg/creatables';
		}

		const createableItem = Createables.find(item => stringMatches(item.name, itemName));
		if (!createableItem) return "That's not a valid item.";

		if (!quantity || createableItem.cantHaveItems) {
			quantity = 1;
		}

		let action: 'create' | 'revert' | 'fix' | 'unpack' = 'create';
		for (const act of ['revert', 'fix', 'unpack'] as const) {
			if (createableItem.name.toLowerCase().startsWith(act)) {
				action = act;
			}
		}

		if (createableItem.QPRequired && user.QP < createableItem.QPRequired) {
			return `You need ${createableItem.QPRequired} QP to ${action} this item.`;
		}

		if (createableItem.requiredSkills) {
			for (const [skillName, lvl] of Object.entries(createableItem.requiredSkills) as [SkillNameType, number][]) {
				if (user.skillsAsLevels[skillName] < lvl) {
					return `You need ${lvl} ${skillName} to ${action} this item.`;
				}
			}
		}
		if (createableItem.requiredSlayerUnlocks) {
			const { success, errors } = user.checkHasSlayerUnlocks(createableItem.requiredSlayerUnlocks);
			if (!success) {
				return `You don't have the required Slayer Unlocks to ${action} this item.\n\nRequired: ${errors}`;
			}
		}

		if (createableItem.GPCost && user.GP < createableItem.GPCost * quantity) {
			return `You need ${createableItem.GPCost.toLocaleString()} coins to ${action} this item.`;
		}

		if (createableItem.maxCanOwn) {
			const allItems = user.allItemsOwned;
			const amountOwned = allItems.amount(createableItem.name);
			if (amountOwned >= createableItem.maxCanOwn) {
				return `You already have ${amountOwned}x ${createableItem.name}, you can't create another.`;
			}
			quantity = createableItem.maxCanOwn - amountOwned;
		}

		const outItems = new Bank(
			isFunction(createableItem.outputItems) ? createableItem.outputItems(user) : createableItem.outputItems
		).multiply(quantity);
		const inItems = (
			isFunction(createableItem.inputItems)
				? createableItem.inputItems(user)
				: new Bank(createableItem.inputItems)
		).multiply(quantity);

		if (createableItem.GPCost) {
			inItems.add('Coins', createableItem.GPCost * quantity);
		}

		const materialsOwned = user.materialsOwned();
		const materialCost = createableItem.materialCost
			? createableItem.materialCost.clone().multiply(quantity)
			: null;

		if (
			materialCost?.has('wooden') &&
			createableItem.name === 'Potion of light' &&
			user.skillsAsXP.firemaking >= 500_000_000
		) {
			materialCost.bank.wooden = Math.ceil(reduceNumByPercent(materialCost.bank.wooden!, 20));
		}

		if (materialCost && !materialsOwned.has(materialCost)) {
			return `You don't own the materials needed to create this, you need: ${materialCost}.`;
		}

		// Check for any items they cant have 2 of.
		if (createableItem.cantHaveItems) {
			const allItemsOwnedBank = user.allItemsOwned;
			for (const [itemID, qty] of Object.entries(createableItem.cantHaveItems)) {
				const numOwned = allItemsOwnedBank.amount(Number(itemID));
				if (numOwned >= qty) {
					return `You can't ${action} this item, because you have ${new Bank(
						createableItem.cantHaveItems
					)} in your bank.`;
				}
			}
		}

		const isDyeing = inItems.items().some(i => i[0].name.toLowerCase().includes('dye'));

		let str =
			{
				revert: `${user}, please confirm that you want to revert **${inItems}** into ${outItems}`,
				unpack: `${user}, please confirm that you want to unpack **${inItems}** into ${outItems}`
			}[action as string] ??
			`${user}, please confirm that you want to ${action} **${outItems}** using ${inItems}${
				materialCost !== null ? `, and ${materialCost} materials` : ''
			}${
				isDyeing
					? '\n\nIf you are putting a dye on an item - the action is irreversible, you cannot get back the dye or the item, it is dyed forever. Are you sure you want to do that?'
					: ''
			}`;

		if (createableItem.type) {
			switch (createableItem.type) {
				case 'pack': {
					str = `${user}, please confirm that you want to pack **${inItems}** into ${outItems}`;
					break;
				}
				case 'unpack': {
					str = `${user}, please confirm that you want to unpack **${inItems}** into ${outItems}`;
					break;
				}
			}
		}

		if (createableItem.customReq) {
			const customReq = await createableItem.customReq(user);
			if (typeof customReq === 'string') {
				return customReq;
			}
		}

		await interaction.confirmation(str);

		// Ensure they have the required items to create the item.
		if (!user.owns(inItems)) {
			const availableItems = user.bank.clone().add('Coins', Number(user.GP));
			const missingItems = inItems.clone().remove(availableItems);
			const createableHints =
				action !== 'create' && action !== 'fix'
					? []
					: missingItems.items().flatMap(([item]) => {
							const createable = Createables.find(candidate => {
								if (candidate.name.startsWith('Revert')) return false;
								const outputItems = new Bank(
									typeof candidate.outputItems === 'function'
										? candidate.outputItems(user)
										: candidate.outputItems
								);
								const inputItems = new Bank(
									typeof candidate.inputItems === 'function'
										? candidate.inputItems(user)
										: candidate.inputItems
								);
								if (candidate.GPCost) inputItems.add('Coins', candidate.GPCost);
								return outputItems.has(item.id) && user.owns(inputItems);
							});
							return createable ? `${item.name} with \`/create item:${createable.name}\`` : [];
						});
			const hint = createableHints.length ? ` Note: You can make a ${formatList(createableHints)}.` : '';
			return `You don't have the required items to ${action} this item. You need: ${inItems}.${hint}`;
		}

		if (materialCost) {
			await transactMaterialsFromUser({
				user,
				remove: materialCost
			});
		}
		let extraMessage = '';
		// Handle onCreate() features, and last chance to abort:
		if (createableItem.onCreate) {
			const onCreateResult = await createableItem.onCreate(quantity, user);
			if (!onCreateResult.result) {
				return onCreateResult.message;
			}
			if (onCreateResult.message) extraMessage += `\n\n${onCreateResult.message}`;
		}

		// Only allow +create to add items to CL
		let addToCl = !createableItem.noCl && action === 'create';

		if (createableItem.forceAddToCl) {
			addToCl = true;
		}

		const unlockItem = createableItem.metamorphUnlockItem;
		const otherQueries = unlockItem
			? [recordPetMetamorphUnlock(user.id, unlockItem, inItems.amount(unlockItem))]
			: undefined;

		await user.transactItems({
			collectionLog: addToCl,
			itemsToAdd: outItems,
			itemsToRemove: inItems,
			otherQueries
		});

		await ClientSettings.updateBankSetting('create_cost', inItems);
		await ClientSettings.updateBankSetting('create_loot', outItems);
		await user.statsBankUpdate('create_cost_bank', inItems);
		await user.statsBankUpdate('create_loot_bank', outItems);

		if (unlockItem !== undefined) {
			extraMessage += `\n\nUse ${globalClient.mentionCommand('gear', 'pet', 'change')} to change your equipped pet.`;
		}

		if (action === 'revert') {
			return `You reverted ${inItems} into ${outItems}.${extraMessage}`;
		}
		return `You received ${outItems}.${extraMessage}`;
	}
});
