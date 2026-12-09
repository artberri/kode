const QUOTES = new Set(["'", '"', "`"]);

/**
 * Splits a SQL file into its statements, without their semicolons or comments. D1's `exec()` takes
 * each line as a statement, so a migration with a multi-line `create table` can't go through it
 * whole (docs/FOOTGUNS.md); its statements go through `batch()` instead. Semicolons and dashes in a
 * quoted string or name stay where they are.
 */
export function splitStatements(sql: string): string[] {
	const statements: string[] = [];
	let current = "";
	let index = 0;
	while (index < sql.length) {
		const char = sql.charAt(index);
		const next = sql.charAt(index + 1);
		if (QUOTES.has(char)) {
			// A doubled quote inside the string closes it and opens it again, which keeps it whole.
			const end = sql.indexOf(char, index + 1);
			const stop = end === -1 ? sql.length : end + 1;
			current += sql.slice(index, stop);
			index = stop;
		} else if (char === "-" && next === "-") {
			const end = sql.indexOf("\n", index);
			index = end === -1 ? sql.length : end;
		} else if (char === "/" && next === "*") {
			const end = sql.indexOf("*/", index + 2);
			current += " ";
			index = end === -1 ? sql.length : end + 2;
		} else if (char === ";") {
			statements.push(current);
			current = "";
			index += 1;
		} else {
			current += char;
			index += 1;
		}
	}
	statements.push(current);
	return statements.map((statement) => statement.trim()).filter((statement) => statement !== "");
}
