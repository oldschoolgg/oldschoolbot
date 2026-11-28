import { Bank, itemID } from 'oldschooljs';

type PetForm = {
	pet: number;
	requires?: number;
	addToCollectionLog?: true;
	customRequirement?: (user: MUser) => true | string | Promise<true | string>;
};

type RandomPetForm = PetForm & { chance: number; cost?: never; freeFrom?: never };
type CostPetForm = PetForm & { cost: Bank[]; freeFrom?: number[]; chance?: never };
type PetMetamorph = RandomPetForm | CostPetForm;

export type PetVariation = {
	base: number;
	metamorphs: PetMetamorph[];
	costNotice?: string;
};

export const petMetamorphUnlockableMap = {
	toa: {
		base: itemID("Tumeken's guardian"),
		metamorphs: [
			{ pet: itemID("Tumeken's guardian"), chance: 1 },
			{ pet: itemID("Elidinis' guardian"), chance: 1 },
			{ pet: itemID('Zebo'), chance: 1, requires: itemID('Remnant of Zebak') },
			{ pet: itemID('Kephriti'), chance: 1, requires: itemID('Remnant of Kephri') },
			{ pet: itemID('Babi'), chance: 1, requires: itemID('Remnant of Ba-Ba') },
			{ pet: itemID('Akkhito'), chance: 1, requires: itemID('Remnant of Akkha') },
			{ pet: itemID("Tumeken's damaged guardian"), chance: 1, requires: itemID('Ancient remnant') },
			{ pet: itemID("Elidinis' damaged guardian"), chance: 1, requires: itemID('Ancient remnant') }
		]
	},
	nightmare: {
		base: itemID('Little nightmare'),
		metamorphs: [
			{ pet: itemID('Little nightmare'), chance: 1 },
			{ pet: itemID('Little parasite'), chance: 1, requires: itemID('Parasitic egg') }
		]
	},
	araxxor: {
		base: itemID('Nid'),
		metamorphs: [
			{ pet: itemID('Nid'), chance: 1 },
			{ pet: itemID('Rax'), chance: 1, requires: itemID('Coagulated venom') }
		]
	},
	chambers: {
		base: itemID('Olmlet'),
		metamorphs: [
			{ pet: itemID('Olmlet'), chance: 1 },
			{ pet: itemID('Puppadile'), chance: 1, requires: itemID('Metamorphic dust') },
			{ pet: itemID('Tektiny'), chance: 1, requires: itemID('Metamorphic dust') },
			{ pet: itemID('Enraged tektiny'), chance: 1, requires: itemID('Metamorphic dust') },
			{ pet: itemID('Vanguard'), chance: 1, requires: itemID('Metamorphic dust') },
			{ pet: itemID('Vasa minirio'), chance: 1, requires: itemID('Metamorphic dust') },
			{ pet: itemID('Vespina'), chance: 1, requires: itemID('Metamorphic dust') },
			{ pet: itemID('Flying vespina'), chance: 1, requires: itemID('Metamorphic dust') }
		]
	},
	theatre: {
		base: itemID("Lil' zik"),
		metamorphs: [
			{ pet: itemID("Lil' zik"), chance: 1 },
			{ pet: itemID("Lil' Maiden"), chance: 1, requires: itemID('Sanguine dust') },
			{ pet: itemID("Lil' Bloat"), chance: 1, requires: itemID('Sanguine dust') },
			{ pet: itemID("Lil' Nylo"), chance: 1, requires: itemID('Sanguine dust') },
			{ pet: itemID("Lil' Sot"), chance: 1, requires: itemID('Sanguine dust') },
			{ pet: itemID("Lil' Xarp"), chance: 1, requires: itemID('Sanguine dust') }
		]
	},
	squirrel: {
		base: itemID('Giant squirrel'),
		metamorphs: [
			{ pet: itemID('Giant squirrel'), chance: 1 },
			{ pet: itemID('Dark squirrel'), chance: 1, requires: itemID('Dark acorn') },
			{ pet: itemID('Bone squirrel'), chance: 1, requires: itemID('Calcified acorn') }
		]
	},
	sraracha: {
		base: itemID('Sraracha'),
		metamorphs: [
			{ pet: itemID('Sraracha'), chance: 1 },
			{ pet: itemID('Sraracha (orange)'), chance: 1, requires: itemID('Orange egg sac') },
			{ pet: itemID('Sraracha (blue)'), chance: 1, requires: itemID('Blue egg sac') }
		]
	},
	muspah: {
		base: itemID('Muphin'),
		metamorphs: [
			{ pet: itemID('Muphin'), chance: 1 },
			{ pet: itemID('Muphin (melee)'), chance: 1, requires: itemID('Charged ice') },
			{ pet: itemID('Muphin (shielded)'), chance: 1, requires: itemID('Charged ice') }
		]
	},
	beaver: {
		base: itemID('Beaver'),
		metamorphs: [
			{
				pet: itemID('Beaver'),
				cost: [new Bank().add('Logs')],
				requires: itemID('Funky shaped log'),
				freeFrom: [itemID('Beaver (pheasant)'), itemID('Beaver (fox)')]
			},
			{ pet: itemID('Beaver (oak)'), cost: [new Bank().add('Oak logs')], requires: itemID('Funky shaped log') },
			{
				pet: itemID('Beaver (willow)'),
				cost: [new Bank().add('Willow logs')],
				requires: itemID('Funky shaped log')
			},
			{ pet: itemID('Beaver (teak)'), cost: [new Bank().add('Teak logs')], requires: itemID('Funky shaped log') },
			{
				pet: itemID('Beaver (jatoba)'),
				cost: [new Bank().add('Jatoba logs')],
				requires: itemID('Funky shaped log')
			},
			{
				pet: itemID('Beaver (maple)'),
				cost: [new Bank().add('Maple logs')],
				requires: itemID('Funky shaped log')
			},
			{
				pet: itemID('Beaver (mahogany)'),
				cost: [new Bank().add('Mahogany logs')],
				requires: itemID('Funky shaped log')
			},
			{
				pet: itemID('Beaver (arctic pine)'),
				cost: [new Bank().add('Arctic pine logs')],
				requires: itemID('Funky shaped log')
			},
			{ pet: itemID('Beaver (yew)'), cost: [new Bank().add('Yew logs')], requires: itemID('Funky shaped log') },
			{
				pet: itemID('Beaver (camphor)'),
				cost: [new Bank().add('Camphor logs')],
				requires: itemID('Funky shaped log')
			},
			{
				pet: itemID('Beaver (magic)'),
				cost: [new Bank().add('Magic logs')],
				requires: itemID('Funky shaped log')
			},
			{
				pet: itemID('Beaver (ironwood)'),
				cost: [new Bank().add('Ironwood logs')],
				requires: itemID('Funky shaped log')
			},
			{
				pet: itemID('Beaver (redwood)'),
				cost: [new Bank().add('Redwood logs')],
				requires: itemID('Funky shaped log')
			},
			{
				pet: itemID('Beaver (rosewood)'),
				cost: [new Bank().add('Rosewood logs')],
				requires: itemID('Funky shaped log')
			},
			{ pet: itemID('Beaver (pheasant)'), chance: 1, requires: itemID('Golden pheasant egg') },
			{ pet: itemID('Beaver (fox)'), chance: 1, requires: itemID('Fox whistle') }
		]
	},
	rift: {
		base: itemID('Rift guardian'),
		costNotice:
			"This is a temporary cost while we're considering how best to handle Rift guardian metamorph mechanics.",
		metamorphs: [
			{ pet: itemID('Greatish guardian'), chance: 1, requires: itemID("Guardian's eye") },
			{
				pet: itemID('Rift guardian (air)'),
				cost: [new Bank().add('Air rune', 10_000).add('Coins', 1_000_000)],
				freeFrom: [itemID('Greatish guardian')]
			},
			{
				pet: itemID('Rift guardian (mind)'),
				cost: [new Bank().add('Mind rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (water)'),
				cost: [new Bank().add('Water rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (earth)'),
				cost: [new Bank().add('Earth rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (fire)'),
				cost: [new Bank().add('Fire rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (body)'),
				cost: [new Bank().add('Body rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (cosmic)'),
				cost: [new Bank().add('Cosmic rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (chaos)'),
				cost: [new Bank().add('Chaos rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (nature)'),
				cost: [new Bank().add('Nature rune', 10_000).add('Coins', 1_000_000)]
			},
			{ pet: itemID('Rift guardian (law)'), cost: [new Bank().add('Law rune', 10_000).add('Coins', 1_000_000)] },
			{
				pet: itemID('Rift guardian (death)'),
				cost: [new Bank().add('Death rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (soul)'),
				cost: [new Bank().add('Soul rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (astral)'),
				cost: [new Bank().add('Astral rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (blood)'),
				cost: [new Bank().add('Blood rune', 10_000).add('Coins', 1_000_000)]
			},
			{
				pet: itemID('Rift guardian (wrath)'),
				cost: [new Bank().add('Wrath rune', 10_000).add('Coins', 1_000_000)]
			}
		]
	}
} satisfies Record<string, PetVariation>;

export const allPetVariations: PetVariation[] = [
	...Object.values(petMetamorphUnlockableMap),
	{
		base: itemID('Rock golem'),
		metamorphs: [
			{ pet: itemID('Rock golem'), cost: [new Bank().add('Rock')] },
			{
				pet: itemID('Rock golem (granite)'),
				cost: [
					new Bank().add('Granite (500g)'),
					new Bank().add('Granite (2kg)'),
					new Bank().add('Granite (5kg)')
				]
			},
			{ pet: itemID('Rock golem (tin)'), cost: [new Bank().add('Tin ore')] },
			{ pet: itemID('Rock golem (copper)'), cost: [new Bank().add('Copper ore')] },
			{ pet: itemID('Rock golem (iron)'), cost: [new Bank().add('Iron ore')] },
			{ pet: itemID('Rock golem (silver)'), cost: [new Bank().add('Silver ore')] },
			{ pet: itemID('Rock golem (coal)'), cost: [new Bank().add('Coal')] },
			{ pet: itemID('Rock golem (gold)'), cost: [new Bank().add('Gold ore')] },
			{ pet: itemID('Rock golem (mithril)'), cost: [new Bank().add('Mithril ore')] },
			{ pet: itemID('Rock golem (adamant)'), cost: [new Bank().add('Adamantite ore')] },
			{ pet: itemID('Rock golem (runite)'), cost: [new Bank().add('Runite ore')] },
			{ pet: itemID('Rock golem (lovakite)'), cost: [new Bank().add('Lovakite ore')] },
			{ pet: itemID('Rock golem (daeyalt)'), cost: [new Bank().add('Daeyalt ore')] },
			{ pet: itemID('Rock golem (blurite)'), cost: [new Bank().add('Blurite ore')] },
			{ pet: itemID('Rock golem (amethyst)'), cost: [new Bank().add('Amethyst')] },
			{ pet: itemID('Rock golem (elemental)'), cost: [new Bank().add('Elemental ore')] },
			{ pet: itemID('Rock golem (lead)'), cost: [new Bank().add('Lead ore')] },
			{ pet: itemID('Rock golem (nickel)'), cost: [new Bank().add('Nickel ore')] },
			{ pet: itemID('Rock golem (rubium)'), cost: [new Bank().add('Rubium splinters')] }
		]
	},
	{
		base: itemID('Tangleroot'),
		metamorphs: [
			{ pet: itemID('Tangleroot'), chance: 1 },
			{ pet: itemID('Tangleroot (herb)'), chance: 1 },
			{ pet: itemID('Tangleroot (crystal)'), chance: 1 },
			{ pet: itemID('Tangleroot (dragonfruit)'), chance: 1 },
			{ pet: itemID('Tangleroot (redwood)'), chance: 1 },
			{ pet: itemID('Tangleroot (white lily)'), chance: 1 }
		]
	},
	{
		base: itemID('Phoenix'),
		metamorphs: [
			{ pet: itemID('Phoenix'), cost: [new Bank().add('Red firelighter')] },
			{ pet: itemID('Phoenix (blue)'), cost: [new Bank().add('Blue firelighter')] },
			{ pet: itemID('Phoenix (green)'), cost: [new Bank().add('Green firelighter')] },
			{ pet: itemID('Phoenix (purple)'), cost: [new Bank().add('Purple firelighter')] },
			{ pet: itemID('Phoenix (white)'), cost: [new Bank().add('White firelighter')] }
		]
	},
	{
		base: itemID('Rocky'),
		metamorphs: [
			{ pet: itemID('Rocky'), cost: [new Bank().add('White berries')] },
			{ pet: itemID('Red'), cost: [new Bank().add('Redberries')] },
			{ pet: itemID('Ziggy'), cost: [new Bank().add('Poison ivy berries')] }
		]
	},
	{
		base: itemID('Baby chinchompa (grey)'),
		metamorphs: [
			{ pet: itemID('Baby chinchompa (grey)'), chance: 1 },
			{ pet: itemID('Baby chinchompa (red)'), chance: 1 },
			{ pet: itemID('Baby chinchompa (black)'), chance: 1 },
			{ pet: itemID('Baby chinchompa (gold)'), chance: 10_000 }
		]
	},
	{
		base: itemID('Noon'),
		metamorphs: [
			{ pet: itemID('Noon'), chance: 1 },
			{ pet: itemID('Midnight'), chance: 1 }
		]
	},
	{
		base: itemID('Kalphite princess'),
		metamorphs: [
			{ pet: itemID('Kalphite princess'), chance: 1 },
			{ pet: itemID('Kalphite Princess (flying)'), chance: 1 }
		]
	},
	{
		base: itemID('Pet smoke devil'),
		metamorphs: [
			{ pet: itemID('Pet smoke devil'), chance: 1 },
			{ pet: itemID('Pet smoke devil (smoke)'), chance: 1 }
		]
	},
	{
		base: itemID('Pet snakeling'),
		metamorphs: [
			{ pet: itemID('Pet snakeling'), chance: 1 },
			{ pet: itemID('Pet snakeling (mutated)'), chance: 1 },
			{ pet: itemID('Pet snakeling (tanzanite)'), chance: 1 }
		]
	},
	{
		base: itemID('Venenatis spiderling'),
		metamorphs: [
			{ pet: itemID('Venenatis spiderling'), chance: 1 },
			{ pet: itemID('Venenatis spiderling (orphan)'), chance: 1 }
		]
	},
	{
		base: itemID('Callisto cub'),
		metamorphs: [
			{ pet: itemID('Callisto cub'), chance: 1 },
			{ pet: itemID('Callisto cub (orphan)'), chance: 1 }
		]
	},
	{
		base: itemID("Vet'ion jr."),
		metamorphs: [
			{ pet: itemID("Vet'ion jr."), chance: 1 },
			{ pet: itemID("Vet'ion jr. (skeletal)"), chance: 1 },
			{ pet: itemID("Vet'ion jr. (reanimated)"), chance: 1 }
		]
	},
	{
		base: itemID('Ikkle hydra'),
		metamorphs: [
			{ pet: itemID('Ikkle hydra'), chance: 1 },
			{ pet: itemID('Ikkle hydra (serpentine)'), chance: 1 },
			{ pet: itemID('Ikkle hydra (icy)'), chance: 1 },
			{ pet: itemID('Ikkle hydra (magna)'), chance: 1 }
		]
	},
	{
		base: itemID("Lil' creator"),
		metamorphs: [
			{ pet: itemID("Lil' creator"), chance: 1 },
			{ pet: itemID("Lil' destructor"), chance: 1 }
		]
	},
	{
		base: itemID('Pet dark core'),
		metamorphs: [
			{ pet: itemID('Pet dark core'), chance: 1 },
			{ pet: itemID('Pet corporeal critter'), chance: 1 }
		]
	},
	{
		base: itemID('Jal-nib-rek'),
		metamorphs: [
			{ pet: itemID('Jal-nib-rek'), chance: 1 },
			{ pet: itemID('Tzrek-zuk'), chance: 1 }
		]
	},
	{
		base: itemID('Baby mole'),
		metamorphs: [
			{ pet: itemID('Baby mole'), cost: [new Bank().add('Mole skin')] },
			{ pet: itemID('Baby mole-rat'), cost: [new Bank().add('Mole claw')] }
		]
	},
	{
		base: itemID('Heron'),
		metamorphs: [
			{ pet: itemID('Heron'), chance: 1 },
			{
				pet: itemID('Great blue heron'),
				chance: 1,
				customRequirement: user => {
					if (user.cl.has('Great blue heron')) return true;
					return `You need to unlock Great blue heron with ${globalClient.mentionCommand('create')} first.`;
				}
			}
		]
	},
	{
		base: itemID('Youngllef'),
		metamorphs: [
			{ pet: itemID('Youngllef'), chance: 1 },
			{
				pet: itemID('Corrupted youngllef'),
				chance: 1,
				addToCollectionLog: true,
				customRequirement: async user => {
					const [kcName, kcAmount] = await user.getKCByName('Corrupted gauntlet');
					if (kcAmount < 1) return `You need to have at least 1 ${kcName} KC.`;
					return true;
				}
			}
		]
	}
];

export const petUnlockItemIds = new Set(
	allPetVariations.flatMap(variation =>
		variation.metamorphs.flatMap(form => (form.requires === undefined ? [] : [form.requires]))
	)
);

export const petIdsFromVariations = allPetVariations.flatMap(variation => [
	variation.base,
	...variation.metamorphs.map(form => form.pet)
]);

export function getPetVariation(petId: number) {
	return allPetVariations.find(
		variation => variation.base === petId || variation.metamorphs.some(form => form.pet === petId)
	);
}
