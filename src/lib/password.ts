/** Mirrors the Supabase password rules: 8–72 characters with at least one letter and one number. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8 || password.length > 72) return "Password must be 8–72 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "Password must include both letters and numbers.";
  return null;
}
