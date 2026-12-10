import { describe, expect, it } from "vitest";

import { ipRateKey } from "../ip-rate-key";

describe("ipRateKey", () => {
	it("counts an IPv4 address on its own", () => {
		expect(ipRateKey("203.0.113.7")).toBe("203.0.113.7");
	});

	it.each([
		["2001:db8:1:2::1", "2001:db8:1:2::/64"],
		["2001:0db8:0001:0002:ffff:ffff:ffff:ffff", "2001:db8:1:2::/64"],
		["2001:DB8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
		["2001:db8::1", "2001:db8:0:0::/64"],
		["::1", "0:0:0:0::/64"],
		["fe80::1%eth0", "fe80:0:0:0::/64"],
	])("counts the IPv6 address %s by its /64 prefix, %s", (ip, key) => {
		expect(ipRateKey(ip)).toBe(key);
	});

	it("counts an IPv4 address mapped into IPv6 as the IPv4 address", () => {
		expect(ipRateKey("::ffff:203.0.113.7")).toBe("203.0.113.7");
	});

	it("counts every request whose IP is unknown together", () => {
		expect(ipRateKey()).toBe("unknown");
		expect(ipRateKey("")).toBe("unknown");
	});

	it.each(["2001:db8:::1", "2001:db8::1::2", "2001:db8:1:2:3:4:5:6:7", "2001:db8:zz::1"])(
		"counts %s, which is no IPv6 address, as it came",
		(ip) => {
			expect(ipRateKey(ip)).toBe(ip);
		},
	);
});
