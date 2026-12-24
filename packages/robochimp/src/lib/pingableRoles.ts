export function isPermanentPingableRole(roleId: string, roleName: string, guildId: string): boolean {
	const normalizedName = roleName.trim().toLowerCase();
	return (
		roleId === guildId ||
		roleId === '@everyone' ||
		roleId === '@here' ||
		normalizedName === '@everyone' ||
		normalizedName === '@here'
	);
}
