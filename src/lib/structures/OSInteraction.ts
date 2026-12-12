import { type AnyInteraction, type InputItx, MInteraction } from '@oldschoolgg/discord';
import type { IMember } from '@oldschoolgg/schemas';
import { MathRNG } from 'node-rng';

type OSInputItx<T extends AnyInteraction> = InputItx<T> & { user: MUser };

export class OSInteraction<T extends AnyInteraction = AnyInteraction> extends MInteraction<T> {
	public user: MUser;
	public shadowMember: IMember | null | undefined;

	constructor({ user, ...rest }: OSInputItx<T>) {
		super(rest);
		this.user = user;
	}

	override get member(): IMember | null {
		return this.shadowMember === undefined ? super.member : this.shadowMember;
	}

	get rng(): RNGProvider {
		return MathRNG;
	}
}
