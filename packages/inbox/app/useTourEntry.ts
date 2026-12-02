/**
 * The first-run screen's entry screen for the tour (Two paths): it shows until the tour was started, finished or left,
 * never in the Inbox for code review only (reviewOnly.ts: Reviews is home), and never once the first-run screen drew
 * without the settings (it gains its quiet "Take the tour" line rather than turning into the entry screen under the
 * person). Nor while config.json `showOnboarding: false` (#4305) keeps first-run prompts closed: the first-run screen
 * opens with that quiet line, as when the tour was left, and nothing is stamped, so setting it back brings the entry.
 *
 * The entry screen loads the tour while it shows, so Start is at once; content that cannot be had takes the entry
 * screen away before anyone presses Start (`onUnavailable`: the first-run screen shows instead).
 */
import { useEffect } from 'react';
import { storage } from '@plannotator/ui/utils/storage';
import type { SettingsModel } from '../api';
import { loadTour } from '../tour/Tour';
import { TOUR_DECIDED_COOKIE } from '../tour/saveTour';

export function useTourEntry({
  firstRun,
  settings,
  drawnBare,
  unavailable,
  onUnavailable,
  reviewOnly,
}: {
  firstRun: boolean;
  settings: Pick<SettingsModel, 'tour' | 'show_prompts'> | null;
  drawnBare: boolean;
  unavailable: boolean;
  onUnavailable: () => void;
  reviewOnly: boolean;
}): boolean {
  const tour = settings?.tour;
  const decided = !!tour && (tour.finished_at !== null || tour.skipped_at !== null || storage.getItem(TOUR_DECIDED_COOKIE) !== null);
  const show = firstRun && !!tour && !decided && !drawnBare && !unavailable && !reviewOnly && settings?.show_prompts?.onboarding !== false;
  useEffect(() => {
    if (!show) return;
    let gone = false;
    void loadTour().then((fixture) => !gone && fixture === null && onUnavailable());
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);
  return show;
}
