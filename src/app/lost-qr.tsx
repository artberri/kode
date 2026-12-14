// The 404 page's drawing: a QR-like pattern on a butter sticker, tilted, between the two 4s. It is
// a drawing, not a code: no scanner reads it. One string per row, "#" a dark module.
const ROWS = [
	"#######..#......#.#######",
	"#.....#..##.####..#.....#",
	"#.###.#....#.##.#.#.###.#",
	"#.###.#..##.......#.###.#",
	"#.###.#.###.##.#..#.###.#",
	"#.....#..##.##..#.#.....#",
	"#######.#.#.#.#.#.#######",
	"..........#.##..#........",
	"###.###...............###",
	"..##.#............#..##.#",
	"#.#.#.#..##...##...##.###",
	".####....##...##..#.....#",
	"###...#..##...##.....#..#",
	"#...##............###..#.",
	"##....#...........#.#.##.",
	"#.##.#..............#.#..",
	"#...#.#...#####...##..#.#",
	".........#######..###...#",
	"#######.##.....##.#.####.",
	"#.....#.#.......#..#.#.#.",
	"#.###.#...........###.#.#",
	"#.###.#.#####.#####....##",
	"#.###.#...##..#####......",
	"#.....#.#........#.#.....",
	"#######.#.#.#.#..###.####",
] as const;

const MODULE = 6;

/** Every dark module's position, in the drawing's units. */
const MODULES = ROWS.flatMap((row, y) =>
	row.split("").flatMap((cell, x) => (cell === "#" ? [{ x: x * MODULE, y: y * MODULE }] : [])),
);

/** The sad QR sticker of the 404 page; decoration only, the "404" around it names it. */
export function LostQr({ className }: { readonly className?: string }) {
	return (
		<svg viewBox="-20 -20 190 190" aria-hidden="true" className={className}>
			<rect
				x={-20}
				y={-20}
				width={190}
				height={190}
				rx={24}
				className="fill-butter stroke-ink"
				strokeWidth={5}
			/>
			<g className="fill-ink" shapeRendering="crispEdges">
				{MODULES.map(({ x, y }) => (
					<rect
						key={`${String(x)}-${String(y)}`}
						x={x}
						y={y}
						width={MODULE}
						height={MODULE}
					/>
				))}
			</g>
		</svg>
	);
}
