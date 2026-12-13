import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { buttonClass, type ButtonKind, type ButtonSize } from './button-style';

type Look = { kind?: ButtonKind; size?: ButtonSize; block?: boolean; icon?: ReactNode };

/**
 * Button and LinkButton (decision 0072): the only filled, outlined or text buttons. Use Button for an action
 * (save, add, remove) and LinkButton to go somewhere (it renders a link). An icon sits left of the words and is
 * decoration: the label always carries the meaning. Icon-only controls are not buttons here (they need an aria-label
 * and are their own component).
 */
export function Button({ kind, size, block, icon, className = '', children, type = 'button', ...rest }: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={`${buttonClass({ kind, size, block })} ${className}`.trim()} {...rest}>
      {icon && <span aria-hidden="true" className="inline-flex shrink-0">{icon}</span>}
      {children}
    </button>
  );
}

export function LinkButton({ kind, size, block, icon, className = '', children, ...rest }: Look & ComponentProps<typeof Link>) {
  return (
    <Link className={`${buttonClass({ kind, size, block })} ${className}`.trim()} {...rest}>
      {icon && <span aria-hidden="true" className="inline-flex shrink-0">{icon}</span>}
      {children}
    </Link>
  );
}
