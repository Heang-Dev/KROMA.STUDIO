import app from "./app";
import editor from "./editor";
import look from "./look";
import messages from "./messages";
import pages from "./pages";
import recap from "./recap";
import shared from "./shared";
import timeline from "./timeline";
import voicefit from "./voicefit";

// The Khmer interface: one file per part of the app (so they can be written side by side), merged here. Texts used in
// several parts are decided once in ./shared, which wins.
export const km: Record<string, string> = { ...app, ...editor, ...pages, ...messages, ...look, ...recap, ...voicefit, ...timeline, ...shared };

/** The area files, for the test that they never disagree (outside ./shared). */
export const kmAreas: Record<string, Record<string, string>> = { app, editor, pages, messages, look, recap, voicefit, timeline };
export const kmShared = shared;
