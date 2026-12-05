import type { NewBossOptions } from '@/lib/bso/bsoTypes.js';
import { getGlobalBossSpeedBonus } from '@/lib/bso/commands/islandUpgrades.js';

import type { GearStats } from '@oldschoolgg/gear';
import {
	calcPercentOfNum,
	calcWhatPercent,
	formatDuration,
	isWeekend,
	reduceNumByPercent,
	sumArr,
	Table,
	Time,
	UserError
} from '@oldschoolgg/toolkit';
import { randFloat } from 'node-rng';
import { Bank } from 'oldschooljs';

import type { GearSetupType } from '@/prisma/main.js';
import { trackLoot } from '@/lib/lootTrack.js';
import { effectiveMonsters } from '@/lib/minions/data/killableMonsters/index.js';
import type { Gear } from '@/lib/structures/Gear.js';
import type { Skills } from '@/lib/types/index.js';
import type { ClientBankKey } from '@/lib/util/clientSettings.js';
import { formatSkillRequirements } from '@/lib/util/smallUtils.js';
import { readState } from '@/mahoji/lib/abstracted_commands/islandCommand.js';

export const gpCostPerKill = (user: MUser) =>
	user.gear.melee.hasEquipped(['Ring of charos', 'Ring of charos(a)'], false) ? 5_000_000 : 10_000_000;

export const calcDwwhChance = (amount: number, hasROL: boolean) => {
	const size = Math.min(amount, 10);
	const baseRate = 850;
	const modDenominator = 15;

	const dropRate = (baseRate / 2) * (1 + size / modDenominator);
	let groupRate = Math.ceil(dropRate / size);
	groupRate = Math.ceil(groupRate);

	if (hasROL) {
		groupRate = Math.floor(reduceNumByPercent(groupRate, 15));
	}
	return groupRate;
};

export type UserDenyResult = [true, string] | [false];

function teamSizeBoostPercent(size: number) {
	switch (size) {
		case 1:
			return -5;
		case 2:
			return 15;
		case 3:
			return 19;
		case 4:
			return 21;
		case 5:
			return 23;
		case 6:
			return 26;
		case 7:
			return 29;
		default:
			return 31;
	}
}

function calcFood({ solo, kc }: { solo: boolean; kc: number; user: MUser }) {
	const items = new Bank();

	let brewsNeeded = Math.max(1, 8 - Math.max(1, Math.ceil((kc + 1) / 30)));
	if (solo) brewsNeeded += 2;
	const restoresNeeded = Math.max(1, Math.floor(brewsNeeded / 3));

	items.add('Saradomin brew(4)', brewsNeeded + 1);
	items.add('Super restore(4)', restoresNeeded);
	return items;
}

function calcSetupPercent(
	maxGear: Gear,
	userGear: Gear,
	heavyPenalizeStat: keyof GearStats,
	ignoreStats: (keyof GearStats)[],
	allowOvercap = false
) {
	const maxStats = maxGear.stats;
	const userStats = userGear.stats;
	let numKeys = 0;
	let totalPercent = 0;

	for (const [key, val] of Object.entries(maxStats) as [keyof GearStats, number][]) {
		if (val <= 0 || ignoreStats.includes(key)) continue;
		const rawPercent = allowOvercap
			? calcWhatPercent(userStats[key], val)
			: Math.min(100, calcWhatPercent(userStats[key], val));
		totalPercent += rawPercent;
		numKeys++;
	}

	if (numKeys === 0) {
		return 100;
	}

	totalPercent /= numKeys;

	// Heavy penalize for having less than 50% in the main stat of this setup.
	if (userStats[heavyPenalizeStat] < maxStats[heavyPenalizeStat] / 2) {
		totalPercent = Math.floor(Math.max(0, totalPercent / 2));
	}

	if (Number.isNaN(totalPercent) || totalPercent < 0 || (!allowOvercap && totalPercent > 100)) {
		throw new Error(`Invalid total gear percent: ${totalPercent}`);
	}

	return totalPercent;
}

function taperBoostPercent(percent: number) {
	if (percent <= 100) return percent;
	return 100 + Math.log2(percent / 100) * 50;
}

export interface BossOptions {
	interaction: MInteraction;
	maxSize?: number;
	id: number;
	baseDuration: number;
	skillRequirements: Skills;
	// The total combined values for item boosts equal their relative contribution to the speed, see `speedMaxReduction`
	itemBoosts: [string, number][];
	additionalItemBoosts?: [string, number][];
	customDenier: (user: MUser) => Promise<UserDenyResult>;
	bisGear: Gear;
	// Optional recommended setup for the displayed rating; combat calculations still use bisGear.
	gearRatingSetup?: Gear;
	gearSetup: GearSetupType;
	itemCost?: (options: { user: MUser; kills: number; baseFood: Bank; solo: boolean }) => Promise<Bank>;
	mostImportantStat: keyof GearStats;
	ignoreStats?: (keyof GearStats)[];
	food: Bank | ((user: MUser) => Bank);
	settingsKeys?: [ClientBankKey, ClientBankKey];
	channelId: string;
	activity: 'VasaMagus' | 'KingGoldemar' | 'Ignecarus' | 'BossEvent' | 'BurningDominion' | 'Archon';
	massText: string;
	leader: MUser;
	minSize: number;
	solo: boolean;
	canDie: boolean;
	kcLearningCap?: number;
	customDeathChance?: (user: MUser, deathChance: number, solo: boolean) => number;
	allowMoreThan1Solo?: boolean;
	allowMoreThan1Group?: boolean;
	quantity?: number;
	// allowedMentions?: BaseMessageOptions['allowedMentions'];
	// Override for Max Boost if you have multiple conflicting boost items
	boostMax?: number;
	// Duration before mass is automatically send
	automaticStartTime?: number;
	// The total % reduction that perfect gear/kc/boosts nets:
	speedMaxReduction?: number;
	// The relative weight that gear score contributes to the speed:
	speedGearWeight?: number;
	// The relative weight that KC contributes to the speed:
	speedKcWeight?: number;
	// Skip users without item cost (masses)
	skipInvalidUsers?: boolean;
	hideExtraMassText?: boolean;
}

export interface BossUser {
	user: MUser;
	userPercentChange: number;
	deathChance: number;
	itemsToRemove: Bank;
	debugStr: string;
	invalid?: boolean;
}

export class BossInstance {
	interaction: MInteraction;
	id: number;
	baseDuration: number;
	skillRequirements: Skills;
	itemBoosts: [string, number][];
	additionalItemBoosts: [string, number][] = [];
	customDenier: (user: MUser) => Promise<UserDenyResult>;
	bisGear: Gear;
	gearRatingSetup?: Gear;
	gearSetup: GearSetupType;
	itemCost?: (options: { user: MUser; kills: number; baseFood: Bank; solo: boolean }) => Promise<Bank>;
	mostImportantStat: keyof GearStats;
	ignoreStats: (keyof GearStats)[] = [];
	food: Bank | ((user: MUser) => Bank);
	bossUsers: BossUser[] = [];
	settingsKeys?: [ClientBankKey, ClientBankKey];
	channelId: string;
	activity: 'VasaMagus' | 'KingGoldemar' | 'Ignecarus' | 'BossEvent' | 'BurningDominion' | 'Archon';
	massText: string;
	leader: MUser;
	minSize: number;
	solo: boolean;
	users?: MUser[];
	duration: number = 0;
	tempQty: number | null = null;
	quantity: number | null = null;
	canDie: boolean;
	kcLearningCap: number;
	customDeathChance: null | ((user: MUser, deathChance: number, solo: boolean) => number);
	boosts: string[] = [];
	automaticStartTime: number;
	maxSize: number;
	boostMax: number | null = null;
	speedMaxReduction = 40;
	speedGearWeight = 25;
	speedKcWeight = 35;
	skipInvalidUsers?: boolean = false;
	allowMoreThan1Solo = false;
	allowMoreThan1Group = false;
	totalPercent = -1;

	constructor(options: BossOptions) {
		this.interaction = options.interaction;
		this.baseDuration = options.baseDuration;
		this.skillRequirements = options.skillRequirements;
		this.itemBoosts = options.itemBoosts;
		this.additionalItemBoosts = options.additionalItemBoosts ?? [];
		this.customDenier = options.customDenier;
		this.bisGear = options.bisGear;
		this.gearRatingSetup = options.gearRatingSetup;
		this.gearSetup = options.gearSetup;
		this.itemCost = options.itemCost;
		this.mostImportantStat = options.mostImportantStat;
		this.ignoreStats = options.ignoreStats ?? [];
		this.id = options.id;
		this.food = options.food;
		this.settingsKeys = options.settingsKeys;
		this.channelId = options.channelId;
		this.activity = options.activity;
		this.leader = options.leader;
		this.minSize = options.minSize;
		this.solo = options.solo;
		this.canDie = options.canDie;
		this.boostMax = options.boostMax ?? null;
		this.speedKcWeight = options.speedKcWeight ?? 35;
		this.speedGearWeight = options.speedGearWeight ?? 25;
		this.speedMaxReduction = options.speedMaxReduction ?? 40;
		this.kcLearningCap = options.kcLearningCap ?? 250;
		this.customDeathChance = options.customDeathChance ?? null;
		this.allowMoreThan1Solo = options.allowMoreThan1Solo ?? false;
		this.allowMoreThan1Group = options.allowMoreThan1Group ?? false;
		this.quantity = options.quantity ?? null;
		this.maxSize = options.maxSize ?? 10;
		if (options.hideExtraMassText) {
			this.massText = options.massText;
		} else {
			const massText = [options.massText, '\n'];
			if (Object.keys(this.skillRequirements).length > 0) {
				massText.push(`**Skill Reqs:** ${formatSkillRequirements(this.skillRequirements)}`);
			}
			if (this.itemBoosts.length > 0) {
				massText.push(`**Item Boosts:** ${this.itemBoosts.map(i => `${i[0]}: ${i[1]}%`).join(', ')}`);
			}
			if (this.additionalItemBoosts.length > 0) {
				massText.push(
					`**Additional Boosts:** ${this.additionalItemBoosts.map(i => `${i[0]}: ${i[1]}%`).join(', ')}`
				);
			}
			const recommendedGear = this.gearRatingSetup ?? this.bisGear;
			if (recommendedGear.allItems(false).length > 0) {
				massText.push(`**BiS Gear:** ${recommendedGear}`);
			}
			this.massText = massText.join('\n');
		}
		this.automaticStartTime = options.automaticStartTime ?? Time.Minute * 2;
		if (options.skipInvalidUsers) this.skipInvalidUsers = options.skipInvalidUsers;
		// this.allowedMentions = options.allowedMentions;
	}

	async validateTeam() {
		for (const bossUser of this.bossUsers!) {
			const [denied, reason] = await this.checkUser(bossUser.user);
			if (denied) {
				if (!this.skipInvalidUsers) {
					throw new UserError(`${bossUser.user} ${reason}`);
				} else {
					bossUser.invalid = true;
				}
			}
		}
	}

	async calculateQty(duration: number) {
		const baseQty = this.tempQty;
		// Calculate max kill qty
		let tempQty = 1;
		const maxTripLength = this.leader ? await this.leader.calcMaxTripLength(this.activity) : Time.Hour;
		tempQty = Math.max(tempQty, Math.floor(maxTripLength / duration));
		// If this boss doesn't allow more than 1KC at time, limit to 1
		if (
			(this.users && this.users.length === 1 && !this.allowMoreThan1Solo) ||
			(this.users && this.users.length > 1 && !this.allowMoreThan1Group)
		) {
			tempQty = 1;
		}
		// If the user informed a higher qty than it can kill or is null, defaults to max
		if (!baseQty || baseQty > tempQty) return tempQty;
		return baseQty;
	}

	async init() {
		this.users =
			this.solo && this.leader
				? [this.leader]
				: await globalClient.makeParty({
						interaction: this.interaction,
						ironmanAllowed: true,
						minSize: this.minSize,
						maxSize: this.maxSize,
						leader: this.leader,
						customDenier: async (user: MUser) => {
							return this.checkUser(user);
						},
						message: this.massText
						// massTimeout: this.automaticStartTime,
						// allowedMentions: this.allowedMentions
					});

		this.tempQty = this.quantity;
		// Force qty to 1 for init calculations
		this.quantity = await this.calculateQty(this.baseDuration);
		const { bossUsers, duration, totalPercent } = await this.calculateBossUsers();
		this.quantity = await this.calculateQty(duration);
		this.duration = duration * this.quantity;
		// Calculate item usage
		for (const user of bossUsers) {
			// Items to remove
			user.itemsToRemove = await this.calcFoodForUser(user.user, this.users!.length === 1);
			user.debugStr += ` **Cost**[${user.itemsToRemove}]`;
		}

		this.bossUsers = bossUsers;
		this.totalPercent = totalPercent;
	}

	async checkUser(user: MUser): Promise<UserDenyResult> {
		const [denied, reason] = await this.customDenier(user);
		if (denied) {
			return [true, reason!];
		}
		if (!user.user.minion_hasBought) {
			return [true, "doesn't have a minion"];
		}
		if (await user.minionIsBusy()) {
			return [true, 'minion is busy'];
		}
		if (!user.hasSkillReqs(this.skillRequirements)) {
			return [true, "doesn't meet skill requirements"];
		}
		if (this.quantity) {
			const itemCost = await this.calcFoodForUser(user, false);
			if (!user.owns(itemCost)) {
				return [true, `doesn't have ${itemCost.clone().remove(user.bankWithGP)}`];
			}
		}

		const gearPercent = calcSetupPercent(
			this.bisGear,
			user.gear[this.gearSetup],
			this.mostImportantStat,
			this.ignoreStats,
			this.additionalItemBoosts.length > 0
		);
		if (gearPercent < 20) {
			return [true, 'has terrible gear'];
		}

		return [false];
	}

	async calcFoodForUser(user: MUser, solo = false) {
		const kc = await user.getKC(this.id);
		const itemsToRemove = calcFood({ solo, kc, user });
		if (this.itemCost) {
			return this.itemCost({
				user,
				kills: this.quantity ?? 0,
				baseFood: itemsToRemove,
				solo
			});
		}
		return itemsToRemove.multiply(this.quantity ?? 0);
	}

	async calculateBossUsers() {
		const {
			speedMaxReduction: maxReduction,
			speedGearWeight: speedReductionForGear,
			speedKcWeight: speedReductionForKC
		} = this;
		// The total combined values for item boosts equal their relative contribution to the speed
		const speedReductionForBoosts = this.boostMax ?? sumArr(this.itemBoosts.map(i => i[1]));
		const totalSpeedReduction = speedReductionForGear + speedReductionForKC + speedReductionForBoosts;
		const ratingItems = this.gearRatingSetup?.allItems() ?? [];

		const bossUsers: BossUser[] = [];
		let totalPercent = 0;

		const solo = this.users!.length === 1;

		// Track user len outside the loop because the loop corrupts it. (calcFoodForUser())
		for (const user of this.users!) {
			const gear = user.gear[this.gearSetup];
			const debugStr = [];
			let userPercentChange = 0;

			// Gear
			const rawGearPercent = calcSetupPercent(
				this.bisGear,
				gear,
				this.mostImportantStat,
				this.ignoreStats,
				this.additionalItemBoosts.length > 0
			);
			const gearPercent =
				this.additionalItemBoosts.length > 0 ? taperBoostPercent(rawGearPercent) : rawGearPercent;
			const gearBoostPercent = calcPercentOfNum(gearPercent, speedReductionForGear);
			userPercentChange += gearBoostPercent;
			const gearRating =
				ratingItems.length > 0
					? calcWhatPercent(ratingItems.filter(item => gear.hasEquipped(item)).length, ratingItems.length)
					: Math.min(100, gearPercent);
			debugStr.push(`**Gear**[${gearRating.toFixed(1)}%]`);

			// KC
			const kc = await user.getKC(this.id);
			const kcPercent = Math.min(100, calcWhatPercent(kc, this.kcLearningCap));
			const kcBoostPercent = calcPercentOfNum(kcPercent, speedReductionForKC);
			userPercentChange += kcBoostPercent;
			debugStr.push(`**KC**[${kcPercent.toFixed(1)}%]`);

			// Item boosts
			let boostRating = 0;
			if (this.itemBoosts.length > 0) {
				let itemBoosts = 0;
				for (const [name, amount] of this.itemBoosts) {
					if (gear.hasEquipped(name, false, true)) {
						itemBoosts += amount;
					}
				}
				const baseItemBoostPercent = calcWhatPercent(itemBoosts, speedReductionForBoosts);
				if (this.additionalItemBoosts.length > 0) {
					const additionalItemBoosts = sumArr(
						this.additionalItemBoosts.map(([name, amount]) =>
							gear.hasEquipped(name, false, false) ? amount : 0
						)
					);
					const rawItemBoostPercent =
						baseItemBoostPercent + calcWhatPercent(additionalItemBoosts, speedReductionForBoosts);
					const itemBoostPercent = taperBoostPercent(rawItemBoostPercent);
					const averagePercent = (gearPercent + kcPercent + itemBoostPercent) / 3;
					userPercentChange = averagePercent;
					boostRating = Math.min(100, itemBoostPercent);
					debugStr.push(`**Item boosts**[${boostRating.toFixed(1)}%]`);
				} else {
					const itemBoostsBoostPercent = calcPercentOfNum(baseItemBoostPercent, speedReductionForBoosts);
					userPercentChange += itemBoostsBoostPercent;
					debugStr.push(`**Item boosts**[${baseItemBoostPercent.toFixed(1)}%]`);
				}
			}

			// Cap display ratings only; speed and death calculations keep the full bonuses.
			const averageRating = (gearRating + kcPercent + boostRating) / 3;
			debugStr.push(
				`**${this.additionalItemBoosts.length > 0 ? 'Average' : 'Total'}**[${
					this.additionalItemBoosts.length > 0
						? averageRating.toFixed(2)
						: calcWhatPercent(userPercentChange, totalSpeedReduction).toFixed(2)
				}%]`
			);

			// Death chance
			const deathKcBoostPercent =
				this.additionalItemBoosts.length > 0
					? calcPercentOfNum(kcPercent, speedReductionForKC)
					: kcBoostPercent;
			const deathGearBoostPercent =
				this.additionalItemBoosts.length > 0
					? calcPercentOfNum(Math.min(100, gearPercent), speedReductionForGear)
					: gearBoostPercent;
			let deathChance = this.canDie
				? Math.max(0, reduceNumByPercent(55, deathKcBoostPercent * 2.4 + deathGearBoostPercent)) +
					randFloat(4.5, 5.5)
				: 0;
			if (this.customDeathChance) deathChance = this.customDeathChance(user, deathChance, solo);
			debugStr.push(`**Death**[${deathChance.toFixed(2)}%]`);

			// Apply a percentage of maxReduction based on the percent of total boosts.
			const percentToAdd =
				((this.additionalItemBoosts.length > 0
					? userPercentChange / 100
					: userPercentChange / totalSpeedReduction) *
					maxReduction) /
				this.users!.length;
			totalPercent += percentToAdd;

			bossUsers.push({
				user,
				userPercentChange,
				itemsToRemove: new Bank(),
				debugStr: debugStr.join(' '),
				deathChance
			});
		}

		let duration = this.baseDuration;
		duration = reduceNumByPercent(duration, totalPercent);

		// Reduce or increase the duration based on the team size. Solo is longer, big team is faster.
		duration -= duration * (teamSizeBoostPercent(this.users!.length) / 100);

		const teamConduitBonus =
			sumArr(
				this.users!.map(u => {
					const { upgrades, maintenance, assignment } = readState(u);
					return getGlobalBossSpeedBonus(upgrades, maintenance, assignment);
				})
			) / this.users!.length;
		if (teamConduitBonus > 0) {
			duration = reduceNumByPercent(duration, teamConduitBonus * 100);
			this.boosts.push(`${(teamConduitBonus * 100).toFixed(0)}% faster kills (Grand Conduit - Warcamp)`);
		}

		if (isWeekend()) {
			this.boosts.push('5% Weekend boost');
			duration = reduceNumByPercent(duration, 5);
		}

		return {
			bossUsers,
			duration,
			totalPercent
		};
	}

	async start() {
		await this.init();
		await this.validateTeam();

		for (const bossUser of this.bossUsers) {
			if (!bossUser.user.owns(bossUser.itemsToRemove)) {
				throw `${bossUser.user.username} doesn't have enough supplies, they need: ${bossUser.itemsToRemove}.`;
			}
		}

		const totalCost = new Bank();

		if (this.skipInvalidUsers) {
			// Handle big masses - Asynchronously process food removal to speed it up dramatically
			await Promise.allSettled(
				this.bossUsers.map(bu => bu.user.removeItemsFromBank(bu.itemsToRemove).catch(() => (bu.invalid = true)))
			);
			this.bossUsers = this.bossUsers.filter(bu => !bu.invalid);
			this.bossUsers.map(bu => totalCost.add(bu.itemsToRemove));
		} else {
			// Small masses that fail if a user has no food anymore.
			for (const bossUser of this.bossUsers) {
				await bossUser.user.removeItemsFromBank(bossUser.itemsToRemove);
				totalCost.add(bossUser.itemsToRemove);
			}
		}
		if (this.settingsKeys) {
			ClientSettings.updateBankSetting(this.settingsKeys[0], totalCost);
		}

		const monster = effectiveMonsters.find(m => m.id === this.id);
		if (!monster) {
			console.error(`No monster for ${this.id}`);
		} else {
			await trackLoot({
				changeType: 'cost',
				totalCost,
				id: monster.name,
				type: 'Monster',
				users: this.bossUsers.map(i => ({
					id: i.user.id,
					cost: i.itemsToRemove
				}))
			});
		}

		await ActivityManager.startTrip<NewBossOptions>({
			userID: this.users![0].id,
			channelId: this.channelId,
			quantity: this.quantity!,
			duration: this.duration,
			type: this.activity,
			users: this.bossUsers.map(u => u.user.id),
			bossUsers: this.bossUsers.map(u => ({
				...u,
				itemsToRemove: u.itemsToRemove.toJSON(),
				user: u.user.id
			})),
			bossID: this.id
		});
		return {
			bossUsers: this.bossUsers
		};
	}

	async simulate() {
		const table = new Table();
		table.addHeader(
			'Team Size',
			'%',
			'Duration',
			'Death Chance',
			'DWWH Chance',
			'DWWH Hours',
			'Item Cost For DWWH'
		);

		const arr = Array(30).fill(this.leader);
		for (const num of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
			this.users = arr.slice(0, num);
			const { bossUsers, duration } = await this.calculateBossUsers();
			if (this.users.length !== bossUsers.length) {
				console.error('wtfffffffff');
			}
			const dwwhChance = calcDwwhChance(bossUsers.length, false);
			table.addRow(
				bossUsers.length.toString(),
				bossUsers[0].userPercentChange.toFixed(1),
				formatDuration(duration),
				bossUsers[0].deathChance.toFixed(1),
				dwwhChance.toString(),
				formatDuration(dwwhChance * duration),
				bossUsers[0].itemsToRemove.multiply(bossUsers.length).multiply(dwwhChance).toString()
			);
		}

		return { buffer: Buffer.from(table.toString()), name: 'boss-sim.txt' };
	}
}
