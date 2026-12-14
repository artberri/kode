import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FormAction, StatusChangeAnswer } from "../../web/link-list-handlers";
import { LinkStatusPill, LinkStatusProvider, LinkStatusSwitch } from "../link-status-switch";

type PauseAnswer = StatusChangeAnswer<"paused">;
type ResumeAnswer = StatusChangeAnswer<"resumed">;

const BACK_HERE = "/laburdurak/abc234";
const IDLE = { status: "idle" } as const;

/** Answers each held action at the end of its test: React waits for every pending action at once. */
const unanswered: (() => void)[] = [];

/** An action whose answer the test gives when it chooses. */
function heldAction<Answer>(idle: Answer) {
	let answer: ((value: Answer) => void) | undefined;
	const action = vi.fn<FormAction<Answer>>(
		() =>
			new Promise<Answer>((resolve) => {
				answer = resolve;
				unanswered.push(() => {
					resolve(idle);
				});
			}),
	);
	return {
		action,
		answer: async (value: Answer) => {
			answer?.(value);
			await act(async () => {
				await Promise.resolve();
			});
		},
	};
}

/** Where a full page load would go, in a test that stays on its page. */
function stay(_url: string | URL): void {
	// The page stays where it is.
}

/** A link's page, as far as its status goes: the toggle's pill and the Egoera card's switch. */
function setup(active: boolean, pause: FormAction<PauseAnswer>, resume: FormAction<ResumeAnswer>) {
	render(
		<LinkStatusProvider code="abc234" active={active} pause={pause} resume={resume}>
			<header>
				<LinkStatusPill />
			</header>
			<LinkStatusSwitch />
		</LinkStatusProvider>,
	);
	return {
		status: screen.getByRole("banner"),
		toggle: screen.getByRole("switch", { name: "Aktibo" }),
	};
}

const NEVER_RESUME = vi.fn<FormAction<ResumeAnswer>>();

afterEach(() => {
	for (const answer of unanswered.splice(0)) {
		answer();
	}
	vi.restoreAllMocks();
});

describe("LinkStatusSwitch and LinkStatusPill", () => {
	it("turns off, and the pill says Etenda, as soon as it is pressed, before the action answers", async () => {
		const pause = heldAction<PauseAnswer>(IDLE);
		const { status, toggle } = setup(true, pause.action, NEVER_RESUME);

		await userEvent.setup().click(toggle);

		expect(toggle).not.toBeChecked();
		expect(status).toHaveTextContent("Etenda");
		expect(toggle).toHaveAttribute("aria-busy", "true");
		expect(pause.action.mock.calls[0]?.[1].get("code")).toBe("abc234");
		expect(pause.action.mock.calls[0]?.[1].get("back")).toBe("link");
	});

	it("stays off, on this page, once the link is paused, and resumes on the next press", async () => {
		const assign = vi.spyOn(window.location, "assign").mockImplementation(stay);
		const pause = heldAction<PauseAnswer>(IDLE);
		const resume = heldAction<ResumeAnswer>(IDLE);
		const { toggle } = setup(true, pause.action, resume.action);
		const user = userEvent.setup();

		await user.click(toggle);
		await pause.answer({ status: "paused", redirectTo: BACK_HERE });
		await waitFor(() => {
			expect(toggle).not.toHaveAttribute("aria-busy");
		});
		expect(toggle).not.toBeChecked();
		expect(assign).not.toHaveBeenCalled();

		await user.click(toggle);
		expect(toggle).toBeChecked();
		expect(resume.action).toHaveBeenCalledOnce();
	});

	it("turns back on when the change is refused", async () => {
		const pause = heldAction<PauseAnswer>(IDLE);
		const { toggle } = setup(true, pause.action, NEVER_RESUME);

		await userEvent.setup().click(toggle);
		await pause.answer({ status: "refused" });

		await waitFor(() => {
			expect(toggle).toBeChecked();
		});
	});

	it("loads the page the action says when the link is gone", async () => {
		const assign = vi.spyOn(window.location, "assign").mockImplementation(stay);
		const pause = heldAction<PauseAnswer>(IDLE);
		const { toggle } = setup(true, pause.action, NEVER_RESUME);

		await userEvent.setup().click(toggle);
		await pause.answer({ status: "not-found", redirectTo: "/laburdurak" });

		await waitFor(() => {
			expect(assign).toHaveBeenCalledWith("/laburdurak");
		});
	});

	it("ignores a second press while the first still posts", async () => {
		const pause = heldAction<PauseAnswer>(IDLE);
		const { toggle } = setup(true, pause.action, NEVER_RESUME);
		const user = userEvent.setup();

		await user.click(toggle);
		await user.click(toggle);

		expect(pause.action).toHaveBeenCalledOnce();
		expect(NEVER_RESUME).not.toHaveBeenCalled();
	});
});
