import { clAdjustedDroprate } from '@/lib/bso/bsoUtil.js';
import { customPetRolls, plopperBaseRate } from '@/lib/bso/globalDroprates.js';
import { MysteryBoxes } from '@/lib/bso/openables/tables.js';
import { mutations } from '@/lib/bso/skills/farming/mutations.js';
import { InventionID, inventionBoosts, inventionItemBoost } from '@/lib/bso/skills/invention/inventions.js';

import type { IFarmingContract } from '@oldschoolgg/schemas';
import { Emoji, Events, Time } from '@oldschoolgg/toolkit';
import { MathRNG, type RNGProvider } from 'node-rng';
import { Bank, Items, increaseBankQuantitesByPercent, itemID, Monsters } from 'oldschooljs';

import type { CropUpgradeType } from '@/prisma/main/enums.js';
import chatHeadImage from '@/lib/canvas/chatHeadImage.js';
import { combatAchievementTripEffect } from '@/lib/combat_achievements/combatAchievements.js';
import { BitField } from '@/lib/constants.js';
import { Farming, type PatchTypes } from '@/lib/skilling/skills/farming/index.js';
import {
	farmingBoostMessages,
	formatFarmingBoosts,
	formatNoTreeRemovalPaymentNeeded,
	formatTreeRemovalPayment,
	formatTreeRemovalPrepaid,
	formatTreeRemovalRefund
} from '@/lib/skilling/skills/farming/utils/farmingFormatters.js';
import { getFarmingKeyFromName } from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import type { FarmingActivityTaskOptions, MonsterActivityTaskOptions } from '@/lib/types/minions.js';
import { assert } from '@/lib/util/logError.js';
import { skillingPetDropRate } from '@/lib/util.js';

const MAX_DEATH_ROLLS = 50;

export type FarmingStepAttachment = Awaited<ReturnType<typeof chatHeadImage>>;

type FarmingStepXPMessageSkill = 'farming' | 'woodcutting' | 'herblore';

export interface FarmingStepXPBreakdown {
	planting: number;
	harvest: number;
	checkHealth: number;
	rake: number;
	bonus: number;
	totalFarming: number;
	woodcutting: number;
	herblore: number;
}

export interface FarmingStepSummary {
	planted?: { itemName: string; quantity: number };
	harvested?: { itemName: string; quantity: number; alive: number; died: number };
	reminder?: string;
	payNote?: string;
	duration: number;
	xp: FarmingStepXPBreakdown;
	xpMessages: Partial<Record<FarmingStepXPMessageSkill, string>>;
	boosts?: string[];
	contractCompleted?: boolean;
	attachmentMessage?: string;
}

export interface FarmingStepResult {
	message: string;
	loot: Bank | null;
	attachment?: FarmingStepAttachment;
	summary?: FarmingStepSummary;
	stopChain?: boolean;
}

interface ExecuteFarmingStepOptions {
	user: MUser;
	channelID: string;
	data: FarmingActivityTaskOptions;
	rng?: RNGProvider;
}

type FarmingPlant = (typeof Farming.Plants)[number];

interface PlantingOnlyOptions {
	user: MUser;
	plant: FarmingPlant;
	quantity: number;
	upgradeType: CropUpgradeType | null;
	payment: FarmingActivityTaskOptions['payment'];
	duration: number;
	compostXp: number;
	bonusXpMultiplier: number;
	ensurePid: () => Promise<void>;
	currentDate: number;
	plantingPid: { value: number | null };
	seedType: FarmingPlant['seedType'];
}

interface PatchSurvivalModifiers {
	lives: number;
	chanceOfDeathReduction: number;
}

interface HarvestLootResult {
	loot: Bank;
	harvestXp: number;
	herbloreXp: number;
	cropYield: number;
	rakeXp: number;
}

interface AwardHarvestXPResult {
	bonusXP: number;
	farmingXPAmount: number;
	woodcuttingXPAmount: number;
	herbloreXPAmount: number;
	xpMessages: Partial<Record<FarmingStepXPMessageSkill, string>>;
	xpRes: string;
	wcXP: string;
}

interface ContractCompletionResult {
	completed: boolean;
	message?: string;
}

function getCompostXp(upgradeType: CropUpgradeType | null): number {
	if (upgradeType === 'compost') return 18;
	if (upgradeType === 'supercompost') return 26;
	if (upgradeType === 'ultracompost') return 36;
	return 0;
}

const plopperBoostPercent = 100;

async function applyFarmingLootBoosts({
	user,
	method,
	plant,
	quantity,
	loot,
	boosts
}: {
	user: MUser;
	method: 'harvest' | 'plant';
	plant: FarmingPlant;
	quantity: number;
	loot: Bank;
	boosts: string[];
}) {
	let bonusPercentage = 0;
	if (user.allItemsOwned.has('Plopper')) {
		bonusPercentage += plopperBoostPercent;
		boosts.push(`${plopperBoostPercent}% for Plopper`);
	}

	if (user.hasEquippedOrInBank('Farming master cape')) {
		bonusPercentage += 100;
		boosts.push('100% for Farming master cape');
	}

	if (method === 'harvest' && user.hasEquippedOrInBank(['Arcane harvester']) && !plant.noArcaneHarvester) {
		const boostRes = await inventionItemBoost({
			user,
			inventionID: InventionID.ArcaneHarvester,
			duration: plant.level * Time.Second * quantity
		});
		if (boostRes.success) {
			bonusPercentage += inventionBoosts.arcaneHarvester.harvestBoostPercent;
			boosts.push(
				`${inventionBoosts.arcaneHarvester.harvestBoostPercent}% bonus yield from Arcane Harvester (${boostRes.messages})`
			);
		}
	}

	increaseBankQuantitesByPercent(loot, bonusPercentage);
}

function calculateEquipmentModifiers(user: MUser): {
	baseBonus: number;
	bonusXpMultiplier: number;
	boosts: string[];
} {
	let baseBonus = 1;
	let bonusXpMultiplier = 0;
	let farmersPiecesCheck = 0;
	let farmersBonusPercent = 0;
	const boosts: string[] = [];

	if (user.hasEquippedOrInBank('Magic secateurs')) {
		baseBonus += 0.1;
		boosts.push(farmingBoostMessages.magicSecateursYield);
	}

	if (user.hasEquippedOrInBank('Farming cape')) {
		baseBonus += 0.05;
		boosts.push(farmingBoostMessages.farmingCapeYield);
	}

	const addFarmersBonus = (bonus: number, countPiece = true) => {
		bonusXpMultiplier += bonus;
		farmersBonusPercent += bonus * 100;
		if (countPiece) {
			farmersPiecesCheck += 1;
		}
	};

	if (user.hasEquippedOrInBank("Farmer's strawhat")) {
		addFarmersBonus(0.004);
	}
	if (user.hasEquippedOrInBank("Farmer's jacket") || user.hasEquippedOrInBank("Farmer's shirt")) {
		addFarmersBonus(0.008);
	}
	if (user.hasEquippedOrInBank("Farmer's boro trousers")) {
		addFarmersBonus(0.006);
	}
	if (user.hasEquippedOrInBank("Farmer's boots")) {
		addFarmersBonus(0.002);
	}
	if (farmersPiecesCheck === 4) {
		addFarmersBonus(0.005, false);
	}

	if (farmersBonusPercent > 0) {
		const formattedBonus = Number.isInteger(farmersBonusPercent)
			? farmersBonusPercent.toString()
			: farmersBonusPercent.toFixed(1).replace(/\.0$/, '');
		boosts.push(`Farmer's outfit: +${formattedBonus}% bonus XP`);
	}

	return { baseBonus, bonusXpMultiplier, boosts };
}

function calculatePatchSurvivalModifiers(patchType: PatchTypes.IPatchData): PatchSurvivalModifiers {
	let lives = 3;
	let chanceOfDeathReduction = 1;

	if (patchType.lastUpgradeType === 'compost') {
		lives += 1;
		chanceOfDeathReduction = 1 / 2;
	} else if (patchType.lastUpgradeType === 'supercompost') {
		lives += 2;
		chanceOfDeathReduction = 1 / 5;
	} else if (patchType.lastUpgradeType === 'ultracompost') {
		lives += 3;
		chanceOfDeathReduction = 1 / 10;
	}

	if (patchType.lastPayment) chanceOfDeathReduction = 0;

	return { lives, chanceOfDeathReduction };
}

async function handlePlantingOnlyStep(options: PlantingOnlyOptions): Promise<FarmingStepResult> {
	const {
		user,
		plant,
		quantity,
		upgradeType,
		payment,
		duration,
		compostXp,
		bonusXpMultiplier,
		ensurePid,
		currentDate,
		plantingPid,
		seedType
	} = options;

	const loot = new Bank();
	const rakeXp = quantity * 4 * 3;
	const plantXp = quantity * (plant.plantXp + compostXp);
	const farmingXpReceived = plantXp + rakeXp;

	loot.add('Weeds', quantity * 3);

	let message = `${user}, ${user.minionName} finished raking ${quantity} patches and planting ${quantity}x ${
		plant.name
	}.\n\nYou received ${plantXp.toLocaleString()} XP from planting and ${rakeXp.toLocaleString()} XP from raking for a total of ${farmingXpReceived.toLocaleString()} Farming XP.`;

	const bonusXP = Math.floor(farmingXpReceived * bonusXpMultiplier);
	if (bonusXP > 0) {
		message += ` You received an additional ${bonusXP.toLocaleString()} in bonus XP.`;
	}

	const farmingXPAmount = Math.floor(farmingXpReceived + bonusXP);
	const farmingXPParams = {
		skillName: 'farming',
		amount: farmingXPAmount,
		duration
	} as const;
	const farmingXPResult = await user.addXP(farmingXPParams);
	if (farmingXPResult.length > 0) {
		message += `\n${farmingXPResult}`;
	}

	const lootBoosts: string[] = [];
	await applyFarmingLootBoosts({
		user,
		method: 'plant',
		plant,
		quantity,
		loot,
		boosts: lootBoosts
	});
	if (loot.has('Plopper')) {
		loot.set('Plopper', 1);
	}

	if (loot.length > 0) {
		message += `\n\nYou received: ${loot}.`;
	}

	await ClientSettings.updateBankSetting('farming_loot_bank', loot);
	await user.transactItems({
		collectionLog: true,
		itemsToAdd: loot
	});

	await ensurePid();

	const newPatch: PatchTypes.PatchData = {
		lastPlanted: plant.name,
		patchPlanted: true,
		plantTime: currentDate,
		lastQuantity: quantity,
		lastUpgradeType: upgradeType,
		lastPayment: payment ?? false,
		pid: plantingPid.value ?? undefined
	};

	await user.update({
		[getFarmingKeyFromName(seedType)]: newPatch
	});

	const reminder = `${user.minionName} tells you to come back after your plants have finished growing!`;
	message += `\n\n${reminder}`;

	const summary: FarmingStepSummary = {
		planted: { itemName: plant.name, quantity },
		reminder,
		xp: {
			planting: plantXp,
			harvest: 0,
			checkHealth: 0,
			rake: rakeXp,
			bonus: bonusXP,
			totalFarming: Math.floor(farmingXPParams.amount),
			woodcutting: 0,
			herblore: 0
		},
		duration,
		xpMessages: farmingXPResult.length > 0 ? { farming: farmingXPResult } : {},
		boosts: lootBoosts.length > 0 ? lootBoosts : undefined
	};

	return { message, loot: loot.length > 0 ? loot : null, summary };
}

function calculateAlivePlants(
	rng: RNGProvider,
	plantToHarvest: FarmingPlant,
	patchType: PatchTypes.IPatchData,
	survivalModifiers: PatchSurvivalModifiers
): number {
	let quantityDead = 0;
	const deathRolls: { plant: number; stage: number; roll: number }[] = [];
	let plantIndex = 0;
	while (plantIndex < patchType.lastQuantity && deathRolls.length < MAX_DEATH_ROLLS) {
		for (let j = 0; j < plantToHarvest.numOfStages - 1; j++) {
			const roll = rng.randFloat(0, 1);
			deathRolls.push({ plant: plantIndex + 1, stage: j + 1, roll });
			const scaled = Math.floor(plantToHarvest.chanceOfDeath * survivalModifiers.chanceOfDeathReduction);
			const rollThreshold = scaled / 128;
			if (roll < rollThreshold) {
				quantityDead++;
				break;
			}
			if (deathRolls.length >= MAX_DEATH_ROLLS) break;
		}
		plantIndex++;
		if (deathRolls.length >= MAX_DEATH_ROLLS) break;
	}
	if (plantIndex < patchType.lastQuantity || deathRolls.length >= MAX_DEATH_ROLLS) {
		const scaled = Math.floor(plantToHarvest.chanceOfDeath * survivalModifiers.chanceOfDeathReduction);
		const rollThreshold = scaled / 128;
		Logging.logDebug(
			[
				`Farming survival-roll safety cap reached for ${plantToHarvest.name}.`,
				`Recorded ${deathRolls.length} rolls with deathChance=${rollThreshold}.`,
				'For each growth stage, roll < deathChance means the plant dies; roll >= deathChance survives that stage.',
				`Rolls: ${JSON.stringify(deathRolls)}`
			].join(' ')
		);
	}

	return Math.max(0, plantIndex - quantityDead);
}

async function calculateHarvestLoot(options: {
	rng: RNGProvider;
	user: MUser;
	plantToHarvest: FarmingPlant;
	patchType: PatchTypes.IPatchData;
	quantity: number;
	alivePlants: number;
	baseBonus: number;
	currentFarmingLevel: number;
	survivalModifiers: PatchSurvivalModifiers;
}): Promise<HarvestLootResult | null> {
	const {
		rng,
		user,
		plantToHarvest,
		patchType,
		quantity,
		alivePlants,
		baseBonus,
		currentFarmingLevel,
		survivalModifiers
	} = options;
	const loot = new Bank();
	let harvestXp = 0;
	let herbloreXp = 0;
	let cropYield = 0;
	let rakeXp = 0;

	const shouldCleanHerb =
		plantToHarvest.herbXp !== undefined &&
		user.bitfield.includes(BitField.CleanHerbsFarming) &&
		user.skillsAsLevels.herblore >= plantToHarvest.herbLvl!;

	if (!plantToHarvest.givesCrops) {
		return { loot, harvestXp, herbloreXp, cropYield, rakeXp };
	}

	let cropToHarvest = plantToHarvest.outputCrop;
	if (shouldCleanHerb) {
		cropToHarvest = plantToHarvest.cleanHerbCrop;
	}
	if (plantToHarvest.variableYield) {
		cropYield = Farming.calcVariableYield(
			rng,
			plantToHarvest,
			patchType.lastUpgradeType,
			currentFarmingLevel,
			alivePlants
		);
	} else if (plantToHarvest.fixedOutput) {
		if (!plantToHarvest.fixedOutputAmount) return null;
		cropYield = plantToHarvest.fixedOutputAmount * alivePlants;
	} else {
		let lives = survivalModifiers.lives;
		const plantChanceFactor =
			Math.floor(
				Math.floor(
					plantToHarvest.chance1 +
						(plantToHarvest.chance99 - plantToHarvest.chance1) * ((user.skillsAsLevels.farming - 1) / 98)
				) * baseBonus
			) + 1;

		const rawChanceToSaveLife = (plantChanceFactor + 1) / 256;
		const chanceToSaveLife = Number.isFinite(rawChanceToSaveLife)
			? Math.min(0.95, Math.max(0, rawChanceToSaveLife))
			: 0;

		if (plantToHarvest.seedType === 'bush') lives = 4;
		cropYield = 0;
		const livesHolder = lives;
		for (let k = 0; k < alivePlants; k++) {
			lives = livesHolder;
			const lifeRolls: number[] = [];
			while (lives > 0 && lifeRolls.length < MAX_DEATH_ROLLS) {
				const roll = rng.randFloat(0, 1);
				lifeRolls.push(roll);
				if (roll > chanceToSaveLife) {
					lives -= 1;
					cropYield += 1;
				} else {
					cropYield += 1;
				}
			}
			if (lives > 0 && lifeRolls.length >= MAX_DEATH_ROLLS) {
				Logging.logDebug(
					[
						`Farming life-roll safety cap reached for ${plantToHarvest.name} (plant ${k + 1}/${alivePlants}).`,
						`Recorded ${lifeRolls.length} rolls with chanceToSaveLife=${chanceToSaveLife}.`,
						'For each roll, roll > chanceToSaveLife consumes one life; roll <= chanceToSaveLife saves the life.',
						'Both outcomes add one crop; saved lives repeat until a life is consumed.',
						`Rolls: ${JSON.stringify(lifeRolls)}`
					].join(' ')
				);
			}
		}
	}

	loot.add(cropToHarvest, cropYield);
	if (quantity > patchType.lastQuantity) {
		const additionalPatches = quantity - patchType.lastQuantity;
		loot.add('Weeds', additionalPatches * 3);
		rakeXp += additionalPatches * 12;
	}

	if (shouldCleanHerb && plantToHarvest.herbXp) {
		herbloreXp = cropYield * plantToHarvest.herbXp;
		const uncleanedHerbLoot = new Bank().add(plantToHarvest.outputCrop, cropYield);
		await user.addItemsToCollectionLog({ itemsToAdd: uncleanedHerbLoot });
		const cleanedHerbLoot = new Bank().add(plantToHarvest.cleanHerbCrop, cropYield);
		await user.statsBankUpdate('herbs_cleaned_while_farming_bank', cleanedHerbLoot);
	}

	if (plantToHarvest.name === 'Limpwurt') {
		harvestXp = plantToHarvest.harvestXp * alivePlants;
	} else {
		harvestXp = cropYield * plantToHarvest.harvestXp;
	}

	return { loot, harvestXp, herbloreXp, cropYield, rakeXp };
}

interface TreeRemovalResult {
	chopped: boolean;
	payStr: string;
	harvestXpReset: boolean;
	abortMessage?: string;
}

async function handleTreeRemoval(options: {
	user: MUser;
	plantToHarvest: FarmingPlant;
	alivePlants: number;
	currentWoodcuttingLevel: number;
	data: FarmingActivityTaskOptions;
}): Promise<TreeRemovalResult | null> {
	const { user, plantToHarvest, alivePlants, currentWoodcuttingLevel, data } = options;

	if (!plantToHarvest.needsChopForHarvest) {
		return { chopped: false, payStr: '', harvestXpReset: false };
	}

	if (!plantToHarvest.treeWoodcuttingLevel) {
		return null;
	}

	if (currentWoodcuttingLevel >= plantToHarvest.treeWoodcuttingLevel) {
		return { chopped: true, payStr: '', harvestXpReset: false };
	}

	const GP = Number(user.user.GP);
	const gpToCutTree = plantToHarvest.seedType === 'redwood' ? 2000 * alivePlants : 200 * alivePlants;
	const prePaid = data.treeChopFeePaid ?? 0;
	const plannedFee = data.treeChopFeePlanned ?? (prePaid > 0 ? prePaid : 0);
	const coinsOwedNow = Math.max(0, gpToCutTree - prePaid);

	if (GP < coinsOwedNow) {
		return {
			chopped: false,
			payStr: '',
			harvestXpReset: false,
			abortMessage: `You do not have the required woodcutting level or enough GP to clear your patches, in order to be able to plant more. You still need ${coinsOwedNow} GP.`
		};
	}

	let payStr = '';
	if (coinsOwedNow > 0) {
		await user.removeItemsFromBank(new Bank().add('Coins', coinsOwedNow));
		const savings = plannedFee > gpToCutTree ? plannedFee - gpToCutTree : 0;
		const paymentMessage = formatTreeRemovalPayment(coinsOwedNow);
		payStr =
			savings > 0
				? `*${paymentMessage} This was ${savings.toLocaleString()} GP less than you initially expected to pay.*`
				: `*${paymentMessage}*`;
	} else {
		const refund = Math.max(0, prePaid - gpToCutTree);
		if (refund > 0) {
			await user.addItemsToBank({ items: new Bank().add('Coins', refund) });
			payStr = `*${formatTreeRemovalRefund(prePaid, gpToCutTree, refund)}*`;
		} else if (gpToCutTree > 0) {
			payStr = `*${formatTreeRemovalPrepaid(prePaid, gpToCutTree)}*`;
		} else if (plannedFee > 0) {
			payStr = `*${formatNoTreeRemovalPaymentNeeded()}*`;
		}
	}

	return { chopped: false, payStr, harvestXpReset: true };
}

function calculateWoodcuttingOutcome(options: {
	rng: RNGProvider;
	plantToHarvest: FarmingPlant;
	alivePlants: number;
	chopped: boolean;
}): { woodcuttingXp: number; woodcuttingLoot: Bank; woodcuttingOccurred: boolean } {
	const { rng, plantToHarvest, alivePlants, chopped } = options;

	if (!chopped || !plantToHarvest.givesLogs) {
		return { woodcuttingXp: 0, woodcuttingLoot: new Bank(), woodcuttingOccurred: false };
	}

	const logItemID = typeof plantToHarvest.outputLogs === 'number' ? plantToHarvest.outputLogs : itemID('Logs');
	const xpPerLog = typeof plantToHarvest.woodcuttingXp === 'number' ? plantToHarvest.woodcuttingXp : null;
	const logsPerTreeCap =
		typeof plantToHarvest.outputLogsQuantity === 'number' ? plantToHarvest.outputLogsQuantity : null;
	const depletionChance =
		typeof plantToHarvest.logDepletionChance === 'number' ? plantToHarvest.logDepletionChance : 1 / 8;

	if (!xpPerLog || !logsPerTreeCap || logsPerTreeCap <= 0) {
		return { woodcuttingXp: 0, woodcuttingLoot: new Bank(), woodcuttingOccurred: false };
	}

	let totalLogs = 0;
	const cappedLogsPerTree = Math.max(1, logsPerTreeCap);

	const depletionRolls: { tree: number; roll: number }[] = [];
	for (let treeIndex = 0; treeIndex < alivePlants && depletionRolls.length < MAX_DEATH_ROLLS; treeIndex++) {
		let logsFromTree = 0;
		while (logsFromTree < cappedLogsPerTree && depletionRolls.length < MAX_DEATH_ROLLS) {
			logsFromTree += 1;
			const roll = rng.randFloat(0, 1);
			depletionRolls.push({ tree: treeIndex + 1, roll });
			if (roll < depletionChance) {
				break;
			}
		}
		totalLogs += logsFromTree;
	}
	if (depletionRolls.length >= MAX_DEATH_ROLLS) {
		Logging.logDebug(
			[
				`Farming log-depletion safety cap reached for ${plantToHarvest.name}.`,
				`Recorded ${depletionRolls.length} rolls with depletionChance=${depletionChance}.`,
				'For each log, roll < depletionChance depletes the tree; roll >= depletionChance allows another log.',
				`Rolls: ${JSON.stringify(depletionRolls)}`
			].join(' ')
		);
	}

	if (totalLogs <= 0) {
		return { woodcuttingXp: 0, woodcuttingLoot: new Bank(), woodcuttingOccurred: false };
	}

	const woodcuttingLoot = new Bank().add(logItemID, totalLogs);
	if (plantToHarvest.outputRoots) {
		let totalRoots = 0;
		for (let treeIndex = 0; treeIndex < alivePlants; treeIndex++) {
			totalRoots += rng.randInt(1, 4);
		}
		if (totalRoots > 0) {
			woodcuttingLoot.add(plantToHarvest.outputRoots, totalRoots);
		}
	}
	const woodcuttingXp = totalLogs * xpPerLog;

	return { woodcuttingXp, woodcuttingLoot, woodcuttingOccurred: true };
}

async function createFarmedCropPid(options: {
	user: MUser;
	plant: FarmingPlant;
	quantity: number;
	currentDate: number;
	autoFarmed: boolean;
	payment: FarmingActivityTaskOptions['payment'];
	upgradeType: CropUpgradeType | null;
}): Promise<number> {
	const { user, plant, quantity, currentDate, autoFarmed, payment, upgradeType } = options;
	const inserted = await prisma.farmedCrop.create({
		data: {
			user_id: user.id,
			date_planted: new Date(currentDate),
			item_id: plant.id,
			quantity_planted: quantity,
			was_autofarmed: autoFarmed,
			paid_for_protection: payment ?? false,
			upgrade_type: upgradeType
		}
	});
	return inserted.id;
}

async function awardHarvestXP(options: {
	user: MUser;
	duration: number;
	plantXp: number;
	harvestXp: number;
	checkHealthXp: number;
	rakeXp: number;
	woodcuttingXp: number;
	herbloreXp: number;
	bonusXpMultiplier: number;
}): Promise<AwardHarvestXPResult> {
	const { user, duration, plantXp, harvestXp, checkHealthXp, rakeXp, woodcuttingXp, herbloreXp, bonusXpMultiplier } =
		options;
	const bonusXP = Math.floor((plantXp + harvestXp + checkHealthXp + rakeXp) * bonusXpMultiplier);
	const farmingXPAmount = Math.floor(plantXp + harvestXp + checkHealthXp + rakeXp + bonusXP);
	const woodcuttingXPAmount = Math.floor(woodcuttingXp);
	const herbloreXPAmount = Math.floor(herbloreXp);
	const farmingXPParams = {
		skillName: 'farming',
		duration,
		amount: farmingXPAmount
	} as const;
	const woodcuttingXPParams = {
		skillName: 'woodcutting',
		amount: woodcuttingXPAmount
	} as const;
	const herbloreXPParams = {
		skillName: 'herblore',
		amount: herbloreXPAmount,
		source: 'CleaningHerbsWhileFarming'
	} as const;

	const xpRes = await user.addXP(farmingXPParams);
	const wcXP = await user.addXP(woodcuttingXPParams);
	await user.addXP(herbloreXPParams);

	const xpMessages: Partial<Record<FarmingStepXPMessageSkill, string>> = {};
	if (xpRes.length > 0) {
		xpMessages.farming = xpRes;
	}
	if (wcXP.length > 0) {
		xpMessages.woodcutting = wcXP;
	}

	return {
		bonusXP,
		farmingXPAmount: Math.floor(farmingXPParams.amount),
		woodcuttingXPAmount: Math.floor(woodcuttingXPParams.amount),
		herbloreXPAmount: Math.floor(herbloreXPParams.amount),
		xpMessages,
		xpRes,
		wcXP
	};
}

async function applySpecialFarmingLoot(options: {
	user: MUser;
	channelID: string;
	data: FarmingActivityTaskOptions;
	rng: RNGProvider;
	loot: Bank;
	infoStr: string[];
	plantToHarvest: FarmingPlant;
	patchType: PatchTypes.IPatchData;
	alivePlants: number;
	currentFarmingLevel: number;
}): Promise<Bank> {
	const { user, channelID, data, rng, infoStr, plantToHarvest, patchType, alivePlants, currentFarmingLevel } =
		options;
	let { loot } = options;

	const { petDropRate } = skillingPetDropRate(user, 'farming', plantToHarvest.petChance);
	if (plantToHarvest.seedType === 'hespori') {
		// PGLite/local env can lack the PG helper used inside incrementKC, so don't let it kill the trip
		try {
			await user.incrementKC(Monsters.Hespori.id, patchType.lastQuantity);
		} catch (err) {
			console.warn(
				`Failed to increment Hespori KC for user ${user.id} (likely missing PG function in local DB):`,
				err
			);
		}

		const hesporiLoot = Monsters.Hespori.kill(patchType.lastQuantity, {
			farmingLevel: currentFarmingLevel
		});

		const fakeMonsterTaskOptions: MonsterActivityTaskOptions = {
			mi: Monsters.Hespori.id,
			q: patchType.lastQuantity,
			type: 'MonsterKilling',
			userID: user.id,
			duration: data.duration,
			finishDate: data.finishDate,
			channelId: channelID,
			id: data.id
		};

		await combatAchievementTripEffect({ user, messages: infoStr, data: fakeMonsterTaskOptions, rng });

		// hespori farming replaces loot with monster loot
		loot = hesporiLoot;

		const plopperDroprate = clAdjustedDroprate(
			user,
			'Plopper',
			plopperBaseRate(plantToHarvest.petChance, currentFarmingLevel, patchType.lastQuantity),
			customPetRolls.plopper.clIncrease
		);
		if (rng.roll(Math.max(1, Math.ceil(plopperDroprate)))) {
			loot.add('Plopper');
		}
	} else if (
		patchType.patchPlanted &&
		plantToHarvest.petChance &&
		alivePlants > 0 &&
		rng.roll(Math.max(1, Math.ceil(petDropRate / alivePlants)))
	) {
		loot.add('Tangleroot');
	} else if (patchType.patchPlanted && plantToHarvest.petChance && alivePlants > 0) {
		const plopperDroprate = clAdjustedDroprate(
			user,
			'Plopper',
			plopperBaseRate(plantToHarvest.petChance, currentFarmingLevel, alivePlants),
			customPetRolls.plopper.clIncrease
		);
		if (rng.roll(Math.max(1, Math.ceil(plopperDroprate)))) {
			loot.add('Plopper');
		}
	}

	if (plantToHarvest.seedType !== 'hespori' && data.duration > Time.Minute * 20 && rng.roll(10)) {
		loot.multiply(2);
		loot.add(MysteryBoxes.roll());
	}

	if (plantToHarvest.seedType === 'seaweed' && rng.roll(3)) {
		loot.add('Seaweed spore', rng.randInt(1, 3));
	}

	// only non-hespori runs can roll hespori seeds
	if (plantToHarvest.seedType !== 'hespori') {
		let hesporiSeeds = 0;
		for (let i = 0; i < alivePlants; i++) {
			if (rng.roll(Math.max(1, Math.ceil(plantToHarvest.petChance / 500)))) {
				hesporiSeeds++;
			}
		}
		if (hesporiSeeds > 0) {
			loot.add('Hespori seed', hesporiSeeds);
		}
	}

	if (loot.has('Tangleroot')) {
		globalClient.emit(
			Events.ServerNotification,
			`${Emoji.Farming} **${user.badgedUsername}'s** minion, ${user.minionName}, just received a Tangleroot while farming ${patchType.lastPlanted} at level ${currentFarmingLevel} Farming!`
		);
	}

	return loot;
}

async function applyBSOPostHarvestLoot(options: {
	user: MUser;
	rng: RNGProvider;
	loot: Bank;
	infoStr: string[];
	plantToHarvest: FarmingPlant;
	planting: boolean;
	plant: FarmingPlant;
	quantity: number;
	alivePlants: number;
}) {
	const { user, rng, loot, infoStr, plantToHarvest, planting, plant, quantity, alivePlants } = options;

	if ('onHarvest' in plantToHarvest && plantToHarvest.onHarvest) {
		await plantToHarvest.onHarvest({ user, loot, quantity: alivePlants, messages: infoStr });
	}

	if (plantToHarvest.name === 'Mysterious tree' && loot.has('Seed Pack')) {
		loot.add('Seed Pack', 1);
		infoStr.push('+1 Seed Pack for Mysterious tree farming contract');
	}

	if (loot.has('Plopper')) {
		loot.set('Plopper', 1);
		infoStr.push(
			'<:plopper:787310793321349120> You found a pig on a farm and have adopted it to help you with farming.'
		);
	}

	if (user.hasEquippedOrInBank('Farming master cape')) {
		for (let j = 0; j < alivePlants; j++) {
			if (rng.roll(10)) {
				loot.add(MysteryBoxes.roll());
			}
		}
	}

	if (planting && plant.name === 'Mysterious tree') {
		for (let j = 0; j < quantity; j++) {
			const rolls = rng.randInt(1, 2);
			for (let i = 0; i < rolls; i++) {
				loot.add(MysteryBoxes.roll());
			}
		}
	}

	if (alivePlants > 0 && plantToHarvest.name === 'Mysterious tree') {
		for (let j = 0; j < alivePlants; j++) {
			const rolls = rng.randInt(1, 3);
			for (let i = 0; i < rolls; i++) {
				loot.add(MysteryBoxes.roll());
			}
		}
	}

	for (const mutation of mutations) {
		if (alivePlants > 0 && plantToHarvest.name === mutation.plantName && rng.roll(mutation.chance)) {
			loot.add(mutation.output);
			infoStr.push(`One of your crops mutated into a ${Items.itemNameFromId(mutation.output)}.`);
		}
	}
}

async function completeFarmingContractIfEligible(options: {
	user: MUser;
	loot: Bank;
	plantToHarvest: FarmingPlant;
	alivePlants: number;
}): Promise<ContractCompletionResult> {
	const { user, loot, plantToHarvest, alivePlants } = options;
	const { contract: currentContract } = user.farmingContract();
	const { contractsCompleted } = currentContract;

	const message = `You've completed your contract and I have rewarded you with 1 Seed pack. Please open this Seed pack before asking for a new contract!\nYou have completed ${
		contractsCompleted + 1
	} farming contracts.`;
	if (currentContract.hasContract && plantToHarvest.name === currentContract.plantToGrow && alivePlants > 0) {
		const farmingContractUpdate: IFarmingContract = {
			hasContract: false,
			difficultyLevel: null,
			plantToGrow: currentContract.plantToGrow,
			plantTier: currentContract.plantTier,
			contractsCompleted: contractsCompleted + 1
		};

		await user.updateFarmingContract(farmingContractUpdate);
		loot.add('Seed pack');

		return { completed: true, message };
	}

	return { completed: false };
}

async function persistHarvestResult(options: { user: MUser; loot: Bank; harvestedPid: number | null }): Promise<void> {
	const { user, loot, harvestedPid } = options;

	await ClientSettings.updateBankSetting('farming_loot_bank', loot);
	await user.transactItems({
		collectionLog: true,
		itemsToAdd: loot
	});
	await user.statsBankUpdate('farming_harvest_loot_bank', loot);
	if (harvestedPid) {
		const plantedRecord = await prisma.farmedCrop.findFirst({
			where: {
				id: harvestedPid
			}
		});

		if (plantedRecord) {
			await prisma.farmedCrop.update({
				where: {
					id: harvestedPid
				},
				data: {
					date_harvested: new Date()
				}
			});
		}
	}
}

export async function executeFarmingStep({
	user,
	channelID,
	data,
	rng = MathRNG
}: ExecuteFarmingStepOptions): Promise<FarmingStepResult | null> {
	const { plantsName, patchType, quantity, upgradeType, payment, planting, currentDate } = data;

	if (!patchType) {
		throw new Error('Missing patch data for farming step');
	}

	const plant = Farming.Plants.find(plantItem => plantItem.name === plantsName)!;
	assert(Boolean(plant));

	const { baseBonus, bonusXpMultiplier, boosts } = calculateEquipmentModifiers(user);
	const compostXp = getCompostXp(upgradeType ?? null);
	const survivalModifiers = calculatePatchSurvivalModifiers(patchType);
	const currentFarmingLevel = user.skillsAsLevels.farming;
	const currentWoodcuttingLevel = user.skillsAsLevels.woodcutting;
	const harvestedPid = patchType.pid ?? null;
	const plantingPid = { value: data.pid ?? null };

	const ensurePid = async () => {
		if (plantingPid.value || !planting) {
			return;
		}
		plantingPid.value = await createFarmedCropPid({
			user,
			plant,
			quantity,
			currentDate,
			autoFarmed: data.autoFarmed,
			payment,
			upgradeType: upgradeType ?? null
		});
	};

	if (!patchType.patchPlanted) {
		return handlePlantingOnlyStep({
			user,
			plant,
			quantity,
			upgradeType: upgradeType ?? null,
			payment,
			duration: data.duration,
			compostXp,
			bonusXpMultiplier,
			ensurePid,
			currentDate,
			plantingPid,
			seedType: plant.seedType
		});
	}

	const plantToHarvest = Farming.Plants.find(plantItem => plantItem.name === patchType.lastPlanted)!;
	assert(Boolean(plantToHarvest));

	const alivePlants = user.allItemsOwned.has('Plopper')
		? patchType.lastQuantity
		: calculateAlivePlants(rng, plantToHarvest, patchType, survivalModifiers);
	const actionStr = planting
		? `Your minion harvested ${patchType.lastQuantity}x ${plantToHarvest.name} and planted ${quantity}x ${plant.name}.`
		: `Your minion harvested ${patchType.lastQuantity}x ${plantToHarvest.name}.`;
	const plantXp = planting ? quantity * (plant.plantXp + compostXp) : 0;
	const checkHealthXp = alivePlants * plantToHarvest.checkXp;

	const harvestLootResult = await calculateHarvestLoot({
		rng,
		user,
		plantToHarvest,
		patchType,
		quantity,
		alivePlants,
		baseBonus,
		currentFarmingLevel,
		survivalModifiers
	});
	if (!harvestLootResult) {
		return null;
	}
	let { loot, harvestXp, herbloreXp, rakeXp } = harvestLootResult;

	const treeRemovalResult = await handleTreeRemoval({
		user,
		plantToHarvest,
		alivePlants,
		currentWoodcuttingLevel,
		data
	});
	if (!treeRemovalResult) {
		return null;
	}
	if (treeRemovalResult.abortMessage) {
		return {
			message: `${user}, ${treeRemovalResult.abortMessage}`,
			loot: null,
			stopChain: true
		};
	}
	const { chopped, payStr, harvestXpReset } = treeRemovalResult;
	if (harvestXpReset) {
		harvestXp = 0;
	}

	const woodcuttingOutcome = calculateWoodcuttingOutcome({ rng, plantToHarvest, alivePlants, chopped });
	if (woodcuttingOutcome.woodcuttingOccurred) {
		loot.add(woodcuttingOutcome.woodcuttingLoot);
	}
	const woodcuttingXp = woodcuttingOutcome.woodcuttingXp;
	const { bonusXP, farmingXPAmount, woodcuttingXPAmount, herbloreXPAmount, xpMessages, xpRes, wcXP } =
		await awardHarvestXP({
			user,
			duration: data.duration,
			plantXp,
			harvestXp,
			checkHealthXp,
			rakeXp,
			woodcuttingXp,
			herbloreXp,
			bonusXpMultiplier
		});

	const infoStr: string[] = [];
	const xpBreakdownParts = [
		`${plantXp.toLocaleString()} XP for planting`,
		`${harvestXp.toLocaleString()} XP for harvesting`,
		`${checkHealthXp.toLocaleString()} XP for checking health`
	];
	if (rakeXp > 0) {
		xpBreakdownParts.push(`${rakeXp.toLocaleString()} XP from raking new patches`);
	}
	const xpBreakdown =
		xpBreakdownParts.length > 1
			? xpBreakdownParts.join(', ').replace(/, ([^,]*)$/, ', and $1')
			: xpBreakdownParts[0];
	infoStr.push(
		`${user}, ${actionStr}${payStr}\n\nYou received ${xpBreakdown}. In total: ${xpRes}. ${
			woodcuttingOutcome.woodcuttingOccurred ? wcXP : ''
		}`
	);

	if (bonusXP > 0) {
		infoStr.push(`\nYou received an additional ${bonusXP.toLocaleString()} bonus XP from your farmer's outfit.`);
	}

	if (herbloreXp > 0) {
		infoStr.push(
			`\nYou received ${herbloreXp.toLocaleString()} Herblore XP for cleaning the herbs during your trip.`
		);
	}

	loot = await applySpecialFarmingLoot({
		user,
		channelID,
		data,
		rng,
		loot,
		infoStr,
		plantToHarvest,
		patchType,
		alivePlants,
		currentFarmingLevel
	});

	let newPatch: PatchTypes.PatchData = {
		lastPlanted: null,
		patchPlanted: false,
		plantTime: 0,
		lastQuantity: 0,
		lastUpgradeType: null,
		lastPayment: false
	};

	if (planting) {
		await ensurePid();
		newPatch = {
			lastPlanted: plant.name,
			patchPlanted: true,
			plantTime: currentDate,
			lastQuantity: quantity,
			lastUpgradeType: upgradeType ?? null,
			lastPayment: payment ?? false,
			pid: plantingPid.value ?? undefined
		};
	}

	await user.update({
		[getFarmingKeyFromName(plant.seedType)]: newPatch
	});

	const contractCompletion = await completeFarmingContractIfEligible({ user, loot, plantToHarvest, alivePlants });

	const lootBoosts: string[] = [];
	await applyFarmingLootBoosts({
		user,
		method: 'harvest',
		plant: plantToHarvest,
		quantity: patchType.lastQuantity,
		loot,
		boosts: lootBoosts
	});
	boosts.push(...lootBoosts);

	await applyBSOPostHarvestLoot({
		user,
		rng,
		loot,
		infoStr,
		plantToHarvest,
		planting,
		plant,
		quantity,
		alivePlants
	});

	const boostLine = formatFarmingBoosts(boosts, { prefix: '\n' });
	if (boostLine) {
		infoStr.push(boostLine);
	}

	if (loot.length > 0) {
		infoStr.push(`\nYou received: ${loot}.`);
	}

	const reminder = !planting
		? 'The patches have been cleared. They are ready to have new seeds planted.'
		: `${user.minionName} tells you to come back after your plants have finished growing!`;
	infoStr.push(`\n${reminder}`);

	const summary: FarmingStepSummary = {
		planted: planting ? { itemName: plant.name, quantity } : undefined,
		harvested: {
			itemName: plantToHarvest.name,
			quantity: patchType.lastQuantity,
			alive: alivePlants,
			died: patchType.lastQuantity - alivePlants
		},
		reminder,
		payNote: payStr || undefined,
		duration: data.duration,
		xp: {
			planting: plantXp,
			harvest: harvestXp,
			checkHealth: checkHealthXp,
			rake: rakeXp,
			bonus: bonusXP,
			totalFarming: farmingXPAmount,
			woodcutting: woodcuttingXPAmount,
			herblore: herbloreXPAmount
		},
		xpMessages,
		boosts: boosts.length > 0 ? [...boosts] : undefined,
		contractCompleted: contractCompletion.completed,
		attachmentMessage: contractCompletion.message ? `Jane: ${contractCompletion.message}` : undefined
	};

	await persistHarvestResult({ user, loot, harvestedPid });

	const attachment = contractCompletion.message
		? await chatHeadImage({
				content: contractCompletion.message,
				head: 'jane'
			})
		: undefined;

	return {
		message: infoStr.join('\n'),
		attachment,
		loot: loot.length > 0 ? loot : null,
		summary
	};
}
