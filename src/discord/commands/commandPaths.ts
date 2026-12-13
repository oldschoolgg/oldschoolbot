export const ADMIN_COMMAND_NAME = 'admin';

type CommandPathType = 'command' | 'group' | 'subcommand' | 'option';
type CommandPathIndex = ReadonlyMap<string, CommandPath>;

interface CommandPath {
	path: string;
	type: CommandPathType;
	children?: CommandPathIndex;
}

const commandsByName = new Map<string, CommandPath>();
export const commandPathIndex: CommandPathIndex = commandsByName;

function indexOptions(parent: CommandPath, options: readonly CommandOption[] = []): CommandPathIndex {
	const children = new Map<string, CommandPath>();
	for (const option of options) {
		const path = `${parent.path}:${option.name}`;
		if (option.type === 'Subcommand' || option.type === 'SubcommandGroup') {
			if (parent.type === 'subcommand') continue;
			const child: CommandPath = { path, type: option.type === 'Subcommand' ? 'subcommand' : 'group' };
			child.children = indexOptions(child, option.options);
			children.set(option.name, child);
		} else if (parent.type !== 'group') {
			children.set(option.name, { path, type: 'option' });
		}
	}
	return children;
}

export function indexCommandPaths(commands: readonly AnyCommand[]): void {
	for (const { name, options } of commands) {
		if (name === ADMIN_COMMAND_NAME) continue;
		const command: CommandPath = { path: name, type: 'command' };
		command.children = indexOptions(command, options);
		commandsByName.set(name, command);
	}
}

export function findCommandPath(index: CommandPathIndex, path: string): CommandPath | undefined {
	let node: CommandPath | undefined;
	let children: CommandPathIndex | undefined = index;
	for (const segment of path.split(':')) {
		node = children?.get(segment);
		if (!node) return undefined;
		children = node.children;
	}
	return node;
}

function* matchingCommandPaths(
	index: CommandPathIndex,
	fragment: string,
	searchDescendants: boolean
): Generator<string> {
	for (const [name, { path, children }] of index) {
		if (name.startsWith(fragment)) {
			yield path;
		} else if (searchDescendants && children) {
			yield* matchingCommandPaths(children, fragment, true);
		}
	}
}

export function autocompleteCommandPaths(
	index: CommandPathIndex,
	value: string,
	disabledPaths: readonly string[],
	action: 'enable' | 'disable'
) {
	const input = value.trim().toLowerCase();
	const separator = input.lastIndexOf(':');
	if (action === 'enable' && separator === -1) {
		return disabledPaths
			.filter(path => path.length <= 100 && path.split(':').some(segment => segment.startsWith(input)))
			.filter(path => findCommandPath(index, path))
			.map(path => ({ name: path, value: path }));
	}

	const children = separator === -1 ? index : findCommandPath(index, input.slice(0, separator))?.children;
	if (!children) return [];

	const fragment = input.slice(separator + 1);
	const choices: { name: string; value: string }[] = [];
	for (const path of matchingCommandPaths(children, fragment, separator === -1)) {
		if (path.length > 100 || disabledPaths.includes(path) !== (action === 'enable')) continue;
		choices.push({ name: path, value: path });
	}
	return choices;
}

export function findDisabledCommandPath(
	node: CommandPath | undefined,
	options: CommandOptions,
	disabledPaths: ReadonlySet<string>
): CommandPath | undefined {
	if (!node) return undefined;
	if (disabledPaths.has(node.path)) return node;
	for (const [name, value] of Object.entries(options)) {
		const child = node.children?.get(name);
		if (!child || value === undefined) continue;
		if (child.type === 'option') {
			if (disabledPaths.has(child.path)) return child;
		} else if (value && typeof value === 'object') {
			const disabled = findDisabledCommandPath(child, value as CommandOptions, disabledPaths);
			if (disabled) return disabled;
		}
	}
	return undefined;
}
