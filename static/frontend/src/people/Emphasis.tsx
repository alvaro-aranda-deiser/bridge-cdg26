import { Fragment } from 'react';

/** Shows a text where `**double asterisks**` mean bold. Anything else, including a lone `**`, is plain text. */
export function Emphasis({ text }: { text: string }) {
  const parts = text.split('**');
  // An odd number of marks leaves the last piece unclosed: show it as plain text.
  const closed = parts.length % 2 === 1;
  return (
    <>
      {parts.map((part, index) => {
        const bold = index % 2 === 1 && (closed || index < parts.length - 1);
        return bold ? <strong key={index}>{part}</strong> : <Fragment key={index}>{part}</Fragment>;
      })}
    </>
  );
}
