import { type MaterialType, materialTypes } from '@/lib/bso/skills/invention/index.js';

import type { APIApplicationCommandOptionChoice } from '@oldschoolgg/discord';
import { GearSetupTypes } from '@oldschoolgg/gear';
import type { IAutoCompleteInteractionOption } from '@oldschoolgg/schemas';
import { stringSearch, toTitleCase, truncateString, uniqueArr } from '@oldschoolgg/toolkit';
import { Bank, type Item, type ItemBank, Items } from 'oldschooljs';

import type { GearPreset } from '@/prisma/main.js';
import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { choicesOf, defineOption } from '@/discord/index.js';
import { BitFieldData, globalConfig } from '@/lib/constants.js';
import { baseFilters, filterableTypes } from '@/lib/data/filterables.js';
import { type GlobalPreset, globalPresets } from '@/lib/gear/gearPresets.js';
import { effectiveMonsters } from '@/lib/minions/data/killableMonsters/index.js';
import { SkillsArray } from '@/lib/skilling/types.js';
import { Gear } from '@/lib/structures/Gear.js';

export function getOption(
	rawOptions: readonly IAutoCompleteInteractionOption[] | undefined,
	name: string
): string | undefined {
	for (const option of rawOptions ?? []) {
		if (option.name === name && 'value' in option && option.value != null) return String(option.value);
		if ('options' in option) {
			const value = getOption(option.options, name);
			if (value !== undefined) return value;
		}
	}
	return undefined;
}

export const adminBitfieldOption = defineOption({
	type: 'String',
	name: 'bitfield',
	description: 'A field of wonderous bits',
	required: false,
	autocomplete: async ({ value, userId }: StringAutoComplete) => {
		return Object.entries(BitFieldData)
			.filter(bf => {
				if (bf[1].protected && !globalConfig.adminUserIDs.includes(userId)) return false;
				if (!value) return true;
				return stringSearch(value, bf[1].name);
			})
			.map(i => ({ name: i[1].name, value: i[0] }));
	}
});

export const filterOption = {
	type: 'String',
	name: 'filter',
	description: 'The filter you want to use.',
	required: false,
	autocomplete: async ({ value }: StringAutoComplete) => {
		const res = !value
			? filterableTypes
			: [...filterableTypes].filter(filter => filter.name.toLowerCase().includes(value.toLowerCase()));
		return [...res]
			.sort((a, b) => baseFilters.indexOf(b) - baseFilters.indexOf(a))
			.map(val => ({ name: val.name, value: val.aliases[0] ?? val.name }));
	}
} as const;

export const itemArr = Items.array()
	.filter(i => !i.customItemData?.isSecret)
	.map(i => ({ ...i, key: `${i.name.toLowerCase()}_${i.id}` }));

export const tradeableItemArr = itemArr.filter(
	i => i.tradeable_on_ge && !(i.customItemData && i.customItemData.dontTradeOnGE)
);

export const allEquippableItems = Items.array().filter(i => i.equipable && i.equipment?.slot);

export const itemOption = (filter?: (item: Item) => boolean) =>
	defineOption({
		type: 'String',
		name: 'item',
		description: 'The item you want to pick.',
		required: false,
		autocomplete: async ({ value }: StringAutoComplete) => {
			let res = itemArr.filter(i => i.key.includes(value.toLowerCase()));
			if (filter) res = res.filter(filter);
			return res
				.slice(0, 25)
				.map(i => ({ name: i.name, value: String(i.id) })) as APIApplicationCommandOptionChoice<string>[];
		}
	});

export const monsterOption = defineOption({
	type: 'String',
	name: 'monster',
	description: 'The monster you want to pick.',
	required: true,
	autocomplete: async ({ value }: StringAutoComplete) => {
		return effectiveMonsters
			.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
			.map(i => ({ name: i.name, value: i.name }));
	}
});

export const skillOption = defineOption({
	type: 'String',
	name: 'skill',
	description: 'The skill you want to select.',
	required: false,
	autocomplete: async ({ value }: StringAutoComplete) => {
		return SkillsArray.filter(i => (!value ? true : i.toLowerCase().includes(value.toLowerCase()))).map(i => ({
			name: toTitleCase(i),
			value: i
		}));
	}
});

export const gearSetupOption = defineOption({
	type: 'String',
	name: 'gear_setup',
	description: 'The gear setup you want to select.',
	required: false,
	choices: choicesOf(GearSetupTypes)
});

export const equippedItemOption = defineOption({
	type: 'String',
	name: 'item',
	description: 'The item you want to pick.',
	required: false,
	autocomplete: cachedAutocomplete({
		async load({ getUser }) {
			const user = await getUser();
			const entries = Object.entries(user.gear).map(([setup, gear]) => ({
				setup,
				items: gear.allItems(false).map(id => Items.getOrThrow(id))
			}));
			return uniqueArr(entries.flatMap(entry => entry.items)).map(item => ({
				item,
				setups: entries.filter(entry => entry.items.includes(item)).map(entry => entry.setup)
			}));
		},
		match(candidates, { value, options }) {
			if (options.all === 'true') return [];
			return candidates
				.filter(item => !options.gear_setup || item.setups.includes(options.gear_setup))
				.filter(({ item }) => !value || item.name.toLowerCase().includes(value.toLowerCase()))
				.slice(0, 15)
				.map(({ item, setups }) => ({
					name: options.gear_setup ? item.name : `${item.name} (${setups.join(', ')})`,
					value: item.name
				}));
		}
	})
});

export const ownedItemOption = (filter?: (item: Item) => boolean) =>
	defineOption({
		type: 'String',
		name: 'item',
		description: 'The item you want to pick.',
		required: false,
		autocomplete: cachedAutocomplete({
			async load({ getUser }) {
				const user = await getUser();
				const items = user.bank.items();
				return filter ? items.filter(([item]) => filter(item)) : items;
			},
			match(candidates, { value }) {
				return candidates
					.filter(([item]) => item.name.toLowerCase().includes(value.toLowerCase()))
					.slice(0, 25)
					.map(([item]) => ({ name: item.name, value: item.name }));
			}
		})
	});

export const gearPresetOption: CommandOption = {
	type: 'String',
	name: 'gear_preset',
	description: 'The gear preset you want to select.',
	required: false,
	autocomplete: async ({ value, userId }: StringAutoComplete) => {
		const [presets, userWithBank] = await prisma.$transaction([
			prisma.gearPreset.findMany({
				where: {
					user_id: userId
				}
			}),
			prisma.user.findFirst({
				where: {
					id: userId
				},
				select: {
					bank: true
				}
			})
		]);

		let allPresets: (GlobalPreset | GearPreset)[] = [...presets, ...globalPresets];
		if (value) {
			allPresets = allPresets.filter(_preset => stringSearch(value, _preset));
		}

		const theirBank = new Bank(userWithBank?.bank as ItemBank);

		return allPresets
			.sort((a, b) => b.times_equipped - a.times_equipped)
			.slice(0, 25)
			.map(i => {
				const gear = Gear.fromGearPreset(i);
				const ownsAllItems = theirBank.has(gear.toBank());
				return {
					name: truncateString(`${ownsAllItems ? '🟢' : '🔴'} ${i.name} (${gear.toString()})`, 100),
					value: i.name
				};
			});
	}
};

export const ownedMaterialOption = defineOption({
	name: 'material',
	type: 'String',
	description: 'The type of materials you want to research with.',
	required: true,
	autocomplete: async ({ value, user }: StringAutoComplete) => {
		const bank = user.materialsOwned();
		return materialTypes
			.filter(i => (!value ? true : i.includes(value.toLowerCase())))
			.sort((a, b) => {
				if (bank.has(b)) return 1;
				if (bank.has(a)) return -1;
				return 0;
			})
			.map(i => ({
				name: `${toTitleCase(i)} ${bank.has(i) ? `(${bank.amount(i).toLocaleString()}x Owned)` : ''}`,
				value: i as MaterialType
			}));
	}
});
