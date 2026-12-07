import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Editor, { generateMetadata as editorMetadata } from "../editorea/page";
import Stats, { generateMetadata as statsMetadata } from "../estatistikak/page";
import Settings, { generateMetadata as settingsMetadata } from "../ezarpenak/page";
import Home, { generateMetadata as homeMetadata } from "../page";

describe.each([
	{ name: "Hasiera", Page: Home, metadata: homeMetadata },
	{ name: "Editorea", Page: Editor, metadata: editorMetadata },
	{ name: "Estatistikak", Page: Stats, metadata: statsMetadata },
	{ name: "Ezarpenak", Page: Settings, metadata: settingsMetadata },
])("the $name section page", ({ name, Page, metadata }) => {
	it("shows only its heading, and links nowhere", () => {
		render(<Page />);
		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(name);
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	it("is titled for its section, and asks not to be indexed", () => {
		expect(metadata().title).toBe(name);
		expect(metadata().robots).toEqual({ index: false });
	});
});
