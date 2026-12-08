// The app host's pages the sign-in flow moves between (docs/URLS.md): paths on app.kode.eus.

export const SIGN_UP_PAGE = "/sortu-kontua";
export const SIGN_IN_PAGE = "/hasi-saioa";
export const CODE_PAGE = "/hasi-saioa/kodea";
export const DASHBOARD_PAGE = "/";
export const SETTINGS_PAGE = "/ezarpenak";
/** Typing the re-authentication code, before a sensitive action. */
export const REAUTHENTICATION_PAGE = "/ezarpenak/kodea";
export const EMAIL_CHANGE_PAGE = "/ezarpenak/helbidea";
/** Typing the account's address to confirm deleting it. */
export const DELETE_ACCOUNT_PAGE = "/ezarpenak/ezabatu";
/** Typing the code sent to the new address. */
export const EMAIL_CHANGE_CODE_PAGE = "/ezarpenak/helbidea/kodea";
/** The settings page once the address changed, which says so. */
export const EMAIL_CHANGED_PAGE = "/ezarpenak?helbidea=aldatuta";
/** Signing out: a POST only, from the sign-out form. */
export const SIGN_OUT_PATH = "/amaitu-saioa";
