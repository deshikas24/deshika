import { useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth';
import { reviewsQuery } from '@/lib/catalog.queries';
import { averageRating } from '@/lib/catalog';
import { validateReview } from '@/lib/reviews';
import { Button } from './ui/button';

export function Stars({ value, className = 'size-4' }: { value: number; className?: string }) {
  return <span className="inline-flex" aria-label={`${value} out of 5 stars`}>{[1, 2, 3, 4, 5].map(i => <Star key={i} className={`${className} ${i <= Math.round(value) ? 'fill-primary text-primary' : 'text-muted-foreground/40'}`} />)}</span>;
}

export function ProductReviews({ productId }: { productId: string }) {
  const { data: reviews } = useSuspenseQuery(reviewsQuery(productId));
  const avg = averageRating(reviews.map(r => r.rating));
  return <section className="mt-14 border-t pt-10" aria-labelledby="reviews-title">
    <div className="flex flex-wrap items-end justify-between gap-3"><h2 id="reviews-title" className="text-2xl font-bold">Customer reviews</h2>
      {reviews.length > 0 && <p className="flex items-center gap-2 text-sm"><Stars value={avg} /><span className="font-semibold">{avg.toFixed(1)}</span><span className="text-muted-foreground">({reviews.length} review{reviews.length === 1 ? '' : 's'})</span></p>}</div>
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">{reviews.length === 0 ? <p className="text-sm text-muted-foreground">No reviews yet. Be the first to share your thoughts.</p> : reviews.map(r => <article key={r.id} className="border-b pb-6">
        <div className="flex flex-wrap items-center gap-3"><Stars value={r.rating} /><span className="text-sm font-semibold">{r.author_name}</span><time className="text-xs text-muted-foreground" dateTime={r.created_at}>{new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</time></div>
        <p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">{r.comment}</p>
      </article>)}</div>
      <ReviewForm productId={productId} />
    </div>
  </section>;
}

function ReviewForm({ productId }: { productId: string }) {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (loading) return <div />;
  if (!user) return <div className="self-start rounded-lg border bg-secondary/40 p-5 text-sm"><p className="font-semibold">Share your experience</p><p className="mt-1 text-muted-foreground">Sign in to write a review.</p><Button asChild className="mt-4"><Link to="/login">Sign in to review</Link></Button></div>;
  if (done) return <div role="status" className="self-start rounded-lg border bg-secondary/40 p-5 text-sm"><p className="font-semibold">Thank you!</p><p className="mt-1 text-muted-foreground">Your review will appear here once it has been approved.</p></div>;
  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = validateReview({ authorName: name, rating, comment });
    if (problem) { setError(problem); return; }
    setBusy(true); setError('');
    const { error } = await supabase.from('reviews').insert({ product_id: productId, user_id: user!.id, author_name: name.trim(), rating, comment: comment.trim() });
    setBusy(false);
    if (error) { setError(error.code === '23505' ? 'You have already reviewed this product.' : 'Your review could not be sent. Please try again.'); return; }
    setDone(true); qc.invalidateQueries({ queryKey: ['reviews', productId] });
  }
  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';
  return <form onSubmit={submit} noValidate className="self-start space-y-4 rounded-lg border p-5">
    <p className="font-semibold">Write a review</p>
    <fieldset><legend className="mb-1 text-sm font-medium">Your rating</legend><div className="flex gap-1">{[1, 2, 3, 4, 5].map(i => <button key={i} type="button" className="p-1" aria-label={`${i} star${i > 1 ? 's' : ''}`} aria-pressed={rating === i} onClick={() => setRating(i)}><Star className={`size-7 ${i <= rating ? 'fill-primary text-primary' : 'text-muted-foreground/40'}`} /></button>)}</div></fieldset>
    <div><label htmlFor="review-name" className="mb-1 block text-sm font-medium">Name shown with your review</label><input id="review-name" className={field} value={name} maxLength={60} onChange={e => setName(e.target.value)} /></div>
    <div><label htmlFor="review-comment" className="mb-1 block text-sm font-medium">Comment</label><textarea id="review-comment" rows={4} className={field} value={comment} maxLength={2000} onChange={e => setComment(e.target.value)} /></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={busy} className="w-full">{busy ? 'Sending…' : 'Submit review'}</Button>
  </form>;
}
