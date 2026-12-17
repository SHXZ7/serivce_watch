'use client';

import { useId, useState } from 'react';

export default function HelpHint({ text, children, align }) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);

  return (
    <span className="help-hint" data-align={align} data-dismissed={dismissed}
      onPointerLeave={() => setDismissed(false)} onBlur={() => setDismissed(false)}
      onKeyDown={event => {
        if (event.key === 'Escape' && !dismissed) {
          event.stopPropagation();
          setDismissed(true);
        }
      }}>
      {children(id)}
      <span id={id} role="tooltip" className="hint-text">{text}</span>
    </span>
  );
}
