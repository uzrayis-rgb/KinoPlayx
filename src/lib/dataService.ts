import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from './firebase';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SETTINGS,
  type Advertisement,
  type BroadcastRecord,
  type Category,
  type Favorite,
  type MandatoryChannel,
  type Movie,
  type MovieStatisticEvent,
  type PaymentRecord,
  type PremiumPlan,
  type PremiumSubscription,
  type Rating,
  type Referral,
  type SearchHistoryEntry,
  type SystemSettings,
  type UserProfile,
} from './types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeReferralCode(uid: string): string {
  const part = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6).padEnd(4, 'X');
  const suffix = Math.floor(100 + Math.random() * 899);
  return `PK-${part}${suffix}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function ensureUserProfile(
  user: {
    uid: string;
    email?: string | null;
    displayName?: string | null;
    photoURL?: string | null;
    emailVerified?: boolean;
  },
  defaultLang: 'uz' | 'ru' = 'uz',
  pendingRefCode?: string | null
): Promise<UserProfile> {
  const ref = doc(db, 'profiles', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const ts = nowIso();
    const isBootAdmin = Boolean(user.emailVerified && user.email === PRIMARY_ADMIN_EMAIL);
    const profile: UserProfile = {
      uid: user.uid,
      email: (user.email || '').slice(0, 200),
      displayName: (user.displayName || user.email?.split('@')[0] || 'Viewer').slice(0, 100),
      username: (user.email?.split('@')[0] || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 64),
      photoUrl: (user.photoURL || '').slice(0, 500),
      language: defaultLang,
      role: isBootAdmin ? 'admin' : 'user',
      isPremium: false,
      referralCode: makeReferralCode(user.uid),
      referralCount: 0,
      createdAt: ts,
      updatedAt: ts,
    };
    if (pendingRefCode && pendingRefCode.trim().length >= 4) {
      profile.referredBy = pendingRefCode.trim().toUpperCase().slice(0, 32);
    }
    await setDoc(ref, profile);
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${user.uid}`);
  }
}

export async function checkIsAdminUser(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (emailVerified && email === PRIMARY_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'username' | 'language' | 'telegramId' | 'photoUrl'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: nowIso() };
  if (patch.displayName !== undefined) clean.displayName = patch.displayName.trim().slice(0, 100) || 'Viewer';
  if (patch.username !== undefined) clean.username = patch.username.trim().slice(0, 64);
  if (patch.language !== undefined) clean.language = patch.language;
  if (patch.telegramId !== undefined) clean.telegramId = patch.telegramId.trim().slice(0, 64);
  if (patch.photoUrl !== undefined) clean.photoUrl = patch.photoUrl.trim().slice(0, 500);
  try {
    await updateDoc(doc(db, 'profiles', uid), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `profiles/${uid}`);
  }
}

// Public catalog loaders
export async function fetchCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(100)));
    return snap.docs.map((d) => d.data() as Category);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }
}

export async function seedDefaultCategories(): Promise<void> {
  try {
    const batch = writeBatch(db);
    const ts = nowIso();
    for (const cat of DEFAULT_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), { ...cat, createdAt: ts, updatedAt: ts });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'categories');
  }
}

export async function saveCategory(cat: Category): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', cat.id), { ...cat, updatedAt: nowIso() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
  }
}

export async function fetchMovies(max = 200): Promise<Movie[]> {
  try {
    const snap = await getDocs(query(collection(db, 'movies'), orderBy('createdAt', 'desc'), limit(max)));
    return snap.docs.map((d) => d.data() as Movie);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'movies');
  }
}

export async function saveMovie(movie: Movie): Promise<void> {
  const normalized: Movie = {
    ...movie,
    titleLowerUz: movie.titleUz.trim().toLowerCase().slice(0, 180),
    titleLowerRu: movie.titleRu.trim().toLowerCase().slice(0, 180),
    code: movie.code.trim().toUpperCase().slice(0, 32),
    categoryIds: movie.categoryIds.slice(0, 10),
    updatedAt: nowIso(),
  };
  try {
    await setDoc(doc(db, 'movies', normalized.id), normalized);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `movies/${normalized.id}`);
  }
}

export async function deleteMovie(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'movies', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `movies/${id}`);
  }
}

export async function recordMovieEvent(
  movieId: string,
  eventType: 'view' | 'telegram_open' | 'search'
): Promise<void> {
  const field =
    eventType === 'view'
      ? 'viewsCount'
      : eventType === 'telegram_open'
      ? 'telegramOpensCount'
      : 'searchHitsCount';
  try {
    await updateDoc(doc(db, 'movies', movieId), { [field]: increment(1) });
    const eventId = makeId('ev');
    const event: MovieStatisticEvent = {
      id: eventId,
      eventType,
      movieId,
      createdAt: nowIso(),
    };
    await setDoc(doc(db, 'movie_statistics', eventId), event);
  } catch (err) {
    console.warn('Could not record movie event:', err);
  }
}

export async function fetchMovieEvents(max = 500): Promise<MovieStatisticEvent[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'movie_statistics'), orderBy('createdAt', 'desc'), limit(max))
    );
    return snap.docs.map((d) => d.data() as MovieStatisticEvent);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'movie_statistics');
  }
}

// Favorites
export async function fetchUserFavorites(uid: string): Promise<Favorite[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'favorites'), where('userId', '==', uid), limit(500))
    );
    return snap.docs.map((d) => d.data() as Favorite);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'favorites');
  }
}

export async function addFavorite(uid: string, movieId: string): Promise<Favorite> {
  const id = `${uid}_${movieId}`.slice(0, 256);
  const fav: Favorite = { id, userId: uid, movieId, createdAt: nowIso() };
  try {
    await setDoc(doc(db, 'favorites', id), fav);
    return fav;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `favorites/${id}`);
  }
}

export async function removeFavorite(uid: string, movieId: string): Promise<void> {
  const id = `${uid}_${movieId}`.slice(0, 256);
  try {
    await deleteDoc(doc(db, 'favorites', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `favorites/${id}`);
  }
}

// Ratings
export async function fetchRatings(max = 500): Promise<Rating[]> {
  try {
    const snap = await getDocs(query(collection(db, 'ratings'), limit(max)));
    return snap.docs.map((d) => d.data() as Rating);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ratings');
  }
}

export async function submitMovieRating(
  uid: string,
  movie: Movie,
  stars: number
): Promise<{ ratingSum: number; ratingCount: number; averageRating: number }> {
  const clamped = Math.max(1, Math.min(5, Math.round(stars)));
  const ratingId = `${uid}_${movie.id}`.slice(0, 256);
  const ratingRef = doc(db, 'ratings', ratingId);
  const ts = nowIso();
  try {
    const existingSnap = await getDoc(ratingRef);
    let newSum = movie.ratingSum;
    let newCount = movie.ratingCount;
    if (existingSnap.exists()) {
      const old = existingSnap.data() as Rating;
      newSum = Math.max(0, movie.ratingSum - old.stars + clamped);
      await updateDoc(ratingRef, { stars: clamped, updatedAt: ts });
    } else {
      newSum = movie.ratingSum + clamped;
      newCount = movie.ratingCount + 1;
      const rating: Rating = {
        id: ratingId,
        userId: uid,
        movieId: movie.id,
        stars: clamped,
        createdAt: ts,
        updatedAt: ts,
      };
      await setDoc(ratingRef, rating);
    }
    const averageRating = newCount > 0 ? Number((newSum / newCount).toFixed(2)) : 0;
    await updateDoc(doc(db, 'movies', movie.id), {
      ratingSum: newSum,
      ratingCount: newCount,
      averageRating,
    });
    return { ratingSum: newSum, ratingCount: newCount, averageRating };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `ratings/${ratingId}`);
  }
}

// Search history
export async function fetchUserSearchHistory(uid: string): Promise<SearchHistoryEntry[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'search_history'), where('userId', '==', uid), limit(50))
    );
    return snap.docs
      .map((d) => d.data() as SearchHistoryEntry)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'search_history');
  }
}

export async function addSearchHistoryEntry(
  uid: string,
  searchQuery: string,
  searchType: 'title' | 'code',
  matchedMovieId?: string
): Promise<SearchHistoryEntry> {
  const id = makeId('sh');
  const entry: SearchHistoryEntry = {
    id,
    userId: uid,
    query: searchQuery.trim().slice(0, 120),
    searchType,
    createdAt: nowIso(),
  };
  if (matchedMovieId) entry.matchedMovieId = matchedMovieId;
  try {
    await setDoc(doc(db, 'search_history', id), entry);
    return entry;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `search_history/${id}`);
  }
}

export async function clearUserSearchHistory(entries: SearchHistoryEntry[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const e of entries) {
      batch.delete(doc(db, 'search_history', e.id));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'search_history');
  }
}

// Mandatory Telegram channels
export async function fetchMandatoryChannels(): Promise<MandatoryChannel[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'mandatory_channels'), orderBy('sortOrder', 'asc'), limit(100))
    );
    return snap.docs.map((d) => d.data() as MandatoryChannel);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mandatory_channels');
  }
}

export async function saveMandatoryChannel(ch: MandatoryChannel): Promise<void> {
  try {
    await setDoc(doc(db, 'mandatory_channels', ch.id), { ...ch, updatedAt: nowIso() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `mandatory_channels/${ch.id}`);
  }
}

export async function deleteMandatoryChannel(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'mandatory_channels', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `mandatory_channels/${id}`);
  }
}

// Premium plans, subscriptions & payments
export async function fetchPremiumPlans(): Promise<PremiumPlan[]> {
  try {
    const snap = await getDocs(query(collection(db, 'premium_plans'), limit(50)));
    return snap.docs.map((d) => d.data() as PremiumPlan).sort((a, b) => a.priceUzs - b.priceUzs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'premium_plans');
  }
}

export async function savePremiumPlan(plan: PremiumPlan): Promise<void> {
  try {
    await setDoc(doc(db, 'premium_plans', plan.id), { ...plan, updatedAt: nowIso() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `premium_plans/${plan.id}`);
  }
}

export async function deletePremiumPlan(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'premium_plans', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `premium_plans/${id}`);
  }
}

export async function submitPaymentRequest(
  userId: string,
  plan: PremiumPlan,
  method: string,
  referenceNote: string
): Promise<PaymentRecord> {
  const id = makeId('pay');
  const ts = nowIso();
  const record: PaymentRecord = {
    id,
    userId,
    planId: plan.id,
    amountUzs: plan.priceUzs,
    method: method.trim().slice(0, 60),
    referenceNote: referenceNote.trim().slice(0, 300),
    status: 'pending',
    createdAt: ts,
    updatedAt: ts,
  };
  try {
    await setDoc(doc(db, 'payments', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${id}`);
  }
}

export async function fetchUserPayments(uid: string): Promise<PaymentRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'payments'), where('userId', '==', uid), limit(50))
    );
    return snap.docs.map((d) => d.data() as PaymentRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }
}

export async function fetchAllPayments(): Promise<PaymentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'payments'), limit(200)));
    return snap.docs.map((d) => d.data() as PaymentRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }
}

export async function verifyPaymentAndActivate(
  payment: PaymentRecord,
  adminUid: string,
  planDurationDays: number,
  action: 'verified' | 'rejected'
): Promise<void> {
  const ts = nowIso();
  try {
    await updateDoc(doc(db, 'payments', payment.id), {
      status: action,
      verifiedBy: adminUid,
      updatedAt: ts,
    });
    if (action === 'verified') {
      await activateUserPremium(payment.userId, payment.planId, planDurationDays, adminUid);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `payments/${payment.id}`);
  }
}

export async function activateUserPremium(
  userId: string,
  planId: string,
  durationDays: number,
  grantedBy: string
): Promise<void> {
  const ts = nowIso();
  const profileRef = doc(db, 'profiles', userId);
  const subId = makeId('sub');
  try {
    const profileSnap = await getDoc(profileRef);
    const currentUntil = profileSnap.exists() ? (profileSnap.data() as UserProfile).premiumUntil : undefined;
    const baseDate = currentUntil && new Date(currentUntil).getTime() > Date.now()
      ? new Date(currentUntil)
      : new Date();
    const endsAt = new Date(baseDate.getTime() + durationDays * 86400000).toISOString();
    const sub: PremiumSubscription = {
      id: subId,
      userId,
      planId,
      status: 'active',
      startsAt: ts,
      endsAt,
      grantedBy,
      createdAt: ts,
      updatedAt: ts,
    };
    await setDoc(doc(db, 'premium_subscriptions', subId), sub);
    if (profileSnap.exists()) {
      await updateDoc(profileRef, { isPremium: true, premiumUntil: endsAt, updatedAt: ts });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `premium_subscriptions/${subId}`);
  }
}

export async function cancelUserPremium(userId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', userId), {
      isPremium: false,
      updatedAt: nowIso(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `profiles/${userId}`);
  }
}

export async function fetchAllSubscriptions(): Promise<PremiumSubscription[]> {
  try {
    const snap = await getDocs(query(collection(db, 'premium_subscriptions'), limit(200)));
    return snap.docs.map((d) => d.data() as PremiumSubscription).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'premium_subscriptions');
  }
}

// Advertisements
export async function fetchAds(): Promise<Advertisement[]> {
  try {
    const snap = await getDocs(query(collection(db, 'advertisements'), limit(100)));
    return snap.docs.map((d) => d.data() as Advertisement).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'advertisements');
  }
}

export async function saveAd(ad: Advertisement): Promise<void> {
  try {
    await setDoc(doc(db, 'advertisements', ad.id), { ...ad, updatedAt: nowIso() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `advertisements/${ad.id}`);
  }
}

export async function deleteAd(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'advertisements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `advertisements/${id}`);
  }
}

export async function trackAdMetric(adId: string, metric: 'impressionsCount' | 'clicksCount'): Promise<void> {
  try {
    await updateDoc(doc(db, 'advertisements', adId), { [metric]: increment(1) });
  } catch (err) {
    console.warn('Could not track ad metric:', err);
  }
}

// Admin Users, Referrals, Broadcasts, Settings
export async function fetchAllProfiles(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'profiles'), limit(300)));
    return snap.docs.map((d) => d.data() as UserProfile).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'profiles');
  }
}

export async function fetchReferrals(uid?: string): Promise<Referral[]> {
  try {
    const q = uid
      ? query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(100))
      : query(collection(db, 'referrals'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Referral).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'referrals');
  }
}

export async function grantReferralReward(ref: Referral, referrerUid: string, rewardDays: number): Promise<void> {
  const ts = nowIso();
  try {
    await updateDoc(doc(db, 'referrals', ref.id), { rewardGranted: true });
    const profRef = doc(db, 'profiles', referrerUid);
    const snap = await getDoc(profRef);
    if (snap.exists()) {
      const p = snap.data() as UserProfile;
      const base = p.premiumUntil && new Date(p.premiumUntil).getTime() > Date.now()
        ? new Date(p.premiumUntil)
        : new Date();
      const patch: Record<string, unknown> = {
        referralCount: increment(1),
        updatedAt: ts,
      };
      if (rewardDays > 0) {
        patch.isPremium = true;
        patch.premiumUntil = new Date(base.getTime() + rewardDays * 86400000).toISOString();
      }
      await updateDoc(profRef, patch);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `referrals/${ref.id}`);
  }
}

export async function fetchBroadcasts(): Promise<BroadcastRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'broadcast_history'), limit(100)));
    return snap.docs.map((d) => d.data() as BroadcastRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'broadcast_history');
  }
}

export async function saveBroadcastRecord(record: BroadcastRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'broadcast_history', record.id), record);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `broadcast_history/${record.id}`);
  }
}

export async function fetchSystemSettings(): Promise<SystemSettings> {
  try {
    const snap = await getDoc(doc(db, 'admin_settings', 'global'));
    if (snap.exists()) return snap.data() as SystemSettings;
    return { ...DEFAULT_SETTINGS, updatedAt: nowIso() };
  } catch {
    return { ...DEFAULT_SETTINGS, updatedAt: nowIso() };
  }
}

export async function saveSystemSettings(settings: SystemSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'admin_settings', 'global'), { ...settings, updatedAt: nowIso() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'admin_settings/global');
  }
}

export async function deleteRatingAdmin(rating: Rating, movie: Movie | undefined): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ratings', rating.id));
    if (movie) {
      const newSum = Math.max(0, movie.ratingSum - rating.stars);
      const newCount = Math.max(0, movie.ratingCount - 1);
      const avg = newCount > 0 ? Number((newSum / newCount).toFixed(2)) : 0;
      await updateDoc(doc(db, 'movies', movie.id), {
        ratingSum: newSum,
        ratingCount: newCount,
        averageRating: avg,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `ratings/${rating.id}`);
  }
}
