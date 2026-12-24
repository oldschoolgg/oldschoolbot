import deepMerge from 'deepmerge';

import type { Item } from '@/meta/item.js';
import { Collection } from '@/structures/Collection.js';
import { DUPLICATE_ITEM_LABELS } from '@/structures/duplicateItemLabels.js';

export interface ItemCollection {
	[index: string]: Omit<Item, 'id'>;
}

// const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const key = (x: SortableItem): string =>
	Array.isArray(x) ? (x.length ? key(x[0]!) : '') : typeof x === 'string' ? x : x.name;

export const USELESS_ITEMS: number[] = [
	0, 89, 617, 8890, 6964, 2513, 19_492, 11_071, 11_068, 21_284, 24_735, 21_913, 4703, 4561, 2425, 4692, 3741,

	// Quest blood vial
	22_405,

	// Pharaoh's sceptres
	9045, 9046, 9047, 9048, 9049, 9050, 9051, 13_074, 13_075, 13_076, 13_077, 13_078, 16_176, 21_445, 21_446, 26_948,
	26_950, 26_945,

	// Removed items
	10_639, 10_641, 10_644, 10_646, 10_647, 10_648, 10_649, 10_651, 10_652, 10_654, 10_657, 10_658, 10_659, 10_661,
	27_794, 27_795, 27_796, 27_797, 27_798, 27_799, 27_800, 27_801, 30_320,

	// Clue scrolls - Duplicate or individual step clues that don't match filter
	3550, 3577, 2793, 12_113, 10_184, 12_027,

	// SOTE Quest Clues
	23_814, 23_815, 23_816, 23_817,

	// Coal bags
	12019, 25627, 24480,

	// Gem bags
	12020, 25628, 24481,

	// Agility
	// 11793, 31134, 31135,6521,	6517,

	// PoH
	12726,

	// Clan Wars cape
	12659, 12660, 12661, 12662, 12663, 12664, 12665, 12666, 12667, 12668, 12669, 12670, 12671, 12672, 12673, 12674,
	12675, 12676, 12677, 12678, 12679, 12680, 12681, 12682, 12683, 12684, 12685, 12686, 12687, 12688, 12689, 12690,
	21396, 21397, 21398, 21399, 21400, 21401, 21402, 21403, 21404, 21405, 21406, 21407, 21408, 21409, 21410, 21411,
	21412, 21413, 21414, 21415, 21416, 21417, 21418, 21419, 21420, 21421, 21422, 21423, 21424, 21425, 21426, 21427,

	// Misc
	12862, 20782, 25246, 26761, 31174, 31216, 31214, 31212, 31211, 31328, 31329, 31172
];

type ResolvableItem = number | string;
export type ArrayItemsResolvable = (ResolvableItem | ResolvableItem[])[];
export type ArrayItemsResolved = (number | number[])[];
export type ArrayItemsResolvedNames = (string | string[])[];
export type SortableItem = string | { name: string } | SortableItem[];

function cleanString(str: string): string {
	return str.replace(/’/g, "'").replace(/\s/g, '').toUpperCase();
}

type ItemResolvable = number | string;

export class ItemsSingleton extends Collection<number, Item> {
	itemNameMap: Map<string, number> = new Map();

	constructor(items: ItemCollection) {
		super();

		// Many item IDs share a name with the "real" item (e.g. LMS variants like
		// Super energy(4) [20548] vs the regular Super energy(4) [3016]). These
		// duplicates don't work as ingredients etc., so label them by what they
		// are (LMS, Deadman, Locked, Emir's Arena, ...) to tell them apart in
		// banks/autocomplete, falling back to "(Duplicate)" when the source
		// isn't known. The canonical item for a name is the one with the most
		// real item data (tradeable/equipable/cost/...), not just the lowest
		// ID: e.g. Snow imp costume head [21841] is a bare placeholder entry
		// with no sprite, while [21847] is the real equipable piece, so 21847
		// stays plain and 21841 gets the label. Ties keep the first ID,
		// matching existing name resolution.
		const canonicalScore = (item: Omit<Item, 'id'>): number =>
			(item.tradeable_on_ge ? 8 : 0) +
			(item.tradeable ? 4 : 0) +
			(item.equipable ? 4 : 0) +
			(item.price ? 2 : 0) +
			(item.cost ? 1 : 0) +
			(item.noteable ? 1 : 0);
		const canonicalIDByName = new Map<string, number>();
		const canonicalScoreByName = new Map<string, number>();
		for (const [id, item] of Object.entries(items)) {
			const numID = Number.parseInt(id);
			if (USELESS_ITEMS.includes(numID)) continue;

			const cleanName = cleanString(item.name);
			const score = canonicalScore(item);
			if (
				!canonicalIDByName.has(cleanName) ||
				(score >= 4 && score > (canonicalScoreByName.get(cleanName) ?? -1))
			) {
				canonicalIDByName.set(cleanName, numID);
				canonicalScoreByName.set(cleanName, score);
			}
		}

		for (const [id, item] of Object.entries(items)) {
			const numID = Number.parseInt(id);

			if (USELESS_ITEMS.includes(numID)) continue;

			const cleanName = cleanString(item.name);
			const isCanonical = canonicalIDByName.get(cleanName) === numID;
			const name = isCanonical ? item.name : `${item.name} (${DUPLICATE_ITEM_LABELS[numID] ?? 'Duplicate'})`;
			this.set(numID, { id: Number(id), ...item, name });

			if (isCanonical) {
				this.itemNameMap.set(cleanName, numID);
			}
			// Also allow resolving the labelled name, e.g. "Super energy(4) (LMS)".
			const cleanLabelledName = cleanString(name);
			if (!this.itemNameMap.has(cleanLabelledName)) {
				this.itemNameMap.set(cleanLabelledName, numID);
			}
		}
	}
	public getById(id: number): Item | undefined {
		return super.get(id);
	}

	modifyItem(itemName: ItemResolvable, data: Partial<Item>): void {
		if (data.id) throw new Error('Cannot change item ID');
		const id = this.resolveID(itemName)!;
		const item = this.get(id);
		if (!id || !item) throw new Error(`Item ${itemName} does not exist`);
		this.set(item.id, deepMerge(item, data));
	}

	public resolveID(input: ItemResolvable): number | undefined {
		if (typeof input === 'number') {
			return input;
		}

		if (typeof input === 'string') {
			return this.itemNameMap.get(cleanString(input));
		}

		return undefined;
	}

	public itemNameFromId(itemID: number): string | undefined {
		return super.get(itemID)?.name;
	}

	getId(_itemResolvable: ItemResolvable): number {
		const id = this.resolveID(_itemResolvable);
		if (typeof id === 'undefined') throw new Error(`Items.getId: No item found for ${_itemResolvable}`);
		return id;
	}

	public getItem(itemName: string | number | undefined): Item | null {
		if (!itemName) return null;
		let identifier: string | number | undefined = '';
		if (typeof itemName === 'number') {
			identifier = itemName;
		} else {
			const parsed = Number(itemName);
			identifier = Number.isNaN(parsed) ? itemName : parsed;
		}

		const id = this.resolveID(identifier);
		if (typeof id === 'undefined') return null;
		return this.get(id) ?? null;
	}

	public getOrThrow(itemName: string | number | undefined): Item {
		const item = this.getItem(itemName);
		if (!item) throw new Error(`Item ${itemName} not found.`);
		return item;
	}

	public resolveItems(_itemArray: string | number | (string | number)[]): number[] {
		const itemArray = Array.isArray(_itemArray) ? _itemArray : [_itemArray];
		const newArray: number[] = [];

		for (const item of itemArray) {
			if (typeof item === 'number') {
				newArray.push(item);
			} else {
				const osItem = this.getItem(item);
				if (!osItem) {
					throw new Error(`Items.resolveItems: No item found for: ${item}.`);
				}
				newArray.push(osItem.id);
			}
		}

		return newArray;
	}

	public resolveFullItems(_itemArray: string | number | (string | number)[]): Item[] {
		return this.resolveItems(_itemArray).map(id => this.getOrThrow(id));
	}

	public deepResolveItems(itemArray: ArrayItemsResolvable): ArrayItemsResolved {
		const newArray: ArrayItemsResolved = [];

		for (const item of itemArray) {
			if (Array.isArray(item)) {
				const test = this.resolveItems(item);
				newArray.push(test);
			} else {
				const osItem = this.getOrThrow(item);
				newArray.push(osItem.id);
			}
		}

		return newArray;
	}

	public deepResolveNames(
		itemArray: ArrayItemsResolvable,
		options?: { sort?: 'alphabetical'; removeDuplicates?: boolean }
	): ArrayItemsResolvedNames {
		let newArray: ArrayItemsResolvedNames = [];

		const sortFn = options?.sort === 'alphabetical' ? (a: string, b: string) => a.localeCompare(b) : () => 0;

		for (const item of itemArray) {
			if (Array.isArray(item)) {
				let subArr = item.map(i => this.getOrThrow(i).name).sort(sortFn);
				if (options?.removeDuplicates) subArr = [...new Set(subArr)];
				newArray.push(subArr);
			} else {
				const osItem = this.getOrThrow(item);
				newArray.push(osItem.name);
			}
		}
		if (!options?.removeDuplicates) newArray = [...new Set(newArray)];

		return newArray.sort((a, b) => sortFn(typeof a === 'string' ? a : a[0], typeof b === 'string' ? b : b[0]));
	}
}
