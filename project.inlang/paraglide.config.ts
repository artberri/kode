import { defineConfig } from "@inlang/paraglide-js";

export default defineConfig({
	outdir: "./src/shared/i18n/paraglide",
	strategy: ["baseLocale"],
	emitTsDeclarations: true,
	emitPrettierIgnore: false,
});
