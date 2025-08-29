import { useEffect, useState } from "react";

export function useTypingAnimation(message, delay = 100) {
  const [content, setContent] = useState("");

  useEffect(() => {
    let i = 0;
    const interval = setInterval(() => {
      setContent(message.slice(0, i + 1));
      i++;
      if (i >= message.length) clearInterval(interval);
    }, delay);

    return () => clearInterval(interval);
  }, [message, delay]);

  return content;
}
