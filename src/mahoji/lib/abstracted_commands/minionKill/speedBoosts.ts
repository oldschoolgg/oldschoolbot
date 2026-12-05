import { empyreanOutfit } from '@/lib/bso/collection-log/main.js';
import {
	defaultIslandUpgrades,
	defaultMaintenanceTimestamps,
	getBossSpeedBonus,
	getGlobalBossSpeedBonus
} from '@/lib/bso/commands/islandUpgrades.js';
import { dwarvenBlessing } from '@/lib/bso/dwarvenBlessing.js';
import { EBSOMonster } from '@/lib/bso/EBSOMonster.js';
import { gearstatToSetup, gorajanBoosts } from '@/lib/bso/gorajanGearBoost.js';
import { InventionID, inventionItemBoostRaw } from '@/lib/bso/skills/invention/inventions.js';
import type { MaterialBank } from '@/lib/bso/skills/invention/MaterialBank.js';

import type { OffenceGearStat, PrimaryGearSetupType } from '@oldschoolgg/gear';
import { calcWhatPercent, sumArr, Time } from '@oldschoolgg/toolkit';
import { Bank, EMonster, type Item, Items, type Monster, MonsterAttribute, Monsters } from 'oldschooljs';
import { omit } from 'remeda';

import { BitField, type PvMMethod } from '@/lib/constants.js';
import { degradeableItems, degradeablePvmBoostItems } from '@/lib/degradeableItems.js';
import {
	boostCannon,
	boostCannonMulti,
	boostIceBarrage,
	boostIceBurst,
	boostSuperiorCannon,
	boostSuperiorCannonMulti,
	cannonMultiConsumables,
	cannonSingleConsumables,
	iceBarrageConsumables,
	iceBurstConsumables,
	SlayerActivityConstants,
	superiorCannonMultiConsumables,
	superiorCannonSingleConsumables
} from '@/lib/minions/data/combatConstants.js';
import { revenantMonsters } from '@/lib/minions/data/killableMonsters/revs.js';
import {
	calcDeathChargeCasts,
	DEATH_CHARGE_MAGIC_LEVEL,
	deathChargeCastCost,
	formatDeathChargeBoost,
	maxAffordableDeathChargeCasts,
	scaleDeathChargeBoost
} from '@/lib/minions/functions/deathCharge.js';
import type { AttackStyles } from '@/lib/minions/functions/index.js';
import type { Consumable } from '@/lib/minions/types.js';
import { calcPOHBoosts } from '@/lib/poh/index.js';
import { ChargeBank } from '@/lib/structures/Bank.js';
import { maxOffenceStats } from '@/lib/structures/Gear.js';
import type { MonsterActivityTaskOptions } from '@/lib/types/minions.js';
import { determineIfUsingCannon } from '@/mahoji/lib/abstracted_commands/minionKill/determineIfUsingCannon.js';
import { calculateVirtusBoost, dragonHunterWeapons } from '@/mahoji/lib/abstracted_commands/minionKill/minionKillData.js';
import type { MinionKillOptions } from '@/mahoji/lib/abstracted_commands/minionKill/newMinionKill.js';
import type { PostBoostEffect } from '@/mahoji/lib/abstracted_commands/minionKill/postBoostEffects.js';
import { staticEquippedItemBoosts } from '@/mahoji/lib/abstracted_commands/minionKill/staticEquippedItemBoosts.js';
import { resolveAvailableItemBoosts } from '@/mahoji/mahojiSettings.js';

const revSpecialWeapons = {
	melee: Items.getOrThrow("Viggora's chainmace"),
	range: Items.getOrThrow("Craw's bow"),
	mage: Items.getOrThrow("Thammaron's sceptre")
} as const;

const revUpgradedWeapons = {
	melee: Items.getOrThrow('Ursine chainmace'),
	range: Items.getOrThrow('Webweaver bow'),
	mage: Items.getOrThrow('Accursed sceptre')
} as const;

export type CombatMethodOptions = Pick<
	MonsterActivityTaskOptions,
	| 'cannonMulti'
	| 'usingCannon'
	| 'chinning'
	| 'bob'
	| 'died'
	| 'pkEncounters'
	| 'pkEncounters'
	| 'hasWildySupplies'
	| 'isInWilderness'
>;

export type BoostResult = {
	percentageIncrease?: number;
	percentageReduction?: number;
	message?: string;
	consumables?: Consumable[];
	itemCost?: Bank;
	materialCost?: MaterialBank;
	charges?: ChargeBank;
	changes?: { attackStyles?: AttackStyles[] } & CombatMethodOptions;
	confirmation?: string;
};

export type BoostReturn = null | undefined | string | BoostResult | BoostResult[];

export type BoostArgs = MinionKillOptions & {
	isOnTask: boolean;
	osjsMon: Monster | undefined;
	primaryStyle: PrimaryGearSetupType;
	isInWilderness: boolean;
	combatMethods: PvMMethod[];
	relevantGearStat: OffenceGearStat;
	currentTaskOptions: CombatMethodOptions;
	addPostBoostEffect: (effect: PostBoostEffect) => void;
	addInvention: (invention: InventionID) => void;
	killsRemaining: number | null;
};

export type Boost = {
	description: string;
	run: (opts: BoostArgs) => BoostReturn;
};

const oneSixthBoost = 16.67;

export const cannonBoost: Boost = {
	description: 'Cannon',
	run: ({
		gearBank,
		monster,
		combatMethods,
		isOnTask,
		isInWilderness,
		disabledInventions,
		addInvention,
		addPostBoostEffect
	}) => {
		const cannonResult = determineIfUsingCannon({
			gearBank,
			monster,
			isOnTask,
			combatMethods,
			isInWilderness,
			disabledInventions
		});
		if (typeof cannonResult === 'string') return cannonResult;
		if (!cannonResult.usingCannon) return null;
		const usingSuperiorCannon = Boolean(cannonResult.canUseSuperiorCannon);
		if (usingSuperiorCannon) {
			addInvention(InventionID.SuperiorDwarfMultiCannon);
			addPostBoostEffect({
				description: 'Superior dwarf multicannon material cost',
				run: ({ gearBank: postBoostGearBank, duration, disabledInventions: postBoostDisabledInventions }) => {
					const inventionResult = inventionItemBoostRaw({
						gearBank: postBoostGearBank,
						inventionID: InventionID.SuperiorDwarfMultiCannon,
						duration,
						disabledInventions: postBoostDisabledInventions
					});
					if (!inventionResult.success || !inventionResult.materialCost) {
						return "You don't have enough materials to use the Superior dwarf multicannon for this trip.";
					}
					return {
						materialCost: inventionResult.materialCost,
						message: `Using Superior dwarf multicannon (${inventionResult.messages.join(', ')})`
					};
				}
			});
		}
		if (monster?.cannonMulti && cannonResult.cannonMulti) {
			return {
				percentageReduction: usingSuperiorCannon ? boostSuperiorCannonMulti : boostCannonMulti,
				consumables: [usingSuperiorCannon ? superiorCannonMultiConsumables : cannonMultiConsumables],
				message: `${
					usingSuperiorCannon ? boostSuperiorCannonMulti : boostCannonMulti
				}% for ${usingSuperiorCannon ? 'Superior dwarf multicannon' : 'Cannon'} in multi`,
				changes: {
					cannonMulti: true
				}
			};
		} else if (monster?.canCannon) {
			return {
				percentageReduction: usingSuperiorCannon ? boostSuperiorCannon : boostCannon,
				consumables: [usingSuperiorCannon ? superiorCannonSingleConsumables : cannonSingleConsumables],
				message: `${
					usingSuperiorCannon ? boostSuperiorCannon : boostCannon
				}% for ${usingSuperiorCannon ? 'Superior dwarf multicannon' : 'Cannon'} in singles`
			};
		}

		return null;
	}
};
const chinningBoost: Boost = {
	description: 'Chinning boost',
	run: ({ combatMethods, attackStyles, monster, gearBank, isOnTask, isInWilderness, disabledInventions }) => {
		const cannonResult = determineIfUsingCannon({
			gearBank,
			monster,
			isOnTask,
			combatMethods,
			isInWilderness,
			disabledInventions
		});
		if (typeof cannonResult === 'string') return cannonResult;
		if (cannonResult.usingCannon) return null;

		if (combatMethods.includes('chinning') && attackStyles.includes('ranged') && monster?.canChinning) {
			const chinchompas = ['Black chinchompa', 'Red chinchompa', 'Chinchompa'];
			let chinchompa = chinchompas[0];
			for (const chin of chinchompas) {
				if (gearBank.bank.has(chin) && gearBank.bank.amount(chin) >= 5000) {
					chinchompa = chin;
					break;
				}
			}
			const chinBoostRapid = chinchompa === 'Chinchompa' ? 73 : chinchompa === 'Red chinchompa' ? 76 : 82;
			const chinBoostLongRanged = chinchompa === 'Chinchompa' ? 63 : chinchompa === 'Red chinchompa' ? 69 : 77;
			const chinningConsumables: Consumable = {
				itemCost: new Bank().add(chinchompa, 1),
				qtyPerMinute: attackStyles.includes('defence') ? 24 : 33
			};
			if (attackStyles.includes('defence')) {
				return {
					percentageReduction: chinBoostLongRanged,
					consumables: [chinningConsumables],
					message: `${chinBoostLongRanged}% for ${chinchompa} Longrange`,
					changes: {
						chinning: true
					}
				};
			} else {
				return {
					percentageReduction: chinBoostRapid,
					consumables: [chinningConsumables],
					message: `${chinBoostRapid}% for ${chinchompa} Rapid`,
					changes: {
						chinning: true
					}
				};
			}
		}
	}
};
const salveBoost: Boost = {
	description: 'Salve amulet boost',
	run: ({ gearBank, isInWilderness, primaryStyle: style, osjsMon }) => {
		const isUndead = osjsMon?.data?.attributes?.includes(MonsterAttribute.Undead);
		if (!isUndead) return null;
		let salveBoost = false;
		let salveEnhanced = false;
		if (style === 'range' || style === 'mage') {
			salveBoost = gearBank.wildyGearCheck('Salve amulet (i)', isInWilderness);
			salveEnhanced = gearBank.wildyGearCheck('Salve amulet (ei)', isInWilderness);
		} else {
			salveBoost = gearBank.wildyGearCheck('Salve amulet', isInWilderness);
			salveEnhanced = gearBank.wildyGearCheck('Salve amulet (e)', isInWilderness);
		}

		if (salveBoost) {
			const percent = salveEnhanced ? 20 : oneSixthBoost;
			return {
				percentageReduction: percent,
				message: `${percent}% for Salve amulet${salveEnhanced ? ' (e)' : ''}`
			};
		}
	}
};

const dragonHunterBoost: Boost = {
	description: 'A boost for dragon-hunter gear when killing dragons',
	run: ({ monster, osjsMon, primaryStyle: style, gearBank }) => {
		const isDragon =
			osjsMon?.data?.attributes?.includes(MonsterAttribute.Dragon) ||
			monster.customMonsterData?.attributes?.includes(MonsterAttribute.Dragon);
		if (!isDragon) return null;

		const results: BoostResult[] = [];
		for (const wep of dragonHunterWeapons) {
			const hasWep = gearBank.hasEquippedOrInBank(wep.item.id);
			if (hasWep && style === wep.attackStyle) {
				results.push({
					percentageReduction: wep.boost,
					message: `${wep.boost}% boost for ${wep.item.name}`
				});
				break;
			}
		}

		if (
			gearBank.hasEquippedOrInBank('Dragonbane aegis') ||
			gearBank.hasEquippedOrInBank('Dragonbane aegis (archaic)')
		) {
			results.push({
				percentageReduction: 15,
				message: '15% boost for Dragonbane aegis'
			});
		}

		return results.length > 0 ? results : null;
	}
};
const revWildyGearBoost: Boost = {
	description: 'A boost for using a wilderness weapon for killing in wildy.',
	run: ({ monster, isInWilderness, combatMethods, primaryStyle: style, gearBank }) => {
		if (!isInWilderness || !monster.revsWeaponBoost) return null;
		if (combatMethods.includes('barrage') || combatMethods.includes('burst')) return null;

		const specialWeapon = revSpecialWeapons[style];
		const upgradedWeapon = revUpgradedWeapons[style];

		let revBoost = 0;
		if (gearBank.gear.wildy.hasEquipped(upgradedWeapon.name)) {
			revBoost = 17.5;
		} else if (gearBank.gear.wildy.hasEquipped(specialWeapon.name)) {
			revBoost = 12.5;
		}

		if (revBoost > 0) {
			return {
				percentageReduction: revBoost,
				message: `${revBoost}% boost for ${gearBank.gear.wildy.equippedWeapon()?.name}`
			};
		}
	}
};

const blackMaskBoost: Boost = {
	description: 'Slayer Helm/Black mask boost for being on task',
	run: ({ isInWilderness, gearBank, primaryStyle: style, isOnTask }) => {
		if (!isOnTask) return null;
		const hasBlackMask = gearBank.wildyGearCheck('Black mask', isInWilderness);
		const hasBlackMaskI = gearBank.wildyGearCheck('Black mask (i)', isInWilderness);
		const hasInfernalSlayerHelmI = gearBank.hasEquippedOrInBank('Infernal slayer helmet(i)');
		const hasInfernalSlayerHelm = gearBank.hasEquippedOrInBank('Infernal slayer helmet');

		if (hasInfernalSlayerHelmI) {
			return {
				percentageReduction: 22,
				message: '22% for Infernal slayer helmet(i) on task'
			};
		} else if (hasInfernalSlayerHelm) {
			return {
				percentageReduction: 22,
				message: '17% for Infernal slayer helmet on task'
			};
		} else if (hasBlackMaskI && ['magic', 'ranged'].every(s => style.includes(s))) {
			return {
				percentageReduction: oneSixthBoost,
				message: `${oneSixthBoost}% for Black mask (i) on task`
			};
		} else if (hasBlackMask) {
			return {
				percentageReduction: oneSixthBoost,
				message: `${oneSixthBoost}% for Black mask on task`
			};
		}
		return null;
	}
};

const riteOfVileTransferenceBoostByMonsterID: Record<number, number> = {
	[Monsters.Yama.id]: 5,
	[Monsters.Scurrius.id]: 5,
	[Monsters.Amoxliatl.id]: 3,
	[Monsters.Branda.id]: 5,
	[Monsters.Eldric.id]: 5,
	[Monsters.RoyalTitans.id]: 5,
	[EMonster.NIGHTMARE]: 5,
	[EMonster.PHOSANI_NIGHTMARE]: 5,
	[Monsters.GrotesqueGuardians.id]: 5,
	[Monsters.Cerberus.id]: 5,
	[Monsters.Araxxor.id]: 7,
	[Monsters.Hydra.id]: 3,
	[Monsters.AlchemicalHydra.id]: 3
};

// if an array, only the highest applies
export const mainBoostEffects: (Boost | Boost[])[] = [
	{
		description: 'Item Boosts',
		run: ({ monster, gearBank }) => {
			const results: BoostResult[] = [];
			for (const [item, boostAmount] of resolveAvailableItemBoosts(gearBank, monster).items()) {
				results.push({
					percentageReduction: boostAmount,
					message: `${boostAmount}% for ${item.name}`
				});
			}
			return results;
		}
	},
	{
		description: 'Rite of vile transference boost',
		run: ({ monster, bitfield, gearBank, addPostBoostEffect }) => {
			if (!bitfield.includes(BitField.HasRiteOfVileTransference)) return null;
			if (bitfield.includes(BitField.DisableRiteOfVileTransference)) return null;
			if (gearBank.skillsAsLevels.magic < DEATH_CHARGE_MAGIC_LEVEL) return null;
			if (maxAffordableDeathChargeCasts(gearBank.bank) < 1) return null;
			const riteBoost = riteOfVileTransferenceBoostByMonsterID[monster.id];
			if (riteBoost === undefined) return null;
			addPostBoostEffect({
				description: 'Rite of vile transference',
				run: ({ duration, quantity, gearBank }) => {
					const casts = calcDeathChargeCasts({
						bank: gearBank.bank,
						duration,
						quantity
					});
					if (casts < 1) return null;
					const scaledBoost = scaleDeathChargeBoost(riteBoost, casts, quantity);
					return {
						percentageReduction: scaledBoost,
						itemCost: deathChargeCastCost(casts),
						message: formatDeathChargeBoost(scaledBoost, casts)
					};
				}
			});
			return null;
		}
	},
	{
		description: 'POH Boosts',
		run: ({ poh, monster }) => {
			if (!monster.pohBoosts) return null;
			const pohBoostResult = calcPOHBoosts(poh, monster.pohBoosts);
			if (pohBoostResult.boost > 0) {
				return {
					percentageReduction: pohBoostResult.boost,
					message: pohBoostResult.messages.join(' + ')
				};
			}
		}
	},
	[dragonHunterBoost, revWildyGearBoost],
	[salveBoost, blackMaskBoost],
	{
		description: 'Revs',
		run: ({ gearBank, primaryStyle: style, monster, relevantGearStat }) => {
			const matchedRevenantMonster = revenantMonsters.find(m => m.id === monster.id);
			if (!matchedRevenantMonster) return null;

			const wildyGearStat = gearBank.gear.wildy.getStats()[relevantGearStat];
			const revGearPercent = Math.max(0, calcWhatPercent(wildyGearStat, maxOffenceStats[relevantGearStat]));

			const results: BoostResult[] = [
				{
					percentageReduction: revGearPercent / 4,
					message: `${(revGearPercent / 4).toFixed(2)}% (out of a possible 25%) for ${style}`
				}
			];

			const specialWeapon = revSpecialWeapons[style];
			if (gearBank.gear.wildy.hasEquipped(specialWeapon.name)) {
				results.push({
					percentageReduction: 35,
					message: `35% for ${specialWeapon.name}`
				});
			}
			return results;
		}
	},
	chinningBoost,
	cannonBoost,
	{
		description: 'Barrage/Bursting',
		run: ({ monster, attackStyles, combatMethods, isOnTask, isInWilderness, gearBank, osjsMon }) => {
			const isBarraging = combatMethods.includes('barrage');
			const isBursting = combatMethods.includes('burst');
			const canBarrageMonster = monster.canBarrage || (monster.id === Monsters.Jelly.id && isInWilderness);

			if (!canBarrageMonster || (!isBarraging && !isBursting)) return null;

			let newAttackStyles = [...attackStyles];
			if (!newAttackStyles.includes('magic')) {
				newAttackStyles = ['magic'];
				if (attackStyles.includes('defence')) {
					newAttackStyles.push('defence');
				}
			}

			const { virtusBoost } = calculateVirtusBoost({ isInWilderness, gearBank, isOnTask, osjsMon });
			if (isBarraging && attackStyles.includes('magic')) {
				return {
					percentageReduction: boostIceBarrage + virtusBoost,
					consumables: [iceBarrageConsumables],
					message: `${boostIceBarrage + virtusBoost}% for Ice Barrage${virtusBoost > 0 ? ` with ${virtusBoost / 2} Virtus pieces` : ''}`,
					changes: {
						bob: SlayerActivityConstants.IceBarrage,
						attackStyles: newAttackStyles
					}
				};
			}

			if (isBursting && newAttackStyles.includes('magic')) {
				return {
					percentageReduction: boostIceBurst + virtusBoost,
					consumables: [iceBurstConsumables],
					message: `${boostIceBurst + virtusBoost}% for Ice Burst`,
					changes: {
						bob: SlayerActivityConstants.IceBurst,
						attackStyles: newAttackStyles
					}
				};
			}
		}
	},
	{
		description: 'Degradeable Items',
		run: ({ isInWilderness, gearBank, monster, primaryStyle, osjsMon, addPostBoostEffect }) => {
			const degItemBeingUsed: { item: Item; boostPercent: number }[] = [];
			if (monster.degradeableItemUsage) {
				for (const set of monster.degradeableItemUsage) {
					const equippedInThisSet = set.items.find(item =>
						gearBank.gear[set.gearSetup].hasEquipped(item.itemID)
					);
					if (equippedInThisSet) {
						degItemBeingUsed.push({
							item: Items.getOrThrow(equippedInThisSet.itemID),
							boostPercent: equippedInThisSet.boostPercent
						});
					}
				}
			} else {
				for (const degItem of degradeablePvmBoostItems) {
					const isUsing = primaryStyle === degItem.attackStyle;
					const gearCheck = gearBank.gear[isInWilderness ? 'wildy' : degItem.attackStyle].hasEquipped(
						degItem.item.id
					);
					if (isUsing && gearCheck) {
						degItemBeingUsed.push({ item: degItem.item, boostPercent: degItem.boost });
					}
				}
			}

			if (degItemBeingUsed.length === 0) return;
			addPostBoostEffect({
				description: 'Degradeable Items',
				run: ({ quantity, duration }) => {
					const charges = new ChargeBank();
					const messages: string[] = [];
					for (const rawItem of degItemBeingUsed) {
						const degItem = degradeablePvmBoostItems.find(i => i.item.id === rawItem.item.id);
						if (!degItem) throw new Error(`Missing degradeable item for ${rawItem.item.name}`);
						const chargesNeeded = Math.ceil(
							degItem.charges({
								killableMon: monster,
								osjsMonster: osjsMon!,
								totalHP: (monster.customMonsterHP ?? osjsMon?.data?.hitpoints ?? 100) * quantity,
								duration,
								gearBank
							})
						);
						const actualDegItem = degradeableItems.find(i => i.item.id === degItem.item.id);
						if (!actualDegItem) throw new Error(`Missing actual degradeable item for ${rawItem.item.name}`);
						charges.add(actualDegItem.settingsKey, chargesNeeded);
						messages.push(`${rawItem.boostPercent}% for ${rawItem.item.name}`);
					}

					return {
						charges,
						message: messages.join(', '),
						percentageReduction: sumArr(degItemBeingUsed.map(i => i.boostPercent))
					};
				}
			});

			return null;
		}
	},
	{
		description: 'Equipped item boosts',
		run: ({ monster, gearBank }) => {
			if (!monster.equippedItemBoosts) return null;
			const results: BoostResult[] = [];
			for (const boostSet of monster.equippedItemBoosts) {
				const equippedInThisSet = boostSet.items.find(item =>
					gearBank.gear[boostSet.gearSetup].hasEquipped(item.itemID)
				);
				if (equippedInThisSet) {
					results.push({
						percentageReduction: equippedInThisSet.boostPercent,
						message: `${equippedInThisSet.boostPercent}% for ${Items.itemNameFromId(equippedInThisSet.itemID)}`
					});
					continue;
				}
				const insteadHasDegradeableItem = monster.degradeableItemUsage?.some(
					deg =>
						deg.gearSetup === boostSet.gearSetup &&
						deg.items.some(
							g =>
								gearBank.gear[boostSet.gearSetup].hasEquipped(g.itemID) &&
								(monster.id !== Monsters.MoonsofPeril.id ||
									boostSet.items.some(item => item.itemID === g.itemID))
						)
				);
				if (!equippedInThisSet && boostSet.required && !insteadHasDegradeableItem) {
					return `You need to have one of these items equipped in your ${boostSet.gearSetup} setup: ${boostSet.items.map(i => Items.itemNameFromId(i.itemID)).join(', ')}.`;
				}
			}
			return results;
		}
	},
	{
		description: 'Static Item Boosts',
		run: ({ isInWilderness, gearBank, primaryStyle: style, combatMethods }) => {
			for (const item of staticEquippedItemBoosts) {
				const equipped = gearBank.wildyGearCheck(item.item.id, isInWilderness);
				if (!equipped) continue;
				if (style !== item.attackStyle) continue;
				if (item.anyRequiredPVMMethod.every(m => !combatMethods.includes(m))) continue;

				return {
					percentageReduction: item.percentageBoost,
					message: `15% boost for ${item.item.name}`
				};
			}
			return null;
		}
	},
	{
		description: 'BSO Boosts',
		run: ({ isInWilderness, gearBank, monster, attackStyles, bitfield }) => {
			const results: BoostResult[] = [];
			if (
				gearBank.hasEquipped('Gregoyle') &&
				[Monsters.Gargoyle.id, Monsters.GrotesqueGuardians.id].includes(monster.id)
			) {
				results.push({
					percentageReduction: 20,
					message: '20% boost for Gregoyle'
				});
			}

			if (gearBank.hasEquipped('Dwarven warhammer') && !isInWilderness) {
				results.push({
					percentageReduction: 40,
					message: '40% boost for Dwarven warhammer'
				});
			}

			const hasZealotsAmulet = gearBank.hasEquipped('Amulet of zealots');

			// If they can afford 2 hours of using the blessing, give them the boost and charge them in postBoosts
			const blessingResult = dwarvenBlessing({ gearBank, duration: Time.Hour * 2, bitfield });
			if (blessingResult) {
				results.push(omit(blessingResult, ['itemCost']));
			} else if (isInWilderness && hasZealotsAmulet) {
				results.push({
					percentageReduction: 5,
					message: '5% for Amulet of zealots'
				});
			}

			const empyreanMeleeEquipped = gearBank.gear.melee.hasEquipped(empyreanOutfit, true);

			// Gorajan
			const allGorajan = gorajanBoosts.every(e => {
				if (e[1] === 'melee') return gearBank.gear.melee.hasEquipped(e[0], true) || empyreanMeleeEquipped;
				return gearBank.gear[e[1]].hasEquipped(e[0], true);
			});

			for (const [outfit, setup] of gorajanBoosts) {
				const expectedSetup = monster.attackStyleToUse ? gearstatToSetup.get(monster.attackStyleToUse) : null;
				const effectiveEquipped =
					setup === 'melee'
						? gearBank.gear.melee.hasEquipped(outfit, true) || empyreanMeleeEquipped
						: gearBank.gear[setup].hasEquipped(outfit, true);

				if (allGorajan || (expectedSetup === setup && effectiveEquipped)) {
					const isEmpyrean =
						setup === 'melee' && empyreanMeleeEquipped && !gearBank.gear.melee.hasEquipped(outfit, true);
					const reduction = isEmpyrean ? 15 : 10;
					const label = isEmpyrean
						? 'Empyrean'
						: Items.itemNameFromId(outfit[0])!.split(' ').slice(0, 2).join(' ');
					results.push({
						percentageReduction: reduction,
						message: `${reduction}% for ${label} gear`
					});
					break;
				}
			}

			// Master capes
			if (attackStyles.includes('ranged') && gearBank.hasEquipped('Ranged master cape')) {
				results.push({
					percentageReduction: 15,
					message: '15% for Ranged master cape'
				});
			} else if (attackStyles.includes('magic') && gearBank.hasEquipped('Magic master cape')) {
				results.push({
					percentageReduction: 15,
					message: '15% for Magic master cape'
				});
			} else if (
				!attackStyles.includes('magic') &&
				!attackStyles.includes('ranged') &&
				gearBank.hasEquipped('Attack master cape')
			) {
				results.push({
					percentageReduction: 15,
					message: '15% for Attack master cape'
				});
			}

			if (
				[
					EBSOMonster.CRYSTALLINE_SENTINEL,
					EBSOMonster.FUNGAL_BEHEMOTH,
					EBSOMonster.ELDER_MIMIC,
					EBSOMonster.ORYM,
					EBSOMonster.ORRODIL
				].includes(monster.id) &&
				gearBank.gear.range.hasEquipped('Elderflame arrow')
			) {
				if (gearBank.gear.range.hasEquipped('Elderflame bow')) {
					results.push({
						percentageReduction: 15,
						message: '15% for Elderflame bow with Elderflame arrows'
					});
				} else if (gearBank.gear.range.hasEquipped('Starfire bow')) {
					results.push({
						percentageReduction: 7,
						message: '7% for Starfire bow with Elderflame arrows'
					});
				}
			}

			return results;
		}
	},
	{
		description: 'Island Upgrade Boosts',
		run: ({ monster, gearBank }) => {
			const verdantIslandBosses = [
				EBSOMonster.CRYSTALLINE_SENTINEL,
				EBSOMonster.FUNGAL_BEHEMOTH,
				EBSOMonster.ORYM,
				EBSOMonster.ORRODIL,
				EBSOMonster.BURNING_DOMINION
			];

			const isIslandBoss = verdantIslandBosses.includes(monster.id);
			const userUpgrades = gearBank.island_upgrades ?? defaultIslandUpgrades;
			const islandMaint = (gearBank.island_upgrades as any)?.maintenance ?? defaultMaintenanceTimestamps;
			const islandAssign = (gearBank.island_upgrades as any)?.assignment ?? null;
			const bossSpeedBonus = isIslandBoss
				? getBossSpeedBonus(userUpgrades, islandMaint, islandAssign)
				: getGlobalBossSpeedBonus(userUpgrades, islandMaint, islandAssign);

			if (bossSpeedBonus > 0) {
				return {
					percentageReduction: bossSpeedBonus * 100
				};
			}

			return null;
		}
	}
];
