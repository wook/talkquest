import { Fragment } from 'react';
import { signalSegments, type ConditionLine, type ConditionSegment } from '../../shared/license/signalTone.ts';

/** One signal-state chip: coloured dot + the state's words (colour is never the only cue). */
function SignalChip({ s }: { s: ConditionSegment }) {
  const dot = (
    <span className="sig-dot" aria-hidden="true">
      ●
    </span>
  );
  // SIGNAL_TEXT already carries a ● ("적색 ● (정지)"): colour that one instead of adding a second
  const parts = s.text.split('●');
  return (
    <span className={`sig sig-${s.tone}`} data-tone={s.tone}>
      {parts.length > 1
        ? parts.map((p, i) => (
            <Fragment key={i}>
              {i > 0 && dot}
              {p}
            </Fragment>
          ))
        : (
            <>
              {dot}
              {s.text}
            </>
          )}
    </span>
  );
}

/** Renders a structured condition line; signal parts become coloured chips. */
export function ConditionText({ line }: { line: ConditionLine }) {
  return (
    <>
      {line.map((s, i) => (s.tone ? <SignalChip key={i} s={s} /> : <Fragment key={i}>{s.text}</Fragment>))}
    </>
  );
}

/** Free text with no structure (공식 문항 조건, 해설, 도감): colours 적색/황색/녹색 signal words. */
export function SignalText({ text }: { text: string }) {
  return <ConditionText line={signalSegments(text)} />;
}
