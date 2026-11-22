import type { ReactNode } from 'react';

/** Decode newline artifacts in display copy without changing ordinary apostrophes. */
export function formatDisplayText(text: string, singleLine = false): string {
  const formatted = text
    .replace(/\\r\\n|\\+[nr]/g, '\n')
    .replace(/(^|\s)['’]n(?=\s|$)/g, '$1');
  return singleLine ? formatted.replace(/[\r\n]+/g, ' ').trim() : formatted;
}

/** Keep elements and non-text children intact; normalize only their text siblings. */
export function formatDisplayChildren(children: ReactNode): ReactNode {
  if (typeof children === 'string') return formatDisplayText(children);
  if (Array.isArray(children)) return children.map(formatDisplayChildren);
  return children;
}
