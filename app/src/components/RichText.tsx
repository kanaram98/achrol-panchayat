import { Fragment, type ReactNode } from 'react';
import { CircleCheck } from 'lucide-react';

/**
 * Renders notice text safely (no HTML): blank line = new paragraph, "- " = checklist item,
 * **text** = bold. Staff type plain text in the notice form; this keeps formatting simple.
 */
export function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/);
  return (
    <div className="prose-n">
      {blocks.map((block, i) => {
        const lines = block.split('\n').filter((l) => l.trim());
        const items = lines.filter((l) => l.trim().startsWith('- '));
        const plain = lines.filter((l) => !l.trim().startsWith('- '));
        return (
          <Fragment key={i}>
            {plain.length > 0 && <p>{plain.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{bold(l)}</Fragment>)}</p>}
            {items.length > 0 && (
              <ul>{items.map((l, j) => <li key={j}><CircleCheck />{bold(l.trim().slice(2))}</li>)}</ul>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

function bold(line: string): ReactNode[] {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part,
  );
}
