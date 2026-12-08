import { fileURLToPath } from "node:url";

import mdx from "@mdx-js/rollup";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { defineConfig } from "vitest/config";

export default defineConfig({
	// The MDX documents compile as next.config.ts compiles them, with the components it maps.
	plugins: [
		{
			enforce: "pre",
			...mdx({
				remarkPlugins: [remarkGfm],
				rehypePlugins: [rehypeSlug],
				// An absolute path: the tsconfig aliases don't reach imports MDX generates.
				providerImportSource: fileURLToPath(
					new URL("src/mdx-components.tsx", import.meta.url),
				),
			}),
		},
	],
	resolve: {
		tsconfigPaths: true,
	},
	test: {
		projects: [
			{
				extends: true,
				test: {
					name: "node",
					include: [
						"src/**/*.test.ts",
						".claude/hooks/*.test.ts",
						"scripts/**/*.test.ts",
						"workers/**/*.test.ts",
					],
					environment: "node",
				},
			},
			{
				extends: true,
				test: {
					name: "dom",
					include: ["src/**/*.test.tsx"],
					environment: "happy-dom",
					setupFiles: ["./vitest.setup.dom.ts"],
				},
			},
		],
	},
});
