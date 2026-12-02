/**
 * config.json's prompt switches (#4305) as a review window reads them: `showOnboarding` and `showPromotions` in the
 * server's `serverConfig` (packages/shared/config.ts `getServerConfig`, both runtimes), which carries a key only when
 * it is false. Anything else, an older server, or no server at all (a share link) keeps every prompt as it was.
 *
 *  - `onboarding`: the first-run prompts stay closed (plan review's permission-mode chooser and plan look chooser).
 *  - `promotions`: the feature announcements, the launch dialog and the star ask stay closed (the one-time terminal
 *    tools, Inbox, Ask this session and agent tool dialogs).
 *
 * A prompt kept closed this way is not marked seen: turning the switch back on shows it as before. Neither switch
 * closes a notice about a change made to the person's own setup (the "moved to Clean" notice) or a failed update.
 */
export interface PromptOptOuts {
  readonly onboarding: boolean;
  readonly promotions: boolean;
}

export const NO_PROMPT_OPT_OUTS: PromptOptOuts = { onboarding: false, promotions: false };

export function parsePromptOptOuts(serverConfig: unknown): PromptOptOuts {
  if (!serverConfig || typeof serverConfig !== 'object') return NO_PROMPT_OPT_OUTS;
  const config = serverConfig as { showOnboarding?: unknown; showPromotions?: unknown };
  const onboarding = config.showOnboarding === false;
  const promotions = config.showPromotions === false;
  return onboarding || promotions ? { onboarding, promotions } : NO_PROMPT_OPT_OUTS;
}
