import { useEffect, useState } from "react";
/** False during server render and hydration, true after the page has loaded in the browser. */
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
