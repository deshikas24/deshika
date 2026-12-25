/** Public page reads try three times in total before the error screen shows. */
export const READ_RETRY = { retry: 2, retryDelay: (failures: number) => 300 * (failures + 1) } as const;

/** How many times the error screen retries by itself before leaving the button to the visitor. */
export const MAX_AUTO_RETRIES = 2;
