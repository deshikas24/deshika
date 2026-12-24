export type ReviewInput = { authorName: string; rating: number; comment: string };
export function validateReview(r: ReviewInput): string | null {
  if (!r.authorName.trim() || r.authorName.trim().length > 60) return 'Enter your name (up to 60 characters).';
  if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) return 'Choose a rating from 1 to 5 stars.';
  if (!r.comment.trim() || r.comment.trim().length > 2000) return 'Write a comment (up to 2000 characters).';
  return null;
}
