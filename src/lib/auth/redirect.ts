/** True when the text contains an ASCII control character, which has no place in a path. */
function hasControlCharacter(value: string): boolean {
	return [...value].some((character) => {
		const code = character.charCodeAt(0);
		return code < 0x20 || code === 0x7f;
	});
}

/**
 * Returns `value` when it is a path inside this application, and `fallback` otherwise.
 * Anything that could leave the site (absolute URLs, protocol-relative `//host`, and
 * backslash tricks) is rejected, so a redirect parameter cannot send users elsewhere.
 */
export function safeNextPath(value: string | null | undefined, fallback: string): string {
	if (value === null || value === undefined) return fallback;
	if (!value.startsWith('/')) return fallback;
	if (value.startsWith('//') || value.includes('\\')) return fallback;
	if (hasControlCharacter(value)) return fallback;
	return value;
}
