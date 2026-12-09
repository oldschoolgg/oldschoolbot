import { EmbedBuilder } from '@oldschoolgg/discord';
import { stringMatches, toTitleCase } from '@oldschoolgg/toolkit';
import { Items } from 'oldschooljs';

import { AutoFarmFilterEnum } from '@/prisma/main/enums.js';
import { choicesOf } from '@/discord/index.js';
import { autoFarm } from '@/lib/minions/functions/autoFarm.js';
import {
	compostBinPlantNameAutoComplete,
	farmingPlantNameAutoComplete,
	farmingPreferredSeedAutoComplete,
	titheFarmBuyRewardAutoComplete
} from '@/lib/skilling/skills/farming/autocompletes.js';
import {
	getFarmingTripDetails,
	getPlantsForPatch,
	getPrimarySeedForPlant,
	parsePreferredSeeds,
	serializePreferredSeeds
} from '@/lib/skilling/skills/farming/autoFarm/preferences.js';
import { CompostTiers, Farming } from '@/lib/skilling/skills/farming/index.js';
import { calcNumOfPatches } from '@/lib/skilling/skills/farming/utils/calcsFarming.js';
import type { FarmingPatchName } from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import type { FarmingSeedPreference } from '@/lib/skilling/skills/farming/utils/types.js';
import { ContractOptions } from '@/lib/skilling/skills/farming/utils/types.js';
import {
	compostBinCommand,
	farmingPlantCommand,
	harvestCommand
} from '@/mahoji/lib/abstracted_commands/farmingCommand.js';
import { farmingContractCommand } from '@/mahoji/lib/abstracted_commands/farmingContractCommand.js';
import {
	titheFarmCommand,
	titheFarmShopCommand,
	titheFarmShopInfoCommand
} from '@/mahoji/lib/abstracted_commands/titheFarmCommand.js';

const autoFarmFilterTexts: Record<AutoFarmFilterEnum, string> = {
	AllFarm: 'All crops will be farmed with the highest available seed',
	Replant: 'Only planted crops will be replanted, using the same seed'
};

function formatPreference(preference: FarmingSeedPreference | undefined, autoFarmFilter: AutoFarmFilterEnum): string {
	if (!preference) {
		return autoFarmFilter === AutoFarmFilterEnum.AllFarm
			? 'not set (AllFarm: highest available)'
			: 'not set (Replant: same crop only)';
	}
	const preferenceText =
		preference.type === 'highest_available'
			? 'highest_available'
			: preference.type === 'empty'
				? 'empty'
				: `seed: ${Items.getItem(preference.seedID)?.name ?? `Item ${preference.seedID}`}`;
	return preference.quantity === undefined ? preferenceText : `${preferenceText}, quantity: ${preference.quantity}`;
}

function buildPreferencesEmbed(
	patchesDetailed: ReturnType<typeof Farming.getFarmingInfoFromUser>['patchesDetailed'],
	preferences: Map<FarmingPatchName, FarmingSeedPreference>,
	preferContract: boolean,
	autoFarmFilter: AutoFarmFilterEnum,
	tripDetails: string
): EmbedBuilder {
	const descriptionLines: string[] = [
		`Filter: ${autoFarmFilter}.`,
		`Contract priority: ${preferContract ? 'enabled' : 'disabled'}.`,
		`Trip details: ${tripDetails}.`
	];
	for (const patch of patchesDetailed) {
		descriptionLines.push(
			`${patch.friendlyName} -> ${formatPreference(preferences.get(patch.patchName), autoFarmFilter)}`
		);
	}

	return new EmbedBuilder().setTitle('Auto-farm preferences').setDescription(descriptionLines.join('\n'));
}

function resolveSeedPreferenceInput(patchName: FarmingPatchName, seedInput: string): FarmingSeedPreference | string {
	const trimmed = seedInput.trim();
	if (trimmed.length === 0) {
		return 'Please specify a seed preference.';
	}
	const normalized = trimmed.toLowerCase().replace(/\s+/g, '_');
	if (normalized === 'highest_available') {
		return { type: 'highest_available' };
	}
	if (normalized === 'empty') {
		return { type: 'empty' };
	}

	const plantsForPatch = getPlantsForPatch(patchName);
	let matchingPlant = plantsForPatch.find(
		plant => stringMatches(plant.name, trimmed) || plant.aliases.some(alias => stringMatches(alias, trimmed))
	);

	if (!matchingPlant) {
		matchingPlant = plantsForPatch.find(plant =>
			plant.inputItems
				.items()
				.some(([item]) => stringMatches(item.name, trimmed) || stringMatches(item.name, normalized))
		);
	}

	if (!matchingPlant) {
		return `I couldn't find a seed or plant matching "${seedInput}" for that patch.`;
	}

	const seedID = getPrimarySeedForPlant(matchingPlant);
	if (!seedID) {
		return `Unable to determine the seed item for ${matchingPlant.name}.`;
	}

	return { type: 'seed', seedID };
}

export const farmingCommand = defineCommand({
	name: 'farming',
	description: 'Allows you to do Farming related things.',
	options: [
		{
			type: 'Subcommand',
			name: 'check_patches',
			description: 'Check which patches you have planted and which ones are ready.',
			required: false
		},
		{
			type: 'Subcommand',
			name: 'plant',
			description: 'Allows you to plant seeds and train Farming.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'plant_name',
					description: 'What do you want to plant?',
					required: false,
					autocomplete: farmingPlantNameAutoComplete
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity you want to plant.',
					required: false,
					min_value: 1
				},
				{
					type: 'Boolean',
					name: 'pay',
					description: 'Pay farmers for protection.',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'auto_farm',
			description: 'Automatically farm any available things you can do.',
			required: false
		},
		{
			type: 'Subcommand',
			name: 'auto_farm_filter',
			description: 'Set which auto farm filter you want to use by default.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'auto_farm_filter_data',
					description: 'The auto farm filter you want to use by default. (default: AllFarm)',
					required: true,
					choices: choicesOf(Object.values(AutoFarmFilterEnum))
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'set_preferred',
			description: 'View or update your per-patch autofarm preferences.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'patch',
					description: 'The patch to view or modify.',
					required: false,
					choices: Farming.farmingPatchNames.map(name => ({
						name: toTitleCase(name.replace(/_/g, ' ')),
						value: name
					}))
				},
				{
					type: 'String',
					name: 'seed',
					description: "Preferred seed (item name, 'highest_available', or 'empty').",
					required: false,
					autocomplete: farmingPreferredSeedAutoComplete
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The maximum number of patches to plant or replant.',
					required: false,
					min_value: 1
				},
				{
					type: 'Boolean',
					name: 'prefer_contract',
					description: 'Prioritize farming contracts when available.',
					required: false
				},
				{
					type: 'String',
					name: 'trip_details',
					description: 'How auto-farm trip results are displayed.',
					required: false,
					choices: [
						{ name: 'Image only', value: 'image' },
						{ name: 'Text only', value: 'text' },
						{ name: 'Both', value: 'both' }
					]
				},
				{
					type: 'Boolean',
					name: 'reset_all',
					description: 'Clear all saved per-patch seed preferences.',
					required: false
				},
				{
					type: 'Boolean',
					name: 'reset_patch',
					description: 'Clear the saved seed preference for the selected patch.',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'default_compost',
			description: 'Set which compost you want to use by default.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'compost',
					description: 'The compost you want to use by default.',
					required: true,
					choices: CompostTiers.map(i => ({ name: i.item.name, value: i.item.name }))
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'always_pay',
			description: 'Toggle always paying farmers for protection.',
			required: false
		},
		{
			type: 'Subcommand',
			name: 'harvest',
			description: 'Allows you to harvest patches without replanting.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'patch_name',
					description: 'The patches you want to harvest.',
					required: true,
					choices: Farming.farmingPatchNames.map(i => ({ name: i, value: i }))
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'tithe_farm',
			description: 'Allows you to do the Tithe Farm minigame.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'buy_reward',
					description: 'Buy a Tithe Farm reward.',
					required: false,
					autocomplete: titheFarmBuyRewardAutoComplete
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity of this reward you want to buy.',
					required: false,
					min_value: 1
				},
				{
					type: 'Boolean',
					name: 'show_info',
					description: 'Shows your Tithe Farm points and all reward costs.',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'compost_bin',
			description: 'Allows you to make compost from crops.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'plant_name',
					description: 'The plant you want to put in the Compost Bins.',
					required: true,
					autocomplete: compostBinPlantNameAutoComplete
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity you want to put in.',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'contract',
			description: 'Allows you to do Farming Contracts.',
			required: false,
			options: [
				{
					type: 'String',
					name: 'input',
					description: 'The input you want to give.',
					required: false,
					choices: choicesOf(ContractOptions)
				}
			]
		}
	],
	run: async ({ user, options, interaction, channelId }) => {
		await interaction.defer();
		const { patchesDetailed, patches } = Farming.getFarmingInfoFromUser(user);

		if (options.auto_farm) {
			return autoFarm(user, patchesDetailed, patches, interaction);
		}
		if (options.always_pay) {
			const isEnabled = user.user.minion_defaultPay;
			await user.update({
				minion_defaultPay: !isEnabled
			});
			return `'Always pay farmers' is now ${!isEnabled ? 'enabled' : 'disabled'}.`;
		}
		if (options.default_compost) {
			const tier = CompostTiers.find(i => stringMatches(i.name, options.default_compost?.compost));
			if (!tier) return 'Invalid tier.';
			await user.update({
				minion_defaultCompostToUse: tier.name
			});
			return `You will now use ${tier.item.name} by default.`;
		}
		if (options.auto_farm_filter) {
			const autoFarmFilterString = Object.values(AutoFarmFilterEnum).find(
				i => i === options.auto_farm_filter?.auto_farm_filter_data
			);
			if (!autoFarmFilterString) return 'Invalid auto farm filter.';
			const autoFarmFilter = autoFarmFilterString as AutoFarmFilterEnum;

			await user.update({
				auto_farm_filter: autoFarmFilter
			});

			return `${autoFarmFilter} filter is now enabled when autofarming: ${autoFarmFilterTexts[autoFarmFilter]}.`;
		}
		if (options.set_preferred) {
			const rawPreferences = user.user.minion_farmingPreferredSeeds;
			const preferenceMap = parsePreferredSeeds(rawPreferences);
			let tripDetails = getFarmingTripDetails(rawPreferences);
			let preferContractCurrent = Boolean(user.user.minion_farmingPreferredContract);
			const autoFarmFilter = user.autoFarmFilter ?? AutoFarmFilterEnum.AllFarm;
			const responses: string[] = [];
			const patchNameInput = options.set_preferred.patch as FarmingPatchName | undefined;
			const seedInput = options.set_preferred.seed ?? undefined;
			const quantityInput = options.set_preferred.quantity ?? undefined;
			const preferContractInput = options.set_preferred.prefer_contract;
			const tripDetailsInput = options.set_preferred.trip_details;
			const resetAllInput = Boolean(options.set_preferred.reset_all);
			const resetPatchInput = Boolean(options.set_preferred.reset_patch);

			if (
				resetAllInput &&
				(patchNameInput || seedInput || quantityInput !== undefined || resetPatchInput || tripDetailsInput)
			) {
				return 'You cannot use reset_all with patch, seed, quantity, reset_patch, or trip_details options.';
			}
			if (resetPatchInput && (seedInput || quantityInput !== undefined)) {
				return 'You cannot use reset_patch with a seed or quantity option.';
			}
			if (resetPatchInput && !patchNameInput) {
				return 'You must provide a patch when clearing one saved preference.';
			}
			if (tripDetailsInput === 'image' || tripDetailsInput === 'text' || tripDetailsInput === 'both') {
				tripDetails = tripDetailsInput;
				await user.update({
					minion_farmingPreferredSeeds: serializePreferredSeeds(preferenceMap, tripDetails)
				});
				responses.push(`Auto-farm trip details are now ${tripDetails}.`);
			}

			if (typeof preferContractInput === 'boolean') {
				if (preferContractInput !== preferContractCurrent) {
					await user.update({
						minion_farmingPreferredContract: preferContractInput
					});
					preferContractCurrent = preferContractInput;
				}
				responses.push(`Contract priority is now ${preferContractInput ? 'enabled' : 'disabled'}.`);
			}

			if (resetAllInput) {
				preferenceMap.clear();
				await user.update({
					minion_farmingPreferredSeeds: serializePreferredSeeds(preferenceMap, tripDetails)
				});
				responses.push('Cleared all saved per-patch seed preferences.');
			}

			if (!patchNameInput && !seedInput && quantityInput === undefined && !resetAllInput && !resetPatchInput) {
				const embed = buildPreferencesEmbed(
					patchesDetailed,
					preferenceMap,
					preferContractCurrent,
					autoFarmFilter,
					tripDetails
				);
				if (responses.length > 0) {
					return { content: responses.join('\n'), embeds: [embed] };
				}
				return { embeds: [embed] };
			}

			if (!patchNameInput && (seedInput || quantityInput !== undefined)) {
				return 'You must provide a patch when setting a seed or quantity preference.';
			}

			if (patchNameInput) {
				const patchData = patchesDetailed.find(patch => patch.patchName === patchNameInput);
				if (!patchData) {
					return 'Invalid patch.';
				}
				if (quantityInput !== undefined) {
					const maximumQuantity = Math.max(
						...getPlantsForPatch(patchData.patchName).map(
							plant => calcNumOfPatches(plant, user, user.QP)[0]
						)
					);
					if (!Number.isSafeInteger(quantityInput) || quantityInput < 1 || quantityInput > maximumQuantity) {
						return `Quantity for ${patchData.friendlyName} must be between 1 and ${maximumQuantity}.`;
					}
				}

				if (resetPatchInput) {
					preferenceMap.delete(patchData.patchName);
					await user.update({
						minion_farmingPreferredSeeds: serializePreferredSeeds(preferenceMap, tripDetails)
					});

					responses.push(`Cleared saved preference for ${patchData.friendlyName}.`);
					responses.push(
						`${patchData.friendlyName} -> ${formatPreference(
							preferenceMap.get(patchData.patchName),
							autoFarmFilter
						)}`
					);
					return responses.join('\n');
				}

				if (!seedInput && quantityInput === undefined) {
					const summary = `${patchData.friendlyName} -> ${formatPreference(
						preferenceMap.get(patchData.patchName),
						autoFarmFilter
					)}`;
					if (responses.length > 0) {
						responses.push(summary);
						return responses.join('\n');
					}
					return summary;
				}

				let resolvedPreference = preferenceMap.get(patchData.patchName);
				if (seedInput) {
					const existingQuantity = resolvedPreference?.quantity;
					const resolvedSeedPreference = resolveSeedPreferenceInput(patchData.patchName, seedInput);
					if (typeof resolvedSeedPreference === 'string') {
						return resolvedSeedPreference;
					}
					resolvedPreference =
						existingQuantity === undefined
							? resolvedSeedPreference
							: { ...resolvedSeedPreference, quantity: existingQuantity };
				}
				if (!resolvedPreference) {
					return 'You must set a seed preference before setting its quantity.';
				}
				resolvedPreference =
					quantityInput === undefined
						? resolvedPreference
						: { ...resolvedPreference, quantity: quantityInput };

				preferenceMap.set(patchData.patchName, resolvedPreference);
				await user.update({
					minion_farmingPreferredSeeds: serializePreferredSeeds(preferenceMap, tripDetails)
				});

				const summary = `${patchData.friendlyName} -> ${formatPreference(resolvedPreference, autoFarmFilter)}`;
				responses.push(summary);
				return responses.join('\n');
			}

			if (responses.length > 0) {
				return responses.join('\n');
			}
		}
		if (options.plant) {
			if (!options.plant.plant_name) {
				return Farming.userGrowingProgressStr(patchesDetailed, user);
			}
			if (stringMatches('Auto Farm', options.plant.plant_name)) {
				return autoFarm(user, patchesDetailed, patches, interaction);
			}
			return farmingPlantCommand({
				user,
				interaction,
				channelId,
				plantName: options.plant.plant_name,
				quantity: options.plant.quantity ?? null,
				autoFarmed: false,
				pay: Boolean(options.plant.pay)
			});
		}
		if (options.harvest) {
			return harvestCommand({
				user: user,
				seedType: options.harvest.patch_name,
				interaction,
				channelId
			});
		}
		if (options.tithe_farm) {
			if (options.tithe_farm.show_info) {
				return titheFarmShopInfoCommand(user);
			}
			if (options.tithe_farm.buy_reward) {
				return titheFarmShopCommand(
					interaction,
					user,
					options.tithe_farm.buy_reward,
					options.tithe_farm.quantity
				);
			}
			return titheFarmCommand(user, channelId);
		}
		if (options.compost_bin) {
			return compostBinCommand(interaction, user, options.compost_bin.plant_name, options.compost_bin.quantity);
		}
		if (options.contract) {
			return farmingContractCommand(user, options.contract.input);
		}

		return Farming.userGrowingProgressStr(patchesDetailed, user);
	}
});
