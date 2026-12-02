/**
 * A session's steps as rows (approval "inbox-thread-steps", A1): the shape, the step, and its right side (a done
 * step's time, a note, or "Waiting on you ›"). One text weight, no fills but hover; drawn the same in the foot's
 * popover, the phone's sheet and the Board's opened card. Read only: nothing here changes a step.
 */

import { useState } from 'react';
import type { InboxStepsWire } from '@plannotator/core/inbox-types';
import { Icon } from '../icons';
import { STEP_STATUS_WORDS, presenceClass, stepMeta, stepsAsOf, stepsCount, stepsListLabels, stepsName, stepsPanelLists } from './model';
import { StepGlyph, StepsPie } from './StepsMarks';

export function StepsList({ list, onWaiting, now, id, hidden }: { list: InboxStepsWire; onWaiting?: (() => void) | null; now?: Date; id?: string; hidden?: boolean }) {
  return (
    <ul className="ib-sts" data-steps-list="" id={id} hidden={hidden}>
      {list.steps.map((step, index) => {
        const meta = stepMeta(step, now);
        return (
          <li key={`${index}:${step.step}`} className="ib-st-row" data-step-status={step.status} aria-label={`${step.step}, ${STEP_STATUS_WORDS[step.status]}${step.note && step.status !== 'done' ? `: ${step.note}` : ''}`}>
            <span className="ib-st-gl">
              <StepGlyph status={step.status} />
            </span>
            {/* An agent's words, in whatever script: the browser finds their direction. */}
            <span className="ib-st-t" dir="auto">
              {step.step}
            </span>
            {meta?.kind === 'time' && (
              <span className="ib-st-m ib-st-time" title={meta.title}>
                {meta.text}
              </span>
            )}
            {meta?.kind === 'note' && (
              <span className="ib-st-m" dir="auto" title={meta.text}>
                {meta.text}
              </span>
            )}
            {meta?.kind === 'waiting' &&
              (onWaiting ? (
                <button type="button" className="ib-st-m ib-st-jump" data-steps-waiting="" onClick={onWaiting}>
                  Waiting on you
                  <Icon name="chevR" size={12} />
                </button>
              ) : (
                <span className="ib-st-m ib-st-wait">Waiting on you</span>
              ))}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A list's head: "Checklist ◑ 3/6", "· as of 2:40 PM" once its session ended, and what the caller adds at the right
 * (the Board icon, a phone's close). With more than one session's list, each head names its agent instead.
 */
export function StepsHead({
  list,
  label,
  named = false,
  children,
  now,
  headingId,
  heading = false,
}: {
  list: InboxStepsWire;
  label: string;
  /** The label is an agent's name (more than one list), which can be cut. */
  named?: boolean;
  children?: React.ReactNode;
  now?: Date;
  headingId?: string;
  /** The label is a section heading (the opened card's, beside Threads and Links), not plain words. */
  heading?: boolean;
}) {
  return (
    <div className="ib-st-head" data-steps-head="">
      <StepsHeadWords list={list} label={label} named={named} now={now} headingId={headingId} heading={heading} />
      <span className="ib-st-grow" />
      {children}
    </div>
  );
}

/** A head's words: the label, "◑ 3/6" and "as of 2:40 PM", in a head or in a folded list's button. */
function StepsHeadWords({ list, label, named, now, headingId, heading = false }: { list: InboxStepsWire; label: string; named: boolean; now?: Date; headingId?: string; heading?: boolean }) {
  const { done, total, text } = stepsCount(list);
  const asOf = stepsAsOf(list, now);
  const Label = heading ? 'h3' : 'span';
  return (
    <>
      {/* An agent's name (`named`) can be cut: its title has it whole. "Checklist" never is, so it has none. */}
      <Label className="ib-st-lbl" id={headingId} title={named ? label : undefined} dir="auto">
        {label}
      </Label>
      <span className="ib-st-plan" aria-label={`${done} of ${total} done`}>
        <StepsPie done={done} total={total} size={12} />
        <span className="ib-st-num" aria-hidden="true">
          {text}
        </span>
      </span>
      {asOf && (
        <span className="ib-st-asof" data-steps-as-of="">
          as of {asOf}
        </span>
      )}
    </>
  );
}

/**
 * Every shown list: one head and its rows each, in the server's order; one list reads "Checklist". `fold` (the foot's
 * panel, #4271): the lists of sessions still there first, and an ended session's list beside a live one folded to its
 * head, a button that opens its rows (`stepsPanelLists`). Opening one is this panel's own view: nothing is written.
 */
export function StepsLists({
  lists,
  onWaiting,
  headExtra,
  now,
  heading = false,
  fold = false,
}: {
  lists: readonly InboxStepsWire[];
  /** "Waiting on you ›" for a list, or null where there is nowhere to go. */
  onWaiting?: (list: InboxStepsWire) => (() => void) | null;
  /** What sits at the right of the first head (the Board icon, a phone's close). */
  headExtra?: React.ReactNode;
  now?: Date;
  /** Each head's label is a section heading (the opened card). */
  heading?: boolean;
  /** Fold an ended session's list while another session's is live (the foot's panel). */
  fold?: boolean;
}) {
  // Two sessions of one agent each get a number, so the person can tell the lists apart.
  const labels = stepsListLabels(lists);
  const nameOf = new Map(lists.map((list, index) => [list.id, labels[index]!]));
  const shown = fold ? stepsPanelLists(lists) : lists.map((list) => ({ list, folded: false }));
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpened((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <>
      {shown.map(({ list, folded }, index) => {
        const name = nameOf.get(list.id)!;
        const label = lists.length > 1 ? name : 'Checklist';
        const closed = folded && !opened.has(list.id);
        const rowsId = `ib-st-rows-${list.id}`;
        return (
          <section
            key={list.id}
            className={`ib-st-group ${presenceClass(list.presence)}`}
            data-steps-group={list.agent.session ?? ''}
            data-presence={list.presence}
            data-steps-folded={folded ? (closed ? 'closed' : 'open') : undefined}
            aria-label={stepsName(name, list)}
          >
            {folded ? (
              <button type="button" className="ib-st-head ib-st-fold" aria-expanded={!closed} aria-controls={rowsId} data-steps-fold="" onClick={() => toggle(list.id)}>
                <StepsHeadWords list={list} label={label} named={lists.length > 1} now={now} />
                <span className="ib-st-grow" />
                <Icon name={closed ? 'chevD' : 'chevU'} size={13} />
              </button>
            ) : (
              <StepsHead list={list} label={label} named={lists.length > 1} now={now} heading={heading}>
                {index === 0 ? headExtra : null}
              </StepsHead>
            )}
            <StepsList list={list} onWaiting={onWaiting?.(list) ?? null} now={now} id={folded ? rowsId : undefined} hidden={closed} />
          </section>
        );
      })}
    </>
  );
}
