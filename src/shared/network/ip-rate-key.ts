// The key the per-IP limits count a request under, which every slice with a limited form shares.

const UNKNOWN_IP = "unknown";
const IPV6_GROUP = /^[\da-f]{1,4}$/u;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/u;

/**
 * What the per-IP limits count a request under: an IPv4 address on its own, an IPv6 address by its
 * /64 prefix, which one connection usually owns whole, and every request with no known IP together.
 * Anything that isn't an IPv6 address is counted as it came.
 */
export function ipRateKey(ip?: string): string {
	if (ip === undefined || ip === "") {
		return UNKNOWN_IP;
	}
	if (!ip.includes(":")) {
		return ip;
	}
	const groups = ipv6Groups(ip.toLowerCase().split("%")[0] ?? "");
	if (groups === undefined) {
		return ip;
	}
	if (groups.mappedIpv4 !== undefined) {
		return groups.mappedIpv4;
	}
	return `${groups.prefix.join(":")}::/64`;
}

/** The first four groups of an IPv6 address, without leading zeros, or the IPv4 address it maps. */
function ipv6Groups(
	address: string,
): { readonly prefix: readonly string[]; readonly mappedIpv4?: string } | undefined {
	const halves = address.split("::");
	if (halves.length > 2) {
		return undefined;
	}
	const [head = "", tail] = halves;
	const left = head === "" ? [] : head.split(":");
	const right = tail === undefined || tail === "" ? [] : tail.split(":");
	const last = (tail === undefined ? left : right).at(-1);
	const mappedIpv4 = last !== undefined && IPV4.test(last) ? last : undefined;
	if (mappedIpv4 !== undefined) {
		(tail === undefined ? left : right).pop();
	}
	const width = mappedIpv4 === undefined ? 8 : 6;
	const missing = width - left.length - right.length;
	if (tail === undefined ? missing !== 0 : missing < 1) {
		return undefined;
	}
	const groups = [
		...left,
		...Array.from({ length: tail === undefined ? 0 : missing }, () => "0"),
		...right,
	];
	if (!groups.every((group) => IPV6_GROUP.test(group))) {
		return undefined;
	}
	const numbers = groups.map((group) => Number.parseInt(group, 16));
	if (mappedIpv4 !== undefined) {
		const mapped = numbers.slice(0, 5).every((n) => n === 0) && numbers[5] === 0xffff;
		return mapped ? { prefix: [], mappedIpv4 } : { prefix: hexGroups(numbers.slice(0, 4)) };
	}
	return { prefix: hexGroups(numbers.slice(0, 4)) };
}

function hexGroups(numbers: readonly number[]): string[] {
	return numbers.map((n) => n.toString(16));
}
