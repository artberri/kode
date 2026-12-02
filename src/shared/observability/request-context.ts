import { AsyncLocalStorage } from "node:async_hooks";

/**
 * What every log line written while one request runs shares: the signed-in account's id, once a
 * use case knows it. It lives on `AsyncLocalStorage`, so it follows the request across `await`s
 * (Node, and `workerd` through `nodejs_compat`) and never mixes two requests that run at once
 * (docs/decisions/0017-logging.md).
 */
interface RequestContext {
	accountId?: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** Runs `fn` in a fresh context, with no account: one per request or job. */
export function runWithContext<T>(fn: () => T): T {
	return storage.run({}, fn);
}

/** Runs `fn` in the current context, or in a fresh one when there is none. */
export function runInSomeContext<T>(fn: () => T): T {
	return storage.getStore() === undefined ? storage.run({}, fn) : fn();
}

/**
 * Marks the current request as signed in to this account, so every later line carries its id.
 * Throws outside a context, where the id would otherwise be dropped without a word.
 */
export function setContextAccountId(accountId: string): void {
	const context = storage.getStore();
	if (context === undefined) {
		throw new Error("setContextAccountId was called outside a request context");
	}
	context.accountId = accountId;
}

/** The signed-in account's id in the current context, if any. */
export function contextAccountId(): string | undefined {
	return storage.getStore()?.accountId;
}
