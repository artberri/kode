"use client";

import {
	createContext,
	type MouseEvent,
	type ReactNode,
	useActionState,
	useContext,
	useMemo,
	useState,
} from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import {
	BACK_FIELD,
	type FormAction,
	LINK_CODE_FIELD,
	type StatusChangeAnswer,
} from "../web/link-list-handlers";
import { StatusPill } from "./status-pill";

type PauseAnswer = StatusChangeAnswer<"paused">;
type ResumeAnswer = StatusChangeAnswer<"resumed">;

/** What a link's page shares: one status, its pill, and the switch that changes it. */
interface LinkStatus {
	readonly code: string;
	/** On while the link redirects, or about to: it turns as soon as it is pressed. */
	readonly active: boolean;
	/** Whether the link is blocked: it has no switch, and its pill says so. */
	readonly blocked: boolean;
	readonly pending: boolean;
	readonly action: (form: FormData) => void;
}

const LinkStatusContext = createContext<LinkStatus | undefined>(undefined);

const IDLE = { status: "idle" } as const;

/** The answers seen so far, and the status they leave the link in. */
interface Seen {
	readonly active: boolean;
	readonly paused: PauseAnswer;
	readonly resumed: ResumeAnswer;
	readonly current: boolean;
}

/** The link's status after a new answer, or after the page brought a new one. */
function settle(seen: Seen, next: Omit<Seen, "current">): boolean {
	if (next.active !== seen.active) {
		return next.active;
	}
	if (next.paused !== seen.paused && next.paused.status === "paused") {
		return false;
	}
	if (next.resumed !== seen.resumed && next.resumed.status === "resumed") {
		return true;
	}
	return seen.current;
}

/** An answer that leaves the page (the link is gone, the session ended), or nothing to follow. */
function leaving(answer: PauseAnswer | ResumeAnswer): object {
	return answer.status === "paused" || answer.status === "resumed" ? IDLE : answer;
}

/** What the switch shows: the status it is turning to while it posts, else the settled one. */
function shown(current: boolean, pausing: boolean, resuming: boolean): boolean {
	if (pausing) {
		return false;
	}
	return resuming || current;
}

export interface LinkStatusProviderProps {
	readonly code: string;
	readonly active: boolean;
	/** Whether the link is blocked for its destination; it can't be paused or resumed. */
	readonly blocked?: boolean;
	/** The Server Actions that pause and resume the link. */
	readonly pause: FormAction<PauseAnswer>;
	readonly resume: FormAction<ResumeAnswer>;
	readonly children: ReactNode;
}

/**
 * Holds the status of the link a page shows, for its Aktibo switch and its status pill: pressing
 * the switch turns both at once, before the action answers, and the page stays where it is. A refused change
 * turns them back; a link that is gone, or a session that ended, loads the page the action says.
 */
export function LinkStatusProvider({
	code,
	active,
	blocked = false,
	pause,
	resume,
	children,
}: LinkStatusProviderProps) {
	const [paused, pauseAction, pausing] = useActionState<PauseAnswer, FormData>(pause, IDLE);
	const [resumed, resumeAction, resuming] = useActionState<ResumeAnswer, FormData>(resume, IDLE);
	const [seen, setSeen] = useState<Seen>({ active, paused, resumed, current: active });
	let current = seen.current;
	if (seen.active !== active || seen.paused !== paused || seen.resumed !== resumed) {
		current = settle(seen, { active, paused, resumed });
		setSeen({ active, paused, resumed, current });
	}
	useFullPageRedirect(leaving(paused));
	useFullPageRedirect(leaving(resumed));
	const pending = pausing || resuming;
	const status = useMemo<LinkStatus>(
		() => ({
			code,
			blocked,
			active: shown(current, pausing, resuming),
			pending,
			action: current ? pauseAction : resumeAction,
		}),
		[code, blocked, current, pausing, resuming, pending, pauseAction, resumeAction],
	);
	return <LinkStatusContext value={status}>{children}</LinkStatusContext>;
}

function useLinkStatus(): LinkStatus {
	const status = useContext(LinkStatusContext);
	if (status === undefined) {
		throw new Error("An Aktibo switch needs a LinkStatusProvider around it.");
	}
	return status;
}

/** The link's status as a pill, turning with the switch. */
export function LinkStatusPill() {
	const { active, blocked } = useLinkStatus();
	if (blocked) {
		return <StatusPill status="blocked" />;
	}
	return <StatusPill status={active ? "active" : "paused"} />;
}

/** A press while the last one still posts changes nothing: the switch has already turned. */
function ignore(event: MouseEvent): void {
	event.preventDefault();
}

export interface LinkStatusSwitchProps {
	/** Keeps "Aktibo" for screen readers only, where a row's text already says it. */
	readonly labelHidden?: boolean;
	/** What the switch does, for screen readers: the id of the text that says so. */
	readonly describedBy?: string | undefined;
}

const TRACK =
	"relative h-[30px] w-[52px] flex-none rounded-pill border-firm border-ink bg-surface " +
	"transition-colors duration-[120ms] ease-out motion-reduce:transition-none " +
	"group-aria-checked:bg-mint group-focus-visible:outline-focus group-focus-visible:outline-offset-2 " +
	"group-focus-visible:outline-violet";

const KNOB =
	"absolute top-[3px] left-[3px] size-[19px] rounded-full bg-ink transition-transform " +
	"duration-[120ms] ease-out group-aria-checked:translate-x-[22px] motion-reduce:transition-none";

/**
 * The link's Aktibo switch: on while the link redirects. Pressing it posts at once, pausing or
 * resuming the link. It is a submit button with `role="switch"` rather than a checkbox, so it
 * works without JavaScript too, coming back to the link's page.
 */
export function LinkStatusSwitch({ labelHidden, describedBy }: LinkStatusSwitchProps) {
	const { code, active, pending, action } = useLinkStatus();
	return (
		<form action={action} className="m-0">
			<input type="hidden" name={LINK_CODE_FIELD} value={code} />
			<input type="hidden" name={BACK_FIELD} value="link" />
			<button
				type="submit"
				role="switch"
				aria-checked={active}
				aria-describedby={describedBy}
				aria-busy={pending || undefined}
				onClick={pending ? ignore : undefined}
				className="group inline-flex min-h-11 cursor-pointer items-center gap-space-3 font-bold text-ink focus-visible:outline-none aria-busy:cursor-progress"
			>
				<span aria-hidden="true" className={TRACK}>
					<span className={KNOB} />
				</span>
				<span className={labelHidden === true ? "sr-only" : undefined}>
					{m.dashboard_links_status_active()}
				</span>
			</button>
		</form>
	);
}
