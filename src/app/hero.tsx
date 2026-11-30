import { designQrCode } from "@/qr-code/application/design-qr-code";
import { defaultDesign } from "@/qr-code/domain/qr-design";
import { QrcodeGeneratorEncoder } from "@/qr-code/infrastructure/qrcode-generator-encoder";
import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { QrSticker } from "@/shared/ui/qr-sticker";
import { Stamp } from "@/shared/ui/stamp";
import { Tag } from "@/shared/ui/tag";

import { COLUMN } from "./column";

const SAMPLE_LINK = "https://kode.eus/";

/** The hero's sample code, drawn once at build time: the sticker is its frame. */
const sample = designQrCode(
	{
		content: { type: "link", link: SAMPLE_LINK },
		// No frame, so no frame text: the sample is drawn when the module loads, before any message.
		design: { ...defaultDesign(""), frame: "none" },
	},
	{ encoder: new QrcodeGeneratorEncoder() },
);
const SAMPLE_SRC = `data:image/svg+xml,${encodeURIComponent(sample.status === "ready" ? sample.svg : "")}`;

/** The home page's opening: the headline, the lead, the call to action and a sample code. */
export function Hero() {
	return (
		<section
			className={`${COLUMN} flex flex-wrap items-center gap-space-9 pt-[40px] pb-[56px]`}
		>
			<div className="flex min-w-0 flex-[999_1_520px] flex-col gap-space-6">
				<Tag className="self-start">{m.home_hero_tag()}</Tag>
				<h1 className="m-0 font-display text-[length:clamp(40px,5.6vw,var(--text-display-xl))] leading-(--text-display-xl--line-height) font-extrabold tracking-(--text-display-xl--letter-spacing)">
					{m.home_hero_title_line_1()}
					<br />
					{m.home_hero_title_line_2()}
					<br />
					<span className="text-violet underline decoration-wave decoration-wavy decoration-[5px] underline-offset-[12px]">
						{m.home_hero_title_line_3()}
					</span>
				</h1>
				<p className="m-0 max-w-[540px] text-lead text-ink-muted">{m.home_hero_lead()}</p>
				<div className="flex flex-wrap items-center gap-[18px]">
					<Button href="#sortzailea" size="lg">
						{m.home_hero_start()}
					</Button>
					<span className="font-display text-caption tracking-[0.06em]">
						PNG · SVG · WEBP
					</span>
				</div>
			</div>
			<div className="flex min-w-0 flex-[1_1_340px] justify-center pt-[64px] pb-space-6">
				<div className="relative w-[300px] max-w-full">
					<QrSticker label={m.home_hero_sample_label()} tilt>
						{/* oxlint-disable-next-line nextjs/no-img-element -- an inline SVG data URI: there is nothing for next/image to optimise */}
						<img
							src={SAMPLE_SRC}
							alt={m.home_hero_sample_alt({ link: SAMPLE_LINK })}
							className="block h-auto w-full"
						/>
					</QrSticker>
					{/* On the sticker's corner, clear of the finder pattern, so the sample still scans. */}
					<div className="absolute -top-[52px] -left-[24px]">
						<Stamp>{m.home_hero_stamp()}</Stamp>
					</div>
				</div>
			</div>
		</section>
	);
}
