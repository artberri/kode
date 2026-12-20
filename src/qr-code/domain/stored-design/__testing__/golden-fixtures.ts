import v1 from "./v1.json";

/**
 * Every stored version of a design, kept for good: each must upgrade to a valid current design.
 * Add the next version's fixture here when the stored shape changes; never edit or remove one.
 */
export const GOLDEN_FIXTURES: readonly { readonly version: number; readonly data: unknown }[] = [
	{ version: 1, data: v1 },
];
