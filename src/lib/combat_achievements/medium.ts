import { Time } from '@oldschoolgg/toolkit';
import { ItemGroups, Monsters } from 'oldschooljs';

import { isCertainMonsterTrip } from '@/lib/combat_achievements/caUtils.js';
import type { CombatAchievement } from '@/lib/combat_achievements/combatAchievements.js';
import { Requirements } from '@/lib/structures/Requirements.js';
import type { MonsterActivityTaskOptions } from '@/lib/types/minions.js';

export const mediumCombatAchievements: CombatAchievement[] = [
	{
		id: 100,
		name: 'Pray for Success',
		type: 'perfection',
		monster: 'Barrows',
		desc: 'Kill all six Barrows Brothers and loot the Barrows chest without taking any damage from any of the brothers.',
		rng: {
			chancePerKill: 10,
			hasChance: isCertainMonsterTrip(Monsters.Barrows.id)
		}
	},
	{
		id: 101,
		name: 'Barrows Champion',
		type: 'kill_count',
		monster: 'Barrows',
		desc: 'Open the Barrows chest 25 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Barrows.id]: 25
			}
		})
	},
	{
		id: 102,
		name: "Can't Touch Me",
		type: 'mechanical',
		monster: 'Barrows',
		desc: 'Kill Dharok, Verac, Torag and Guthan without letting them attack you with melee.',
		rng: {
			chancePerKill: 50,
			hasChance: isCertainMonsterTrip(Monsters.Barrows.id)
		}
	},
	{
		id: 103,
		name: 'Brutal, Big, Black and Firey',
		type: 'kill_count',
		monster: 'Brutal Black Dragon',
		desc: 'Kill a Brutal Black Dragon.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.BrutalBlackDragon.id]: 1
			}
		})
	},
	{
		id: 104,
		name: 'Bryophyta Champion',
		type: 'kill_count',
		monster: 'Bryophyta',
		desc: 'Kill Bryophyta 5 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Bryophyta.id]: 5
			}
		})
	},
	{
		id: 105,
		name: 'Quick Cutter',
		type: 'mechanical',
		monster: 'Bryophyta',
		desc: "Kill all 3 of Bryophyta's growthlings within 3 seconds of the first one dying.",
		rng: {
			chancePerKill: 15,
			hasChance: isCertainMonsterTrip(Monsters.Bryophyta.id)
		}
	},
	{
		id: 106,
		name: 'Chaos Fanatic Champion',
		type: 'kill_count',
		monster: 'Chaos Fanatic',
		desc: 'Kill the Chaos Fanatic 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.ChaosFanatic.id]: 10
			}
		})
	},
	{
		id: 107,
		name: 'Sorry, What Was That?',
		type: 'perfection',
		monster: 'Chaos Fanatic',
		desc: 'Kill the Chaos Fanatic without anyone being hit by his explosion attack.',
		rng: {
			chancePerKill: 20,
			hasChance: isCertainMonsterTrip(Monsters.ChaosFanatic.id)
		}
	},
	{
		id: 108,
		name: "I'd Rather Not Learn",
		type: 'perfection',
		monster: 'Crazy Archaeologist',
		desc: "Kill the Crazy Archaeologist without anyone being hit by his 'Rain of Knowledge' attack.",
		rng: {
			chancePerKill: 20,
			hasChance: isCertainMonsterTrip(Monsters.CrazyArchaeologist.id)
		}
	},
	{
		id: 109,
		name: 'Crazy Archaeologist Champion',
		type: 'kill_count',
		monster: 'Crazy Archaeologist',
		desc: 'Kill the Crazy Archaeologist 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.CrazyArchaeologist.id]: 10
			}
		})
	},
	{
		id: 110,
		name: 'Mage of the Ruins',
		type: 'mechanical',
		monster: 'Crazy Archaeologist',
		desc: 'Kill the Crazy Archaeologist with only magical attacks.',
		details: 'You must be training Magic.',
		rng: {
			chancePerKill: 1,
			hasChance: (data, user) =>
				isCertainMonsterTrip(Monsters.CrazyArchaeologist.id)(data) && user.getAttackStyles().includes('magic')
		}
	},
	{
		id: 111,
		name: 'Dagannoth Prime Champion',
		type: 'kill_count',
		monster: 'Dagannoth Prime',
		desc: 'Kill Dagannoth Prime 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.DagannothPrime.id]: 10
			}
		})
	},
	{
		id: 112,
		name: 'Dagannoth Rex Champion',
		type: 'kill_count',
		monster: 'Dagannoth Rex',
		desc: 'Kill Dagannoth Rex 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.DagannothRex.id]: 10
			}
		})
	},
	{
		id: 113,
		name: 'A Frozen King',
		type: 'mechanical',
		monster: 'Dagannoth Rex',
		desc: 'Kill Dagannoth Rex whilst he is immobilized.',
		rng: {
			chancePerKill: 15,
			hasChance: isCertainMonsterTrip(Monsters.DagannothRex.id)
		}
	},
	{
		id: 114,
		name: 'Dagannoth Supreme Champion',
		type: 'kill_count',
		monster: 'Dagannoth Supreme',
		desc: 'Kill Dagannoth Supreme 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.DagannothSupreme.id]: 10
			}
		})
	},
	{
		id: 115,
		name: "I'd Rather Be Illiterate",
		type: 'perfection',
		monster: 'Deranged Archaeologist',
		desc: "Kill the Deranged Archaeologist without anyone being hit by his 'Learn to Read' attack.",
		rng: {
			chancePerKill: 15,
			hasChance: isCertainMonsterTrip(Monsters.DerangedArchaeologist.id)
		}
	},
	{
		id: 116,
		name: 'Mage of the Swamp',
		type: 'mechanical',
		monster: 'Deranged Archaeologist',
		desc: 'Kill the Deranged Archaeologist with only magical attacks.',
		details: 'You must be training Magic.',
		rng: {
			chancePerKill: 1,
			hasChance: (data, user) =>
				isCertainMonsterTrip(Monsters.DerangedArchaeologist.id)(data) &&
				user.getAttackStyles().includes('magic')
		}
	},
	{
		id: 117,
		name: 'Deranged Archaeologist Champion',
		type: 'kill_count',
		monster: 'Deranged Archaeologist',
		desc: 'Kill the Deranged Archaeologist 25 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.DerangedArchaeologist.id]: 25
			}
		})
	},
	{
		id: 118,
		name: 'A Smashing Time',
		type: 'kill_count',
		monster: 'Gargoyle',
		desc: 'Kill a Gargoyle.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Gargoyle.id]: 1
			}
		})
	},
	{
		id: 119,
		name: 'Giant Mole Champion',
		type: 'kill_count',
		monster: 'Giant Mole',
		desc: 'Kill the Giant mole 25 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.GiantMole.id]: 1
			}
		})
	},
	{
		id: 120,
		name: 'Avoiding Those Little Arms',
		type: 'perfection',
		monster: 'Giant Mole',
		desc: 'Kill the Giant Mole without her damaging anyone.',
		rng: {
			chancePerKill: 35,
			hasChance: isCertainMonsterTrip(Monsters.GiantMole.id)
		}
	},
	{
		id: 121,
		name: 'King Black Dragon Champion',
		type: 'kill_count',
		monster: 'King Black Dragon',
		desc: 'Kill the King Black Dragon 25 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.KingBlackDragon.id]: 25
			}
		})
	},
	{
		id: 122,
		name: 'Claw Clipper',
		type: 'mechanical',
		monster: 'King Black Dragon',
		desc: 'Kill the King Black Dragon with the Protect from Melee prayer activated.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.KingBlackDragon.id]: 1
			}
		})
	},
	{
		id: 123,
		name: 'Antifire Protection',
		type: 'restriction',
		monster: 'King Black Dragon',
		desc: 'Kill the King Black Dragon with an antifire potion active and an antidragon shield equipped.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.KingBlackDragon.id]: 1
			}
		})
	},
	{
		id: 124,
		name: 'Hide Penetration',
		type: 'restriction',
		monster: 'King Black Dragon',
		desc: 'Kill the King Black Dragon with a stab weapon.',
		details:
			'You must be training melee and have a weapon equipped in melee gear with a positive stab attack bonus.',
		rng: {
			chancePerKill: 1,
			hasChance: (data, user) => {
				const wep = user.gear.melee.equippedWeapon();
				return (
					isCertainMonsterTrip(Monsters.KingBlackDragon.id)(data) &&
					!user.getAttackStyles().includes('magic') &&
					!user.getAttackStyles().includes('ranged') &&
					wep !== null &&
					Boolean(wep.equipment) &&
					Boolean(wep.equipment?.attack_stab ?? -1 > 0)
				);
			}
		}
	},
	{
		id: 125,
		name: 'Master of Broad Weaponry',
		type: 'kill_count',
		monster: 'Kurask',
		desc: 'Kill a Kurask.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Kurask.id]: 1
			}
		})
	},
	// {
	// 	id: 126,
	// 	name: 'Sit Back and Relax',
	// 	type: 'mechanical',
	// 	monster: 'Other',
	// 	desc: 'Deal 100 damage to creatures using undead thralls.',
	// 	notPossible: true
	// },
	{
		id: 127,
		name: 'Back to the Wall',
		type: 'mechanical',
		monster: 'Obor',
		desc: 'Kill Obor without being pushed back more than one square by his knockback attack.',
		rng: {
			chancePerKill: 15,
			hasChance: isCertainMonsterTrip(Monsters.Obor.id)
		}
	},
	{
		id: 128,
		name: 'Squashing the Giant',
		type: 'perfection',
		monster: 'Obor',
		desc: 'Kill Obor without taking any damage off prayer.',
		rng: {
			chancePerKill: 15,
			hasChance: isCertainMonsterTrip(Monsters.Obor.id)
		}
	},
	{
		id: 129,
		name: 'Obor Champion',
		type: 'kill_count',
		monster: 'Obor',
		desc: 'Kill Obor 5 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Obor.id]: 5
			}
		})
	},
	{
		id: 130,
		name: 'Newspaper Enthusiast',
		type: 'restriction',
		monster: 'Sarachnis',
		desc: 'Kill Sarachnis with a crush weapon.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Sarachnis.id]: 1
			}
		})
	},
	{
		id: 131,
		name: 'Sarachnis Champion',
		type: 'kill_count',
		monster: 'Sarachnis',
		desc: 'Kill Sarachnis 25 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Sarachnis.id]: 25
			}
		})
	},
	{
		id: 132,
		name: 'A Frozen Foe from the Past',
		type: 'kill_count',
		monster: 'Skeletal Wyvern',
		desc: 'Kill a Skeletal Wyvern.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.SkeletalWyvern.id]: 1
			}
		})
	},
	{
		id: 133,
		name: 'Demonbane Weaponry',
		type: 'restriction',
		monster: 'Skotizo',
		desc: 'Kill Skotizo with a demonbane weapon equipped.',
		details: 'You must have a demonbane weapon equipped.',
		rng: {
			chancePerKill: 1,
			hasChance: (data, user) =>
				isCertainMonsterTrip(Monsters.Skotizo.id)(data) && user.hasEquipped(ItemGroups.demonBaneWeapons)
		}
	},
	{
		id: 134,
		name: 'Skotizo Champion',
		type: 'kill_count',
		monster: 'Skotizo',
		desc: 'Kill Skotizo once.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Skotizo.id]: 1
			}
		})
	},
	{
		id: 135,
		name: 'Demonic Weakening',
		type: 'mechanical',
		monster: 'Skotizo',
		desc: 'Kill Skotizo with no altars active.',
		rng: {
			chancePerKill: 5,
			hasChance: isCertainMonsterTrip(Monsters.Skotizo.id)
		}
	},
	{
		id: 136,
		name: 'Tempoross Champion',
		type: 'kill_count',
		monster: 'Tempoross',
		desc: 'Subdue Tempoross 10 times.',
		requirements: new Requirements().add({
			minigames: {
				tempoross: 10
			}
		})
	},
	{
		id: 137,
		name: 'The Lone Angler',
		type: 'perfection',
		monster: 'Tempoross',
		desc: 'Subdue Tempoross alone without getting hit by any fires, torrents or waves.',
		rng: {
			chancePerKill: 25,
			hasChance: data => data.type === 'Tempoross'
		}
	},
	{
		id: 138,
		name: 'Leaving No One Behind',
		type: 'restriction',
		monster: 'Wintertodt',
		desc: 'Subdue the Wintertodt without any of the Pyromancers falling.',
		rng: {
			chancePerKill: 50,
			hasChance: 'Wintertodt'
		}
	},
	{
		id: 139,
		name: 'Can We Fix It?',
		type: 'perfection',
		monster: 'Wintertodt',
		desc: 'Subdue the Wintertodt without allowing all 4 braziers to be broken at the same time.',
		rng: {
			chancePerKill: 6,
			hasChance: data => data.type === 'Wintertodt'
		}
	},
	{
		id: 140,
		name: 'Wintertodt Champion',
		type: 'kill_count',
		monster: 'Wintertodt',
		desc: 'Subdue the Wintertodt 10 times.',
		requirements: new Requirements().add({
			minigames: {
				wintertodt: 10
			}
		})
	},
	{
		id: 141,
		name: 'Scurrius Champion',
		type: 'kill_count',
		monster: 'Scurrius',
		desc: 'Kill Scurrius 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Scurrius.id]: 10
			}
		})
	},
	{
		id: 142,
		name: 'Perfect Scurrius',
		type: 'perfection',
		monster: 'Scurrius',
		desc: 'Kill Scurrius in a private instance without taking damage from the following attacks: Tail Swipe and Falling Bricks. Pray correctly against the following attacks: Flying Fur and Bolts of Electricity.',
		rng: {
			chancePerKill: 10,
			hasChance: isCertainMonsterTrip(Monsters.Scurrius.id)
		}
	},
	{
		id: 143,
		name: 'Efficient Pest Control',
		type: 'mechanical',
		monster: 'Scurrius',
		desc: "Kill 6 Giant Rats within Scurrius' lair in 3 seconds.",
		rng: {
			chancePerKill: 10,
			hasChance: isCertainMonsterTrip(Monsters.Scurrius.id)
		}
	},
	{
		id: 144,
		name: "You're a wizard",
		desc: 'Kill the Hueycoatl using only earth spells.',
		type: 'restriction',
		monster: 'TheHueycoatl',
		rng: {
			chancePerKill: 10,
			hasChance: isCertainMonsterTrip(Monsters.TheHueycoatl.id)
		}
	},
	{
		id: 145,
		name: 'Hueycoatl Champion',
		desc: 'Kill the Hueycoatl once.',
		type: 'kill_count',
		monster: 'TheHueycoatl',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.TheHueycoatl.id]: 1
			}
		})
	},
	{
		id: 146,
		name: 'Temotli Triumph',
		desc: 'Kill Amoxliatl using only glacial temotli as a weapon.',
		type: 'restriction',
		monster: 'Amoxliatl',
		details: 'You must have a Glacial temotli equipped.',
		rng: {
			chancePerKill: 1,
			hasChance: (data, user) =>
				isCertainMonsterTrip(Monsters.Amoxliatl.id)(data) && user.hasEquipped('Glacial temotli')
		}
	},
	{
		id: 147,
		name: 'Amoxliatl Champion',
		desc: 'Kill Amoxliatl once.',
		type: 'kill_count',
		monster: 'Amoxliatl',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Amoxliatl.id]: 1
			}
		})
	},
	{
		id: 148,
		name: 'It takes too long',
		type: 'mechanical',
		monster: 'Royal Titans',
		desc: 'Kill both Royal Titans while they are charging up their area attack. Both titans must die during the same charging phase.',
		rng: {
			chancePerKill: 10,
			hasChance: data =>
				isCertainMonsterTrip(Monsters.Branda.id)(data) ||
				isCertainMonsterTrip(Monsters.Eldric.id)(data) ||
				isCertainMonsterTrip(Monsters.RoyalTitans.id)(data)
		}
	},
	{
		id: 149,
		name: 'Royal Titan Adept',
		type: 'kill_count',
		monster: 'Royal Titans',
		desc: 'Kill the Royal Titans 25 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				'Royal Titans': [25, Monsters.Branda.id, Monsters.Eldric.id, Monsters.RoyalTitans.id]
			}
		})
	},
	{
		id: 150,
		name: 'Royal Titan Champion',
		type: 'kill_count',
		monster: 'Royal Titans',
		desc: 'Kill the Royal Titans 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				'Royal Titans': [10, Monsters.Branda.id, Monsters.Eldric.id, Monsters.RoyalTitans.id]
			}
		})
	},
	{
		id: 151,
		name: 'Brutus Champion',
		type: 'kill_count',
		monster: 'Brutus',
		desc: 'Kill Brutus 10 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.Brutus.id]: 10
			}
		})
	},
	{
		id: 152,
		name: 'Beef vs Beef',
		type: 'perfection',
		monster: 'Brutus',
		desc: 'Kill Brutus whilst neither equipping nor consuming anything.',
		rng: {
			chancePerKill: 10,
			hasChance: isCertainMonsterTrip(Monsters.Brutus.id)
		}
	},
	{
		id: 153,
		name: 'Perilous Novice',
		type: 'kill_count',
		monster: 'Moons of Peril',
		desc: 'Open the Reward Chest 5 times.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.MoonsofPeril.id]: 5
			}
		})
	},
	{
		id: 154,
		name: 'Lunar Triplet',
		type: 'kill_count',
		monster: 'Moons of Peril',
		desc: 'Open the Reward Chest after defeating all three Moons.',
		requirements: new Requirements().add({
			kcRequirement: {
				[Monsters.MoonsofPeril.id]: 1
			}
		})
	},
	{
		id: 155,
		name: 'Moons of Peril Speed-Trialist',
		type: 'speed',
		monster: 'Moons of Peril',
		desc: 'Defeat all three Moons in one run in under 8 minutes.',
		rng: {
			chancePerKill: 1,
			hasChance: data => {
				const qty = (data as MonsterActivityTaskOptions).q;
				const timePerKill = data.duration / Time.Minute / qty;
				return isCertainMonsterTrip(Monsters.MoonsofPeril.id)(data) && timePerKill < 8;
			}
		}
	},
	{
		id: 156,
		name: 'Back to Our Roots',
		type: 'restriction',
		monster: 'Moons of Peril',
		desc: 'Defeat all three Moons in one run by only attacking with a Dragon Scimitar.',
		rng: {
			chancePerKill: 1,
			hasChance: (data, user) =>
				isCertainMonsterTrip(Monsters.MoonsofPeril.id)(data) && user.gear.melee.hasEquipped('Dragon scimitar')
		}
	}
];
