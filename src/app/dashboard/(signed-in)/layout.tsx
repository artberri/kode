import { signedInSession } from "./session";

// The pages only a signed-in browser sees: any other goes to the sign-in page. It sets no cookie
// (a Server Component can't): reading the session renews it in the store only.

export default async function SignedInLayout({ children }: LayoutProps<"/dashboard">) {
	await signedInSession();
	return <div className="flex min-h-screen flex-col">{children}</div>;
}
