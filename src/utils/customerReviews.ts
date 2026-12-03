import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface CustomerReview {
  id: string;
  name: string;
  service: string;
  rating: number;
  comment: string;
  createdAt: string;
  createdAtMillis?: number;
}

const REVIEWS_COLLECTION = 'reviews';

export function subscribeToReviews(
  onUpdate: (reviews: CustomerReview[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, REVIEWS_COLLECTION),
    (snapshot) => {
      const next: CustomerReview[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const tsMillis =
          data.createdAtTs && typeof data.createdAtTs.toMillis === 'function'
            ? data.createdAtTs.toMillis()
            : 0;
        return {
          id: typeof data.id === 'string' ? data.id : docSnap.id,
          name: typeof data.name === 'string' ? data.name : 'Customer',
          service: typeof data.service === 'string' ? data.service : 'Online Service',
          rating: typeof data.rating === 'number' ? data.rating : 5,
          comment: typeof data.comment === 'string' ? data.comment : '',
          createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
          createdAtMillis: tsMillis,
        };
      });
      next.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
      onUpdate(next);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, REVIEWS_COLLECTION);
    }
  );
}

export async function createReviewInFirestore(
  review: Omit<CustomerReview, 'createdAtMillis'>
): Promise<void> {
  const safeId = review.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `${REVIEWS_COLLECTION}/${safeId}`;
  try {
    await setDoc(doc(db, REVIEWS_COLLECTION, safeId), {
      id: safeId,
      name: review.name.trim().slice(0, 80),
      service: review.service.trim().slice(0, 120),
      rating: Math.min(5, Math.max(1, Math.trunc(review.rating))),
      comment: review.comment.trim().slice(0, 1000),
      createdAt: review.createdAt.trim().slice(0, 40),
      createdAtTs: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteReviewInFirestore(reviewId: string): Promise<void> {
  const safeId = reviewId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `${REVIEWS_COLLECTION}/${safeId}`;
  try {
    await deleteDoc(doc(db, REVIEWS_COLLECTION, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
