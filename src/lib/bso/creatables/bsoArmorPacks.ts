import { Bank, type Item, Items } from 'oldschooljs';

export const bsoArmorSetsSrc: { unpacked: Bank; packed: Item }[] = [
	{
		unpacked: new Bank().add('Clown hat').add('Clown shirt').add('Clown leggings').add('Clown feet'),
		packed: Items.getOrThrow('Clown set')
	},
	{
		unpacked: new Bank().add('Acrobat hood').add('Acrobat shirt').add('Acrobat pants').add('Acrobat shoes'),
		packed: Items.getOrThrow('Acrobat set')
	},
	{
		unpacked: new Bank()
			.add('Ringmaster hat')
			.add('Ringmaster shirt')
			.add('Ringmaster pants')
			.add('Ringmaster boots'),
		packed: Items.getOrThrow('Ringmaster set')
	},
	{
		unpacked: new Bank().add('Acrylic hood').add('Acrylic top').add('Acrylic bottom').add('Acrylic boots'),
		packed: Items.getOrThrow('Acrylic set')
	},
	{
		unpacked: new Bank()
			.add('Warpriest of Zamorak helm')
			.add('Warpriest of Zamorak cuirass')
			.add('Warpriest of Zamorak greaves')
			.add('Warpriest of Zamorak boots')
			.add('Warpriest of Zamorak gauntlets')
			.add('Warpriest of Zamorak cape'),
		packed: Items.getOrThrow('Warpriest of Zamorak set')
	},
	{
		unpacked: new Bank()
			.add('Warpriest of Saradomin helm')
			.add('Warpriest of Saradomin cuirass')
			.add('Warpriest of Saradomin greaves')
			.add('Warpriest of Saradomin boots')
			.add('Warpriest of Saradomin gauntlets')
			.add('Warpriest of Saradomin cape'),
		packed: Items.getOrThrow('Warpriest of Saradomin set')
	},
	{
		unpacked: new Bank()
			.add('Warpriest of Armadyl helm')
			.add('Warpriest of Armadyl cuirass')
			.add('Warpriest of Armadyl greaves')
			.add('Warpriest of Armadyl boots')
			.add('Warpriest of Armadyl gauntlets')
			.add('Warpriest of Armadyl cape'),
		packed: Items.getOrThrow('Warpriest of Armadyl set')
	},
	{
		unpacked: new Bank()
			.add('Warpriest of Bandos helm')
			.add('Warpriest of Bandos cuirass')
			.add('Warpriest of Bandos greaves')
			.add('Warpriest of Bandos boots')
			.add('Warpriest of Bandos gauntlets')
			.add('Warpriest of Bandos cape'),
		packed: Items.getOrThrow('Warpriest of Bandos set')
	},
	{
		unpacked: new Bank()
			.add('Dwarven full helm')
			.add('Dwarven platebody')
			.add('Dwarven platelegs')
			.add('Dwarven boots')
			.add('Dwarven gloves'),
		packed: Items.getOrThrow('Dwarven armour set')
	},
	{
		unpacked: new Bank().add('Drygore longsword').add('Offhand drygore longsword'),
		packed: Items.getOrThrow('Drygore longsword set')
	},
	{
		unpacked: new Bank().add('Drygore rapier').add('Offhand drygore rapier'),
		packed: Items.getOrThrow('Drygore rapier set')
	},
	{
		unpacked: new Bank().add('Drygore mace').add('Offhand drygore mace'),
		packed: Items.getOrThrow('Drygore mace set')
	},
	{
		unpacked: new Bank()
			.add('Torva full helm')
			.add('Torva platebody')
			.add('Torva platelegs')
			.add('Torva boots')
			.add('Torva gloves'),
		packed: Items.getOrThrow('Torva armour set')
	},
	{
		unpacked: new Bank()
			.add('Pernix cowl')
			.add('Pernix body')
			.add('Pernix chaps')
			.add('Pernix boots')
			.add('Pernix gloves'),
		packed: Items.getOrThrow('Pernix armour set')
	},
	{
		unpacked: new Bank()
			.add('Virtus mask')
			.add('Virtus robe top')
			.add('Virtus robe legs')
			.add('Virtus boots')
			.add('Virtus gloves'),
		packed: Items.getOrThrow('Virtus armour set')
	},
	{
		unpacked: new Bank().add('2nd age mage mask').add('2nd age mage top').add('2nd age mage bottom'),
		packed: Items.getOrThrow('2nd age mage set')
	},
	{
		unpacked: new Bank().add('2nd age range coif').add('2nd age range top').add('2nd age range legs'),
		packed: Items.getOrThrow('2nd age range set')
	},
	{
		unpacked: new Bank()
			.add('Black santa top')
			.add('Black santa legs')
			.add('Black santa gloves')
			.add('Black santa boots'),
		packed: Items.getOrThrow('Black santa set')
	},
	{
		unpacked: new Bank()
			.add('Blacksmith helmet')
			.add('Blacksmith top')
			.add('Blacksmith apron')
			.add('Blacksmith gloves')
			.add('Blacksmith boots'),
		packed: Items.getOrThrow('Blacksmith set')
	},
	{
		unpacked: new Bank()
			.add('Blue disco top')
			.add('Blue disco legs')
			.add('Blue disco gloves')
			.add('Blue disco boots'),
		packed: Items.getOrThrow('Blue disco set')
	},
	{
		unpacked: new Bank()
			.add('Carapace helm')
			.add('Carapace torso')
			.add('Carapace legs')
			.add('Carapace gloves')
			.add('Carapace boots')
			.add('Carapace shield'),
		packed: Items.getOrThrow('Carapace set')
	},
	{
		unpacked: new Bank()
			.add('Celestial helm')
			.add('Celestial platebody')
			.add('Celestial platelegs')
			.add('Celestial gloves')
			.add('Celestial boots')
			.add('Celestial cape'),
		packed: Items.getOrThrow('Celestial set')
	},
	{
		unpacked: new Bank()
			.add('Ceremonial hat')
			.add('Ceremonial top')
			.add('Ceremonial legs')
			.add('Ceremonial boots')
			.add('Ceremonial cape'),
		packed: Items.getOrThrow('Ceremonial set')
	},
	{
		unpacked: new Bank()
			.add('Commander cap')
			.add('Commander top')
			.add('Commander trousers')
			.add('Commander gloves')
			.add('Commander boots'),
		packed: Items.getOrThrow('Commander set')
	},
	{
		unpacked: new Bank()
			.add('Dragonbone full helm')
			.add('Dragonbone platebody')
			.add('Dragonbone platelegs')
			.add('Dragonbone gloves')
			.add('Dragonbone boots'),
		packed: Items.getOrThrow('Dragonbone set')
	},
	{
		unpacked: new Bank()
			.add('Dragonbone mage hat')
			.add('Dragonbone mage top')
			.add('Dragonbone mage bottoms')
			.add('Dragonbone mage gloves')
			.add('Dragonbone mage boots'),
		packed: Items.getOrThrow('Dragonbone mage set')
	},
	{
		unpacked: new Bank().add('Dunce hat').add('Dunce top').add('Dunce legs').add('Dunce gloves').add('Dunce shoes'),
		packed: Items.getOrThrow('Dunce set')
	},
	{
		unpacked: new Bank()
			.add('Easter Bunny hat')
			.add('Easter Bunny top')
			.add('Easter Bunny legs')
			.add('Easter Bunny gloves')
			.add('Easter Bunny boots')
			.add('Easter Bunny tail'),
		packed: Items.getOrThrow('Easter Bunny set')
	},
	{
		unpacked: new Bank()
			.add('Elite black knight helm')
			.add('Elite black knight platebody')
			.add('Elite black knight platelegs')
			.add('Elite black knight sword')
			.add('Elite black knight kiteshield'),
		packed: Items.getOrThrow('Elite black knight set')
	},
	{
		unpacked: new Bank()
			.add('First age tiara')
			.add('First age amulet')
			.add('First age cape')
			.add('First age bracelet')
			.add('First age ring')
			.add('First age robe top')
			.add('First age robe bottom'),
		packed: Items.getOrThrow('First age set')
	},
	{
		unpacked: new Bank().add('Fishing hat').add('Fishing jacket').add('Fishing waders').add('Fishing boots'),
		packed: Items.getOrThrow('Fishing set')
	},
	{
		unpacked: new Bank()
			.add("Fletcher's hat")
			.add("Fletcher's top")
			.add("Fletcher's legs")
			.add("Fletcher's gloves")
			.add("Fletcher's boots"),
		packed: Items.getOrThrow("Fletcher's set")
	},
	{
		unpacked: new Bank()
			.add('Ganodermic visor')
			.add('Ganodermic poncho')
			.add('Ganodermic leggings')
			.add('Ganodermic gloves')
			.add('Ganodermic boots'),
		packed: Items.getOrThrow('Ganodermic set')
	},
	{
		unpacked: new Bank()
			.add('Ghostly jester hat')
			.add('Ghostly jester top')
			.add('Ghostly jester tights')
			.add('Ghostly jester gloves')
			.add('Ghostly jester boots'),
		packed: Items.getOrThrow('Ghostly jester set')
	},
	{
		unpacked: new Bank()
			.add('Ghostly lederhosen hat')
			.add('Ghostly lederhosen top')
			.add('Ghostly lederhosen shorts')
			.add('Ghostly lederhosen gloves')
			.add('Ghostly lederhosen boots'),
		packed: Items.getOrThrow('Ghostly lederhosen set')
	},
	{
		unpacked: new Bank()
			.add('Ghostly ringmaster hat')
			.add('Ghostly ringmaster shirt')
			.add('Ghostly ringmaster pants')
			.add('Ghostly ringmaster gloves')
			.add('Ghostly ringmaster boots'),
		packed: Items.getOrThrow('Ghostly ringmaster set')
	},
	{
		unpacked: new Bank()
			.add('Ghostly zombie mask')
			.add('Ghostly zombie shirt')
			.add('Ghostly zombie trousers')
			.add('Ghostly zombie gloves')
			.add('Ghostly zombie boots'),
		packed: Items.getOrThrow('Ghostly zombie set')
	},
	{
		unpacked: new Bank()
			.add('Gorajan archer helmet')
			.add('Gorajan archer top')
			.add('Gorajan archer legs')
			.add('Gorajan archer gloves')
			.add('Gorajan archer boots'),
		packed: Items.getOrThrow('Gorajan archer set')
	},
	{
		unpacked: new Bank()
			.add('Gorajan occult helmet')
			.add('Gorajan occult top')
			.add('Gorajan occult legs')
			.add('Gorajan occult gloves')
			.add('Gorajan occult boots'),
		packed: Items.getOrThrow('Gorajan occult set')
	},
	{
		unpacked: new Bank()
			.add('Gorajan warrior helmet')
			.add('Gorajan warrior top')
			.add('Gorajan warrior legs')
			.add('Gorajan warrior gloves')
			.add('Gorajan warrior boots'),
		packed: Items.getOrThrow('Gorajan warrior set')
	},
	{
		unpacked: new Bank()
			.add('Green disco top')
			.add('Green disco legs')
			.add('Green disco gloves')
			.add('Green disco boots'),
		packed: Items.getOrThrow('Green disco set')
	},
	{
		unpacked: new Bank()
			.add('Grifolic visor')
			.add('Grifolic poncho')
			.add('Grifolic leggings')
			.add('Grifolic gloves'),
		packed: Items.getOrThrow('Grifolic set')
	},
	{
		unpacked: new Bank()
			.add('Imperial helmet')
			.add('Imperial cuirass')
			.add('Imperial legs')
			.add('Imperial gloves')
			.add('Imperial sabatons'),
		packed: Items.getOrThrow('Imperial set')
	},
	{
		unpacked: new Bank()
			.add("Inventors' helmet")
			.add("Inventors' torso")
			.add("Inventors' legs")
			.add("Inventors' gloves")
			.add("Inventors' boots")
			.add("Inventors' backpack"),
		packed: Items.getOrThrow("Inventors' set")
	},
	{
		unpacked: new Bank()
			.add('Lord marshal cap')
			.add('Lord marshal top')
			.add('Lord marshal trousers')
			.add('Lord marshal gloves')
			.add('Lord marshal boots'),
		packed: Items.getOrThrow('Lord marshal set')
	},
	{
		unpacked: new Bank()
			.add('Lunite helm')
			.add('Lunite chestplate')
			.add('Lunite platelegs')
			.add('Lunite gloves')
			.add('Lunite boots')
			.add('Lunite cape'),
		packed: Items.getOrThrow('Lunite set')
	},
	{
		unpacked: new Bank()
			.add('Maledict hat')
			.add('Maledict top')
			.add('Maledict legs')
			.add('Maledict cape')
			.add('Maledict gloves')
			.add('Maledict boots')
			.add('Maledict amulet')
			.add('Maledict ring'),
		packed: Items.getOrThrow('Maledict set')
	},
	{
		unpacked: new Bank()
			.add('Master farmer hat')
			.add('Master farmer jacket')
			.add('Master farmer pants')
			.add('Master farmer gloves')
			.add('Master farmer boots'),
		packed: Items.getOrThrow('Master farmer set')
	},
	{
		unpacked: new Bank()
			.add('Master runecrafter hat')
			.add('Master runecrafter robe')
			.add('Master runecrafter skirt')
			.add('Master runecrafter boots'),
		packed: Items.getOrThrow('Master runecrafter set')
	},
	{
		unpacked: new Bank().add('Necromancer hood').add('Necromancer robe top').add('Necromancer robe bottom'),
		packed: Items.getOrThrow('Necromancer set')
	},
	{
		unpacked: new Bank()
			.add('Penguin head')
			.add('Penguin torso')
			.add('Penguin legs')
			.add('Penguin gloves')
			.add('Penguin boots'),
		packed: Items.getOrThrow('Penguin set')
	},
	{
		unpacked: new Bank()
			.add('Pink disco top')
			.add('Pink disco legs')
			.add('Pink disco gloves')
			.add('Pink disco boots'),
		packed: Items.getOrThrow('Pink disco set')
	},
	{
		unpacked: new Bank()
			.add("Prifddinian musician's robe top")
			.add("Prifddinian musician's robe bottom")
			.add("Prifddinian musician's gloves")
			.add("Prifddinian musician's boots"),
		packed: Items.getOrThrow("Prifddinian musician's set")
	},
	{
		unpacked: new Bank()
			.add("Queen's guard hat")
			.add("Queen's guard shirt")
			.add("Queen's guard trousers")
			.add("Queen's guard shoes")
			.add("Queen's guard staff"),
		packed: Items.getOrThrow("Queen's guard set")
	},
	{
		unpacked: new Bank()
			.add('Royal dragonhide coif')
			.add('Royal dragonhide body')
			.add('Royal dragonhide chaps')
			.add('Royal dragonhide vambraces')
			.add('Royal dragonhide boots'),
		packed: Items.getOrThrow('Royal dragonhide set')
	},
	{
		unpacked: new Bank()
			.add('Solervus helm')
			.add('Solervus platebody')
			.add('Solervus platelegs')
			.add('Solervus gloves')
			.add('Solervus boots')
			.add('Solervus cape'),
		packed: Items.getOrThrow('Solervus set')
	},
	{
		unpacked: new Bank()
			.add('Solite helm')
			.add('Solite chestplate')
			.add('Solite platelegs')
			.add('Solite gloves')
			.add('Solite boots')
			.add('Solite cape')
			.add('Solite shield')
			.add('Solite blade'),
		packed: Items.getOrThrow('Solite set')
	},
	{
		unpacked: new Bank()
			.add('Spooky graceful hood')
			.add('Spooky graceful top')
			.add('Spooky graceful legs')
			.add('Spooky graceful cape')
			.add('Spooky graceful gloves')
			.add('Spooky graceful boots'),
		packed: Items.getOrThrow('Spooky graceful set')
	},
	{
		unpacked: new Bank()
			.add('Tuxedo jacket')
			.add('Tuxedo trousers')
			.add('Tuxedo gloves')
			.add('Tuxedo shoes')
			.add('Tuxedo cravat'),
		packed: Items.getOrThrow('Tuxedo set')
	},
	{
		unpacked: new Bank()
			.add('Vampyre hunter hat')
			.add('Vampyre hunter top')
			.add('Vampyre hunter legs')
			.add('Vampyre hunter cuffs')
			.add('Vampyre hunter boots'),
		packed: Items.getOrThrow('Vampyre hunter set')
	},
	{
		unpacked: new Bank().add('Witch hat').add('Witch top').add('Witch skirt').add('Witch cloak'),
		packed: Items.getOrThrow('Witch set')
	},
	{
		unpacked: new Bank()
			.add('Santa costume top (male)')
			.add('Santa costume pants')
			.add('Santa costume gloves')
			.add('Santa costume boots'),
		packed: Items.getOrThrow('Santa costume set (male)')
	},
	{
		unpacked: new Bank()
			.add('Santa costume top (female)')
			.add('Santa costume skirt')
			.add('Santa costume gloves')
			.add('Santa costume boots'),
		packed: Items.getOrThrow('Santa costume set (female)')
	}
];
