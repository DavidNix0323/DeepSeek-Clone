import { useCallback } from 'react';

export const useMessageAnimator = (setAnimatedMessage) => {
  const animateTokens = useCallback((tokens) => {
    tokens.forEach((_, i) => {
      setTimeout(() => {
        const updated = tokens.slice(0, i + 1).join(' ');
        setAnimatedMessage(updated);
      }, i * 100);
    });
  }, [setAnimatedMessage]);

  return { animateTokens };
};
