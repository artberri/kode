"use client";

import { useCallback, useMemo, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/notice";

import { linkQrPayload } from "../../domain/link-qr-payload";
import { defaultDesign, type QrDesign, sameDesign } from "../../domain/qr-design";
import { QrDesigner, type QrAdapterProps } from "./qr-designer";

export interface LinkQrDesignerProps extends QrAdapterProps {
	/** The link's code. */
	readonly code: string;
	/** The link's name, for the preview's accessible name. */
	readonly name: string;
	/** The host of the link's destination, where a scan lands. */
	readonly destinationHost: string;
	/** Whether the code can be downloaded and its design saved: not while the link is blocked. */
	readonly downloadable: boolean;
	/** Where a blocked link's code leads, as people read it. */
	readonly blockedPage: string;
	/** The saved design the tab opens on; the default design while undefined. */
	readonly savedDesign?: QrDesign | undefined;
	/** A design was saved but can't be read: the tab opens on the default one and says so. */
	readonly unreadable?: boolean | undefined;
	/** Saves the design of the link under the code; `status` is `saved` when it was kept. */
	readonly save: (code: string, design: QrDesign) => Promise<{ readonly status: string }>;
}

type SaveOutcome = "saved" | "failed";

/** The design as saved so far, whether a save is running, and how the last one ended. */
function useSavedDesign({
	code,
	initial,
	save,
}: Pick<LinkQrDesignerProps, "code" | "save"> & {
	readonly initial: QrDesign | undefined;
}) {
	const [saved, setSaved] = useState(initial);
	const [pending, setPending] = useState(false);
	const [outcome, setOutcome] = useState<SaveOutcome>();
	const persist = useCallback(
		async (design: QrDesign): Promise<boolean> => {
			const kept = await save(code, design).then(
				({ status }) => status === "saved",
				() => false,
			);
			if (kept) {
				setSaved(design);
			}
			return kept;
		},
		[code, save],
	);
	const saveNow = useCallback(
		async (design: QrDesign): Promise<void> => {
			setPending(true);
			setOutcome(undefined);
			const kept = await persist(design);
			setPending(false);
			setOutcome(kept ? "saved" : "failed");
		},
		[persist],
	);
	const forgetOutcome = useCallback(() => {
		setOutcome(undefined);
	}, []);
	return { saved, pending, outcome, persist, saveNow, forgetOutcome };
}

/** "Gorde diseinua", and what came of the last save, always on the page for screen readers. */
function SaveControl({
	disabled,
	pending,
	outcome,
	onSave,
}: {
	readonly disabled: boolean;
	readonly pending: boolean;
	readonly outcome: SaveOutcome | undefined;
	readonly onSave: () => void;
}) {
	return (
		<div className="flex flex-col gap-space-3">
			<Button
				variant="outline"
				icon="check"
				block
				disabled={disabled}
				pending={pending}
				onClick={onSave}
			>
				{m.dashboard_link_qr_save()}
			</Button>
			{/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> may only hold phrasing content, and Notice is a <p> */}
			<div role="status" className="empty:hidden">
				{outcome === "saved" && (
					<Notice tone="success" live={false}>
						{m.dashboard_link_qr_saved()}
					</Notice>
				)}
				{outcome === "failed" && (
					<Notice tone="error" live={false}>
						{m.dashboard_link_qr_save_failed()}
					</Notice>
				)}
			</div>
		</div>
	);
}

/** The design shown, what is saved, and the save control and download hook that keep them in step. */
function useLinkDesign({
	code,
	savedDesign,
	downloadable,
	save,
}: Pick<LinkQrDesignerProps, "code" | "savedDesign" | "downloadable" | "save">) {
	const [shown, setShown] = useState<QrDesign>(
		() => savedDesign ?? defaultDesign(m.generator_design_frame_text_default()),
	);
	const { saved, pending, outcome, persist, saveNow, forgetOutcome } = useSavedDesign({
		code,
		initial: savedDesign,
		save,
	});
	const changeDesign = useCallback(
		(design: QrDesign) => {
			setShown(design);
			forgetOutcome();
		},
		[forgetOutcome],
	);
	const unchanged = saved !== undefined && sameDesign(shown, saved);
	const beforeDownload = useCallback(
		async (design: QrDesign) =>
			(saved !== undefined && sameDesign(design, saved)) || (await persist(design)),
		[saved, persist],
	);
	const onSave = useCallback(() => {
		void saveNow(shown);
	}, [saveNow, shown]);
	const beside = useMemo(
		() => (
			<SaveControl
				disabled={!downloadable || unchanged}
				pending={pending}
				outcome={outcome}
				onSave={onSave}
			/>
		),
		[downloadable, unchanged, pending, outcome, onSave],
	);
	return { saved, changeDesign, beforeDownload, beside };
}

/**
 * A short link's QR code, designed, saved and downloaded on the link's QR kodea tab: the address
 * it holds, then the generator's designer on the saved design, or the default one. "Gorde
 * diseinua" is on only while the design differs from the saved one, and a download keeps the
 * design it downloads. A blocked link's code can be designed but neither saved nor downloaded.
 */
export function LinkQrDesigner({
	code,
	name,
	destinationHost,
	downloadable,
	blockedPage,
	savedDesign,
	unreadable = false,
	save,
	...adapters
}: LinkQrDesignerProps) {
	const source = useMemo(
		() => ({ type: "payload", payload: linkQrPayload(code), mode: "alphanumeric" }) as const,
		[code],
	);
	const previewLabel = useCallback(() => m.dashboard_link_qr_label({ name }), [name]);
	const { saved, changeDesign, beforeDownload, beside } = useLinkDesign({
		code,
		savedDesign,
		downloadable,
		save,
	});
	return (
		<div className="flex flex-col gap-space-5">
			<p className="m-0 max-w-[70ch] text-body wrap-anywhere text-ink">
				{m.dashboard_link_qr_address({ address: linkQrPayload(code) })}
			</p>
			{!downloadable && (
				<Notice tone="warning">{m.dashboard_link_qr_blocked({ page: blockedPage })}</Notice>
			)}
			{unreadable && saved === undefined && (
				<Notice tone="warning">{m.dashboard_link_qr_unreadable()}</Notice>
			)}
			<QrDesigner
				{...adapters}
				label={m.dashboard_link_qr_label({ name })}
				source={source}
				fileBase={code}
				openingDesign={savedDesign}
				onDesignChange={changeDesign}
				privacy={m.dashboard_link_qr_opens({ host: destinationHost })}
				previewLabel={previewLabel}
				downloadDisabled={!downloadable}
				beforeDownload={downloadable ? beforeDownload : undefined}
				beside={beside}
			/>
		</div>
	);
}
