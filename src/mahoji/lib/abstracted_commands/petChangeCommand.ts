import { stringMatches, stringSearch } from '@oldschoolgg/toolkit';
import { Items } from 'oldschooljs';

import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { allPetIDs } from '@/lib/data/CollectionsExport.js';
import { equipPet } from '@/lib/minions/functions/equipPet.js';

export const petBankAutocomplete = cachedAutocomplete({
	async load({ getUser }) {
		const user = await getUser();
		return allPetIDs.filter(id => user.bank.has(id)).map(id => ({ id, name: Items.getOrThrow(id).name }));
	},
	match(candidates, { value }) {
		const query = value?.trim() ?? '';
		return candidates
			.filter(candidate => stringSearch(query, candidate.name))
			.slice(0, 25)
			.map(candidate => ({ name: candidate.name, value: String(candidate.id) }));
	}
});

export async function swapPetCommand(user: MUser, pet: string) {
	if (!allPetIDs.some(id => String(id) === pet || stringMatches(Items.getOrThrow(id).name, pet))) {
		return "That's not a pet.";
	}
	return equipPet(user, pet);
}
