import { useEffect } from 'react';

interface Props {
  name: string;
  choices: { id: string; text: string }[];
  required: number;
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  correctIds?: string[];
  /** listen to number keys 1-5 (PC) */
  keyboard?: boolean;
}

const MARK = ['①', '②', '③', '④', '⑤'];

/** Multiple choice in the DOM (readable, zoomable). Multi-select when required > 1. */
export function Choices({ name, choices, required, selected, onChange, disabled, correctIds, keyboard }: Props) {
  const toggle = (id: string) => {
    if (disabled) return;
    if (required === 1) onChange([id]);
    else onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };
  useEffect(() => {
    if (!keyboard || disabled) return;
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= choices.length) toggle(choices[n - 1]!.id);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });
  return (
    <div className="choices" role={required === 1 ? 'radiogroup' : 'group'} aria-label={name}>
      {choices.map((c, i) => {
        const isSel = selected.includes(c.id);
        const verdict = correctIds ? (correctIds.includes(c.id) ? 'right' : isSel ? 'wrong' : '') : '';
        return (
          <button
            key={c.id}
            type="button"
            role={required === 1 ? 'radio' : 'checkbox'}
            aria-checked={isSel}
            className={`choice${isSel ? ' selected' : ''}${verdict ? ' ' + verdict : ''}`}
            onClick={() => toggle(c.id)}
            disabled={disabled}
          >
            <span className="mark" aria-hidden>
              {MARK[i] ?? i + 1}
            </span>
            <span className="text">{c.text}</span>
            {verdict === 'right' && <span className="verdict">정답</span>}
            {verdict === 'wrong' && <span className="verdict">내 선택</span>}
          </button>
        );
      })}
    </div>
  );
}
