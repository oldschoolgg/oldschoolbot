import { EquipmentSlot, type GearSetup, type GearSetupType, GearSetupTypes, isValidGearSetup } from '@oldschoolgg/gear';
import { cleanString, stringMatches } from '@oldschoolgg/toolkit';
import { Items } from 'oldschooljs';

import { allEquippableItems, choicesOf, defineOption, gearPresetOption, gearSetupOption } from '@/discord/index.js';
import { globalPresets } from '@/lib/gear/gearPresets.js';
import { Gear } from '@/lib/structures/Gear.js';
import { isValidNickname } from '@/lib/util/smallUtils.js';
import { gearEquipCommand } from '@/mahoji/lib/abstracted_commands/gearCommands.js';

type InputGear = Partial<Record<EquipmentSlot, string | undefined>>;
type ParsedInputGear = Partial<Record<EquipmentSlot, number>>;
function parseInputGear(inputGear: InputGear) {
	const gear: ParsedInputGear = {};
	const remove: EquipmentSlot[] = [];
	for (const [key, val] of Object.entries(inputGear)) {
		if (val?.toLowerCase() === 'none') {
			remove.push(key as EquipmentSlot);
			continue;
		}
		const item = Items.getItem(val);
		if (item && item.equipment?.slot === key) {
			gear[key as EquipmentSlot] = item.id;
		}
	}
	return { gear, remove };
}

export async function createOrEditGearSetup(
	user: MUser,
	setupToCopy: GearSetupType | undefined,
	name: string,
	isUpdating: boolean,
	gearInput: InputGear,
	pinned_setup: GearSetupType | 'reset' | undefined
) {
	if (name) {
		name = cleanString(name).toLowerCase();
	}
	if (!name) return "You didn't supply a name.";
	if (name.length > 24) return 'Gear preset names must be less than 25 characters long.';
	if (!isUpdating && !isValidNickname(name)) {
		return 'Invalid name.';
	}

	if (setupToCopy && !isValidGearSetup(setupToCopy)) {
		return "That's not a valid gear setup.";
	}

	const userPresets = await prisma.gearPreset.findMany({ where: { user_id: user.id } });
	const existingPreset = userPresets.find(pre => stringMatches(pre.name, name));
	if (existingPreset && !isUpdating) {
		return `You already have a gear preset called \`${name}\`.`;
	}
	if (!existingPreset && isUpdating) {
		return 'You cant update a gearpreset you dont have.';
	}
	if (existingPreset) name = existingPreset.name;

	const max = await user.calcMaxGearPresets();
	if (userPresets.length >= max && !isUpdating) {
		return `The maximum amount of gear presets you can have is ${max}, you can unlock more slots by becoming a patron!`;
	}

	const { gear: parsedInputGear, remove: forceRemove } = parseInputGear(gearInput);
	let gearSetup: Gear | GearSetup | null = null;
	if (setupToCopy) {
		gearSetup = user.gear[setupToCopy];
	} else if (isUpdating) {
		gearSetup = Gear.fromGearPreset(existingPreset!);
	}

	// This is required to enable removal of items while editing
	for (const slot of forceRemove) {
		if (gearSetup !== null) gearSetup.set(slot, null);
	}

	const gearData = {
		head: parsedInputGear.head ?? gearSetup?.get('head')?.item ?? null,
		neck: parsedInputGear.neck ?? gearSetup?.get('neck')?.item ?? null,
		body: parsedInputGear.body ?? gearSetup?.get('body')?.item ?? null,
		legs: parsedInputGear.legs ?? gearSetup?.get('legs')?.item ?? null,
		cape: parsedInputGear.cape ?? gearSetup?.get('cape')?.item ?? null,
		two_handed: parsedInputGear['2h'] ?? gearSetup?.get('2h')?.item ?? null,
		hands: parsedInputGear.hands ?? gearSetup?.get('hands')?.item ?? null,
		feet: parsedInputGear.feet ?? gearSetup?.get('feet')?.item ?? null,
		shield: parsedInputGear.shield ?? gearSetup?.get('shield')?.item ?? null,
		weapon: parsedInputGear.weapon ?? gearSetup?.get('weapon')?.item ?? null,
		ring: parsedInputGear.ring ?? gearSetup?.get('ring')?.item ?? null,
		ammo: parsedInputGear.ammo ?? gearSetup?.get('ammo')?.item ?? null,
		ammo_qty: gearSetup?.get('ammo')?.quantity ?? null,
		pinned_setup: !pinned_setup || pinned_setup === 'reset' ? undefined : pinned_setup
	};

	if (gearData.two_handed !== null) {
		gearData.shield = null;
		gearData.weapon = null;
	}

	const preset = await prisma.gearPreset.upsert({
		where: {
			user_id_name: {
				user_id: user.id,
				name
			}
		},
		update: {
			...gearData
		},
		create: {
			...gearData,
			name,
			user_id: user.id
		}
	});

	return `Successfully ${isUpdating ? 'updated the' : 'made a new'} preset called \`${preset.name}\`.`;
}
const slotOptions = Object.values(EquipmentSlot).map(slot =>
	defineOption({
		type: 'String',
		name: slot,
		description: `The item you want to put in the ${slot} slot in this gear setup.`,
		required: false,
		autocomplete: async ({ value, options }: StringAutoComplete) => {
			const twoHandedItem = Items.getItem(options[EquipmentSlot.TwoHanded]);
			const blockedByTwoHanded =
				(slot === EquipmentSlot.Weapon || slot === EquipmentSlot.Shield) &&
				twoHandedItem?.equipment?.slot === EquipmentSlot.TwoHanded;
			const matchingItems = blockedByTwoHanded
				? []
				: (value
						? allEquippableItems.filter(i => i.name.toLowerCase().includes(value.toLowerCase()))
						: allEquippableItems
					)
						.filter(i => i.equipment?.slot === slot)
						.slice(0, 20)
						.map(i => ({ name: i.name, value: i.name }));
			if (!value || 'none'.includes(value.toLowerCase())) {
				matchingItems.unshift({ name: 'None', value: 'none' });
				if (matchingItems.length > 20) matchingItems.pop();
			}
			return matchingItems;
		}
	})
);

const setupOption = choicesOf([...GearSetupTypes, 'reset']);

export const gearPresetsCommand = defineCommand({
	name: 'gearpresets',
	description: 'Create, view, edit, equip, or delete gear presets.',
	options: [
		{
			type: 'Subcommand',
			name: 'view',
			description: 'View a saved or global gear preset.',
			options: [
				{
					...gearPresetOption,
					name: 'preset',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'equip',
			description: 'Equip a preset to one of your gear setups.',
			options: [
				{
					...gearSetupOption,
					required: true
				},
				{
					...gearPresetOption,
					name: 'preset',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'create',
			description: 'Create a new gear preset.',
			options: [
				{
					type: 'String',
					name: 'name',
					required: true,
					description: 'The name to give this preset.'
				},
				{
					...gearSetupOption,
					required: false,
					name: 'copy_setup',
					description: 'Pick a setup to copy/use for this preset.'
				},
				...slotOptions,
				{
					type: 'String',
					required: false,
					name: 'pinned_setup',
					description: 'Pick a setup to pin this setup too.',
					choices: choicesOf(GearSetupTypes)
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'edit',
			description: 'Edit an existing gear preset.',
			options: [
				{
					type: 'String',
					name: 'gear_preset',
					description: 'The gear preset you want to select.',
					required: true,
					autocomplete: async ({ value, userId }: StringAutoComplete) => {
						const presets = await prisma.gearPreset.findMany({
							where: {
								user_id: userId
							},
							select: {
								name: true
							}
						});
						return presets
							.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
							.map(i => ({ name: i.name, value: i.name }));
					}
				},
				{
					...gearSetupOption,
					required: false,
					name: 'copy_setup',
					description: 'Pick a setup to copy over this preset.'
				},
				...slotOptions,
				{
					type: 'String',
					required: false,
					name: 'pinned_setup',
					description: 'Pick a setup to pin this setup too.',
					choices: setupOption
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'delete',
			description: 'Delete an existing gear preset.',
			options: [
				{
					type: 'String',
					name: 'preset',
					description: 'The gear preset you want to delete.',
					required: false,
					autocomplete: async ({ value, userId }: StringAutoComplete) => {
						const presets = await prisma.gearPreset.findMany({
							where: {
								user_id: userId
							},
							select: {
								name: true
							}
						});
						return presets
							.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
							.map(i => ({ name: i.name, value: i.name }));
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'help',
			description: 'Learn how to use gear presets.'
		}
	],
	run: async ({ options, user, interaction }) => {
		if (options.help) {
			return 'Use `/gearpresets create` to save a named loadout, `/gearpresets edit` to change it, and `/gearpresets equip` to put it in a gear setup. Presets can be deleted with `/gearpresets delete`; `/gearpresets view` previews one. Disco Bloodbath creates empty Fashion presets you can fill: `discofuture`, `discoragdoll`, and `discoanti`.';
		}
		if (options.create) {
			return createOrEditGearSetup(
				user,
				options.create.copy_setup,
				options.create.name,
				false,
				options.create,
				options.create.pinned_setup
			);
		}
		if (options.edit) {
			return createOrEditGearSetup(
				user,
				options.edit.copy_setup,
				options.edit.gear_preset,
				true,
				options.edit,
				options.edit.pinned_setup
			);
		}
		if (options.delete) {
			const preset = await prisma.gearPreset.findFirst({
				where: { user_id: user.id, name: options.delete.preset }
			});
			if (!preset) {
				return "You don't have a gear preset with that name.";
			}

			await prisma.gearPreset.delete({
				where: {
					user_id_name: {
						user_id: user.id,
						name: preset.name
					}
				}
			});

			return `Successfully deleted your preset called \`${options.delete.preset}\`.`;
		}
		if (options.equip) {
			return gearEquipCommand({
				interaction,
				user,
				setup: options.equip.gear_setup,
				item: undefined,
				items: undefined,
				preset: options.equip.preset,
				quantity: undefined,
				unEquippedItem: undefined,
				auto: undefined
			});
		}
		if (options.view) {
			const preset =
				(await prisma.gearPreset.findFirst({
					where: { user_id: user.id, name: options.view.preset }
				})) || globalPresets.find(i => stringMatches(i.name, options.view?.preset ?? ''));
			if (!preset) return "You don't have a preset with that name.";
			const image = await user.generateGearImage({ gearSetup: new Gear(preset) });
			return { files: [{ buffer: image, name: 'preset.jpg' }] };
		}

		return 'Invalid command.';
	}
});
