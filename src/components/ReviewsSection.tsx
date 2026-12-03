import {
  AlertCircle,
  CheckCircle2,
  MessageCircle,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  getWhatsAppUrl,
  REVIEW_SERVICE_OPTIONS,
} from '../data/businessData';
import {
  createReviewInFirestore,
  deleteReviewInFirestore,
  subscribeToReviews,
  type CustomerReview,
} from '../utils/customerReviews';

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair Experience',
  3: 'Good Service',
  4: 'Very Good Service',
  5: 'Excellent Service',
};

function StarRow({
  rating,
  size = 'sm',
}: {
  rating: number;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${dim} ${
            star <= rating
              ? 'fill-amber-400 text-amber-500'
              : 'fill-slate-100 text-slate-300'
          }`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function ReviewsSection() {
  const { isFirebaseShopOwner } = useShopAuth();
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [starFilter, setStarFilter] = useState<'all' | number>('all');

  const [name, setName] = useState('');
  const [service, setService] = useState(REVIEW_SERVICE_OPTIONS[0]);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReview, setSubmittedReview] = useState<CustomerReview | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToReviews((next) => {
      setReviews(next);
    });
    return () => unsubscribe();
  }, []);

  const stats = useMemo(() => {
    const count = reviews.length;
    if (count === 0) {
      return {
        count: 0,
        average: 0,
        distribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0, pct: 0 })),
      };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const distribution = [5, 4, 3, 2, 1].map((stars) => {
      const c = reviews.filter((r) => r.rating === stars).length;
      return { stars, count: c, pct: Math.round((c / count) * 100) };
    });
    return {
      count,
      average: Number((sum / count).toFixed(1)),
      distribution,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (starFilter === 'all') return reviews;
    return reviews.filter((r) => r.rating === starFilter);
  }, [reviews, starFilter]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanComment = comment.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    if (rating < 1 || rating > 5) {
      setFormError('Please choose a star rating from 1 to 5.');
      return;
    }
    if (cleanComment.length < 8) {
      setFormError('Please share a brief review about your experience (at least 8 characters).');
      return;
    }

    const newReview: CustomerReview = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      service,
      rating,
      comment: cleanComment,
      createdAt: new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
    };

    setSubmitting(true);
    try {
      await createReviewInFirestore(newReview);
      setSubmittedReview(newReview);
      setFormError(null);
      setName('');
      setComment('');
      setRating(5);
    } catch {
      setFormError('Could not post review right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeStarValue = hoverRating ?? rating;

  return (
    <section
      id="reviews"
      className="border-b border-slate-200 bg-gradient-to-b from-slate-50 to-amber-50/30 py-16 sm:py-20 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl"
        >
          <p className="text-xs font-semibold tracking-wide text-amber-700">
            <span>Customer Reviews &amp; Ratings</span>
            <span aria-hidden="true" className="mx-2 text-slate-300">
              ·
            </span>
            <span className="text-blue-700">Feedback Desk</span>
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
            Share Your Rating &amp; Experience
          </h2>
          <p className="mt-2.5 text-base text-slate-600">
            Visited our centre in Punalvasal or used our online and design services? Rate
            your experience with stars and leave an honest review below.
          </p>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Live Rating Summary + Interactive Review Submission Form */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6 lg:col-span-5"
          >
            {/* Rating Overview Card */}
            <div className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-xs">
              <div
                className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500"
                aria-hidden="true"
              />
              <div className="p-6">
              {stats.count > 0 ? (
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="shrink-0 sm:pr-4 sm:border-r sm:border-slate-200">
                    <p className="font-display text-4xl font-bold tabular-nums text-slate-900">
                      {stats.average.toFixed(1)}
                      <span className="text-lg font-medium text-slate-400"> / 5</span>
                    </p>
                    <div className="mt-1.5">
                      <StarRow rating={Math.round(stats.average)} size="md" />
                    </div>
                    <p className="mt-1.5 text-xs font-medium tabular-nums text-slate-500">
                      Based on {stats.count} customer{' '}
                      {stats.count === 1 ? 'review' : 'reviews'}
                    </p>
                  </div>

                  <div className="flex-1 space-y-1.5">
                    {stats.distribution.map((row) => (
                      <div key={row.stars} className="flex items-center gap-2 text-xs">
                        <span className="w-8 font-semibold tabular-nums text-slate-700">
                          {row.stars} ★
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all duration-200"
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                        <span className="w-6 text-right tabular-nums text-slate-500">
                          {row.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-display text-lg font-bold text-slate-900">
                      Customer Rating Desk
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      No ratings submitted yet on this browser. Submit your star rating to
                      be the first customer review shown here.
                    </p>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Star className="h-5 w-5 fill-amber-400" aria-hidden="true" />
                  </div>
                </div>
              )}
              </div>
            </div>

            {/* Interactive Review Form */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="overflow-hidden rounded-2xl border border-blue-200/80 bg-white shadow-xs"
            >
              <div
                className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500"
                aria-hidden="true"
              />
              <div className="p-6">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Write a Customer Review
              </h3>

              {formError && (
                <div
                  role="alert"
                  className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {submittedReview && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <div className="flex-1">
                      <p className="font-semibold">
                        Thank you, {submittedReview.name}. Your {submittedReview.rating}-star
                        review has been posted.
                      </p>
                      <a
                        href={getWhatsAppUrl(
                          `Customer Feedback for AM Designs & Online Service Centre:\nName: ${submittedReview.name}\nService: ${submittedReview.service}\nRating: ${submittedReview.rating}/5 Stars\nReview: ${submittedReview.comment}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 font-semibold text-emerald-800 underline hover:text-emerald-900"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Also share this review with us on WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive Star Rating Selector */}
              <div className="mt-5">
                <span className="block text-xs font-semibold text-slate-700">
                  Your Rating
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <div
                    role="radiogroup"
                    aria-label="Choose star rating"
                    className="inline-flex items-center gap-1"
                  >
                    {[1, 2, 3, 4, 5].map((starValue) => {
                      const active = starValue <= activeStarValue;
                      return (
                        <button
                          key={starValue}
                          type="button"
                          role="radio"
                          aria-checked={rating === starValue}
                          aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                          onMouseEnter={() => setHoverRating(starValue)}
                          onMouseLeave={() => setHoverRating(null)}
                          onClick={() => setRating(starValue)}
                          className="rounded-md p-1 transition-transform duration-100 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          <Star
                            className={`h-7 w-7 transition-colors ${
                              active
                                ? 'fill-amber-400 text-amber-500'
                                : 'fill-slate-100 text-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs font-semibold text-slate-700">
                    {activeStarValue}/5 · {RATING_LABELS[activeStarValue]}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="review-customer-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Your Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="review-customer-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g.,Aravind K"
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-service-used"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Service Used
                  </label>
                  <select
                    id="review-service-used"
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {REVIEW_SERVICE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="review-comment"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Your Feedback <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How was our service quality, speed, and guidance?"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-700 to-indigo-700 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:from-blue-800 hover:to-indigo-800 disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitting ? 'Submitting...' : 'Submit Rating & Review'}</span>
              </button>
              </div>
            </form>
          </motion.div>

          {/* Right Column: Customer Reviews List + Filter */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Recent Customer Reviews
              </h3>

              {reviews.length > 0 && (
                <div
                  role="group"
                  aria-label="Filter reviews by star rating"
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
                >
                  {(['all', 5, 4, 3] as const).map((val) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() => setStarFilter(val)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        starFilter === val
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {val === 'all' ? 'All' : `${val} ★`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredReviews.length === 0 ? (
              <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 p-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Star className="h-6 w-6" aria-hidden="true" />
                </div>
                <h4 className="font-display mt-4 text-base font-bold text-slate-900">
                  {reviews.length === 0
                    ? 'Be the First Customer to Leave a Review'
                    : `No ${starFilter}-star reviews yet`}
                </h4>
                <p className="mt-1.5 max-w-sm text-sm text-slate-600">
                  {reviews.length === 0
                    ? 'We keep all reviews genuine. Use the rating form alongside to share your real experience with our online and design services.'
                    : 'Try selecting All reviews to see all submitted customer feedback.'}
                </p>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredReviews.map((review) => (
                  <article
                    key={review.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <StarRow rating={review.rating} />
                        <span className="text-[11px] tabular-nums text-slate-500">
                          {review.createdAt}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700">
                        &ldquo;{review.comment}&rdquo;
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-slate-900">
                          {review.name}
                        </p>
                        <p className="text-xs text-slate-500">{review.service}</p>
                      </div>
                      {isFirebaseShopOwner && (
                        <button
                          type="button"
                          onClick={() => void deleteReviewInFirestore(review.id)}
                          aria-label={`Delete review by ${review.name}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
