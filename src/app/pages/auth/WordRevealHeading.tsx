import React, { useEffect, useRef, useState } from "react";

interface WordRevealHeadingProps {
  title: string;
}

export const WordRevealHeading: React.FC<WordRevealHeadingProps> = ({ title }) => {
  const words = title.trim().split(/\s+/);

  return (
    <div className="ma-auth-guide-wrap">
      <span className="sr-only" aria-live="polite">
        {title}
      </span>
      <p key={title} className="ma-auth-heading" aria-hidden="true">
        {words.map((word, idx) => (
          <React.Fragment key={`${title}-${idx}`}>
            <span
              className="ma-auth-word"
              style={{
                animationName: "rise-a",
                animationDelay: `${idx * 55}ms`,
              }}
            >
              {word}
            </span>
            {idx < words.length - 1 ? " " : null}
          </React.Fragment>
        ))}
      </p>
    </div>
  );
};

export default WordRevealHeading;
