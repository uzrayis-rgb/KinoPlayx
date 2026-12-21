import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  BarChart3,
  CheckCircle2,
  Crown,
  Film,
  FolderPlus,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Plus,
  Radio,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  activateUserPremium,
  cancelUserPremium,
  deleteAd,
  deleteCategory,
  deleteMandatoryChannel,
  deleteMovie,
  deletePremiumPlan,
  deleteRatingAdmin,
  fetchAllPayments,
  fetchAllProfiles,
  fetchAllSubscriptions,
  fetchBroadcasts,
  fetchReferrals,
  grantReferralReward,
  saveAd,
  saveBroadcastRecord,
  saveCategory,
  saveMandatoryChannel,
  saveMovie,
  savePremiumPlan,
  saveSystemSettings,
  seedDefaultCategories,
  verifyPaymentAndActivate,
} from '../lib/dataService';
import {
  generateMovieCode,
  isValidTelegramChannelInvite,
  parseTelegramPostUrl,
  type Advertisement,
  type AppLanguage,
  type BroadcastRecord,
  type Category,
  type MandatoryChannel,
  type MandatoryChannelType,
  type Movie,
  type MovieStatisticEvent,
  type PaymentRecord,
  type PremiumPlan,
  type PremiumSubscription,
  type Rating,
  type Referral,
  type SystemSettings,
  type UserProfile,
} from '../lib/types';
import type { Translations } from '../lib/i18n';
import { MoviePoster } from './MoviePoster';

type AdminTab =
  | 'overview'
  | 'movies'
  | 'addMovie'
  | 'categories'
  | 'channels'
  | 'users'
  | 'premium'
  | 'ads'
  | 'referrals'
  | 'ratings'
  | 'analytics'
  | 'broadcast'
  | 'settings';

interface AdminDashboardProps {
  t: Translations;
  lang: AppLanguage;
  isAdmin: boolean;
  user: UserProfile | null;
  movies: Movie[];
  categories: Category[];
  channels: MandatoryChannel[];
  plans: PremiumPlan[];
  ads: Advertisement[];
  ratings: Rating[];
  events: MovieStatisticEvent[];
  settings: SystemSettings;
  onRefreshAll: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
  initialTab?: AdminTab;
}

interface BotStatusResponse {
  configured: boolean;
  mode?: string;
  storageMode?: string;
  registeredBotUsers?: number;
  webhookSecretConfigured?: boolean;
  webhookSecretNormalized?: boolean;
  bot?: { id: number; username: string; first_name: string } | null;
  botError?: string | null;
  webhook?: { url: string; pending_update_count: number; last_error_message?: string } | null;
  suggestedWebhookUrl?: string;
  message?: string;
}

interface ChannelStatsResponse {
  totalUsers: number;
  verifiedSubscribers: number;
  unverifiedUsers: number;
  premiumUsers?: number;
  enabledChannelsCount: number;
  pendingJoinRequests?: number;
}

interface ChannelDiagnostic {
  ok: boolean;
  status?: string;
  isAdmin?: boolean;
  canInviteUsers?: boolean;
  chatTitle?: string;
  chatType?: string;
  chatUsername?: string;
  memberCount?: number | null;
  checkedAt?: string;
  error?: string;
}

interface TelegramBotUserRow {
  telegramUserId: number;
  firstName: string;
  lastName?: string;
  username?: string;
  language: AppLanguage;
  subscriptionVerified: boolean;
  isPremium?: boolean;
  premiumUntil?: string;
  lastSeenAt?: string;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

async function authHeaders(): Promise<HeadersInit> {
  const token = await auth.currentUser?.getIdToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function AdminDashboard({
  t,
  lang,
  isAdmin,
  user,
  movies,
  categories,
  channels,
  plans,
  ads,
  ratings,
  events,
  settings,
  onRefreshAll,
  onNotify,
  initialTab = 'overview',
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [subs, setSubs] = useState<PremiumSubscription[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastRecord[]>([]);
  const [botStatus, setBotStatus] = useState<BotStatusResponse | null>(null);

  // Movie form state
  const [editingMovieId, setEditingMovieId] = useState<string | null>(null);
  const [postUrl, setPostUrl] = useState('');
  const [titleUz, setTitleUz] = useState('');
  const [titleRu, setTitleRu] = useState('');
  const [descUz, setDescUz] = useState('');
  const [descRu, setDescRu] = useState('');
  const [releaseYear, setReleaseYear] = useState(String(new Date().getFullYear()));
  const [durationMinutes, setDurationMinutes] = useState('120');
  const [movieLang, setMovieLang] = useState("O'zbekcha / Русский");
  const [movieQuality, setMovieQuality] = useState('Full HD 1080p');
  const [posterUrl, setPosterUrl] = useState('');
  const [movieCode, setMovieCode] = useState('');
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPremiumOnly, setIsPremiumOnly] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [savingMovie, setSavingMovie] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);

  // Category form state
  const [catSlug, setCatSlug] = useState('');
  const [catNameUz, setCatNameUz] = useState('');
  const [catNameRu, setCatNameRu] = useState('');
  const [catPremium, setCatPremium] = useState(false);

  const [botUsers, setBotUsers] = useState<TelegramBotUserRow[]>([]);
  const [channelStats, setChannelStats] = useState<ChannelStatsResponse | null>(null);
  const [updatingBotUserId, setUpdatingBotUserId] = useState<number | null>(null);

  // Channel form state
  const [editingChId, setEditingChId] = useState<string | null>(null);
  const [chTitle, setChTitle] = useState('');
  const [chId, setChId] = useState('');
  const [chUsername, setChUsername] = useState('');
  const [chInviteUrl, setChInviteUrl] = useState('');
  const [chType, setChType] = useState<MandatoryChannelType>('public');
  const [chSortOrder, setChSortOrder] = useState('1');
  const [checkingChId, setCheckingChId] = useState<string | null>(null);
  const [chDiagnostics, setChDiagnostics] = useState<Record<string, ChannelDiagnostic>>({});

  // Plan form state
  const [planNameUz, setPlanNameUz] = useState('');
  const [planNameRu, setPlanNameRu] = useState('');
  const [planDescUz, setPlanDescUz] = useState('');
  const [planDescRu, setPlanDescRu] = useState('');
  const [planPrice, setPlanPrice] = useState('29000');
  const [planDays, setPlanDays] = useState('30');

  // Ad form state
  const [adTitleUz, setAdTitleUz] = useState('');
  const [adTitleRu, setAdTitleRu] = useState('');
  const [adBodyUz, setAdBodyUz] = useState('');
  const [adBodyRu, setAdBodyRu] = useState('');
  const [adImg, setAdImg] = useState('');
  const [adBtnUz, setAdBtnUz] = useState('');
  const [adBtnRu, setAdBtnRu] = useState('');
  const [adTargetUrl, setAdTargetUrl] = useState('');

  // Broadcast state
  const [bcTitle, setBcTitle] = useState('');
  const [bcText, setBcText] = useState('');
  const [bcAudience, setBcAudience] = useState<'all' | 'premium' | 'uz' | 'ru'>('all');
  const [sendingBc, setSendingBc] = useState(false);

  // Settings state
  const [cfg, setCfg] = useState<SystemSettings>(settings);
  const [webhookInput, setWebhookInput] = useState('');

  useEffect(() => {
    setCfg(settings);
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    const loadAdminData = async () => {
      try {
        const [p, pay, s, r, b] = await Promise.all([
          fetchAllProfiles(),
          fetchAllPayments(),
          fetchAllSubscriptions(),
          fetchReferrals(),
          fetchBroadcasts(),
        ]);
        if (!active) return;
        setProfiles(p);
        setPayments(pay);
        setSubs(s);
        setReferrals(r);
        setBroadcasts(b);
      } catch (err) {
        console.error('Admin data load error:', err);
      }
      try {
        const headers = await authHeaders();
        const [statusResp, statsResp, usersResp] = await Promise.all([
          fetch('/api/telegram/status', { headers }),
          fetch('/api/telegram/channel-stats', { headers }),
          fetch('/api/telegram/users', { headers }),
        ]);
        if (statusResp.ok && active) {
          const data = (await statusResp.json()) as BotStatusResponse;
          setBotStatus(data);
          if (data.suggestedWebhookUrl) setWebhookInput(data.suggestedWebhookUrl);
        }
        if (statsResp.ok && active) {
          const data = (await statsResp.json()) as ChannelStatsResponse;
          setChannelStats(data);
        }
        if (usersResp.ok && active) {
          const data = (await usersResp.json()) as { users?: TelegramBotUserRow[] };
          if (Array.isArray(data.users)) setBotUsers(data.users);
        }
      } catch {
        // ignore network status probe error
      }
    };
    void loadAdminData();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!editingMovieId && !movieCode) {
      setMovieCode(generateMovieCode(new Set(movies.map((m) => m.code.toUpperCase()))));
    }
  }, [editingMovieId, movieCode, movies]);

  const parsedLink = useMemo(() => parseTelegramPostUrl(postUrl), [postUrl]);

  const analyticsSeries = useMemo(() => {
    const byMovie = movies.slice(0, 8).map((m) => ({
      name: m.code,
      views: m.viewsCount,
      opens: m.telegramOpensCount,
      searches: m.searchHitsCount,
    }));
    return byMovie;
  }, [movies]);

  if (!isAdmin || !user) {
    return (
      <section className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10">
          <ShieldCheck className="w-9 h-9 text-[#C81E2B] mx-auto mb-3" />
          <h1 className="font-display text-3xl font-bold text-[#F5F5F7]">
            {t.admin.accessDeniedTitle}
          </h1>
          <p className="mt-3 text-sm text-[#9A9AA6]">{t.admin.accessDeniedBody}</p>
        </div>
      </section>
    );
  }

  const resetMovieForm = () => {
    setEditingMovieId(null);
    setPostUrl('');
    setTitleUz('');
    setTitleRu('');
    setDescUz('');
    setDescRu('');
    setReleaseYear(String(new Date().getFullYear()));
    setDurationMinutes('120');
    setMovieLang("O'zbekcha / Русский");
    setMovieQuality('Full HD 1080p');
    setPosterUrl('');
    setMovieCode(generateMovieCode(new Set(movies.map((m) => m.code.toUpperCase()))));
    setSelectedCatIds([]);
    setIsFeatured(false);
    setIsPremiumOnly(false);
    setShowPreview(false);
  };

  const handleEditMovie = (m: Movie) => {
    setEditingMovieId(m.id);
    setPostUrl(m.telegramPostUrl);
    setTitleUz(m.titleUz);
    setTitleRu(m.titleRu);
    setDescUz(m.descriptionUz);
    setDescRu(m.descriptionRu);
    setReleaseYear(String(m.releaseYear));
    setDurationMinutes(String(m.durationMinutes));
    setMovieLang(m.language);
    setMovieQuality(m.quality || '');
    setPosterUrl(m.posterUrl);
    setMovieCode(m.code);
    setSelectedCatIds(m.categoryIds);
    setIsFeatured(m.isFeatured);
    setIsPremiumOnly(m.isPremiumOnly);
    setShowPreview(false);
    setTab('addMovie');
  };

  const handlePosterFileUpload = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onNotify(
        lang === 'uz'
          ? 'Faqat JPG, PNG yoki WebP rasm yuklang.'
          : 'Загружайте только изображения JPG, PNG или WebP.',
        true
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onNotify(
        lang === 'uz'
          ? 'Rasm hajmi 10 MB dan oshmasligi kerak.'
          : 'Размер файла не должен превышать 10 МБ.',
        true
      );
      return;
    }
    setUploadingPoster(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          const maxWidth = 720;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas unavailable'));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Could not read selected image'));
        };
        img.src = objectUrl;
      });

      const headers = await authHeaders();
      const resp = await fetch('/api/admin/upload-poster', {
        method: 'POST',
        headers,
        body: JSON.stringify({ dataUrl }),
      });
      const data = (await resp.json()) as { ok?: boolean; url?: string; error?: string };
      if (!resp.ok || !data.ok || !data.url) {
        onNotify(data.error || t.common.error, true);
        return;
      }
      setPosterUrl(data.url);
      onNotify(lang === 'uz' ? 'Poster yuklandi.' : 'Постер загружен.');
    } catch (err) {
      onNotify((err as Error).message || t.common.error, true);
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleSaveMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseTelegramPostUrl(postUrl);
    if (!parsed) {
      onNotify(
        lang === 'uz'
          ? 'Yaroqli Telegram kanal post havolasini kiriting (masalan: https://t.me/kanal/123).'
          : 'Введите корректную ссылку на пост в Telegram (например: https://t.me/channel/123).',
        true
      );
      return;
    }
    const codeUpper = movieCode.trim().toUpperCase();
    const duplicate = movies.find(
      (m) => m.code.toUpperCase() === codeUpper && m.id !== editingMovieId
    );
    if (duplicate) {
      onNotify(
        lang === 'uz' ? 'Bu film kodi allaqachon mavjud.' : 'Этот код фильма уже используется.',
        true
      );
      return;
    }
    if (!titleUz.trim() || !titleRu.trim() || !descUz.trim() || !descRu.trim()) {
      onNotify(
        lang === 'uz' ? 'Barcha nom va tavsif maydonlarini toʻldiring.' : 'Заполните все поля названий и описаний.',
        true
      );
      return;
    }
    setSavingMovie(true);
    try {
      const existing = editingMovieId ? movies.find((m) => m.id === editingMovieId) : undefined;
      const ts = new Date().toISOString();
      const movieObj: Movie = {
        id: existing?.id || makeId('mv'),
        code: codeUpper,
        titleUz: titleUz.trim(),
        titleRu: titleRu.trim(),
        titleLowerUz: titleUz.trim().toLowerCase(),
        titleLowerRu: titleRu.trim().toLowerCase(),
        descriptionUz: descUz.trim(),
        descriptionRu: descRu.trim(),
        releaseYear: Math.max(1900, Math.min(2035, Number(releaseYear) || 2026)),
        categoryIds: selectedCatIds.slice(0, 10),
        durationMinutes: Math.max(1, Math.min(1200, Number(durationMinutes) || 90)),
        language: movieLang.trim() || "O'zbekcha",
        ...(movieQuality.trim() ? { quality: movieQuality.trim().slice(0, 40) } : {}),
        posterUrl: posterUrl.trim(),
        telegramChannelId: parsed.channelId,
        telegramMessageId: parsed.messageId,
        telegramPostUrl: parsed.normalizedUrl,
        isFeatured,
        isPremiumOnly,
        viewsCount: existing?.viewsCount || 0,
        telegramOpensCount: existing?.telegramOpensCount || 0,
        searchHitsCount: existing?.searchHitsCount || 0,
        ratingSum: existing?.ratingSum || 0,
        ratingCount: existing?.ratingCount || 0,
        averageRating: existing?.averageRating || 0,
        createdAt: existing?.createdAt || ts,
        updatedAt: ts,
      };
      await saveMovie(movieObj);
      await onRefreshAll();
      onNotify(
        lang === 'uz' ? 'Film muvaffaqiyatli saqlandi.' : 'Фильм успешно сохранён.'
      );
      resetMovieForm();
      setTab('movies');
    } catch (err) {
      onNotify((err as Error).message || t.common.error, true);
    } finally {
      setSavingMovie(false);
    }
  };

  const handleDeleteMovie = async (id: string) => {
    try {
      await deleteMovie(id);
      await onRefreshAll();
      onNotify(lang === 'uz' ? 'Film oʻchirildi.' : 'Фильм удалён.');
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = catSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    if (!slug || !catNameUz.trim() || !catNameRu.trim()) return;
    const ts = new Date().toISOString();
    try {
      await saveCategory({
        id: slug,
        slug,
        nameUz: catNameUz.trim(),
        nameRu: catNameRu.trim(),
        isPremiumOnly: catPremium,
        sortOrder: categories.length + 1,
        createdAt: ts,
        updatedAt: ts,
      });
      setCatSlug('');
      setCatNameUz('');
      setCatNameRu('');
      setCatPremium(false);
      await onRefreshAll();
      onNotify(lang === 'uz' ? 'Kategoriya saqlandi.' : 'Категория сохранена.');
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleSeedCategories = async () => {
    try {
      await seedDefaultCategories();
      await onRefreshAll();
      onNotify(
        lang === 'uz'
          ? '14 ta asosiy kategoriya yaratildi.'
          : 'Создано 14 базовых категорий.'
      );
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const resetChannelForm = () => {
    setEditingChId(null);
    setChTitle('');
    setChId('');
    setChUsername('');
    setChInviteUrl('');
    setChType('public');
    setChSortOrder(String(channels.length + 1));
  };

  const handleEditChannel = (ch: MandatoryChannel) => {
    setEditingChId(ch.id);
    setChTitle(ch.title);
    setChId(ch.channelId);
    setChUsername(ch.username || '');
    setChInviteUrl(ch.inviteUrl);
    setChType(ch.channelType || 'public');
    setChSortOrder(String(ch.sortOrder ?? 1));
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidTelegramChannelInvite(chInviteUrl)) {
      onNotify(
        lang === 'uz'
          ? 'Yaroqli https://t.me/... havolasini kiriting.'
          : 'Введите корректную ссылку https://t.me/...',
        true
      );
      return;
    }
    const ts = new Date().toISOString();
    const existing = editingChId ? channels.find((c) => c.id === editingChId) : undefined;
    try {
      await saveMandatoryChannel({
        id: existing ? existing.id : makeId('ch'),
        title: chTitle.trim(),
        channelId: chId.trim(),
        username: chUsername.trim().replace(/^@/, ''),
        inviteUrl: chInviteUrl.trim(),
        channelType: chType,
        isEnabled: existing ? existing.isEnabled : true,
        sortOrder: Math.max(1, Number(chSortOrder) || channels.length + 1),
        createdAt: existing ? existing.createdAt : ts,
        updatedAt: ts,
      });
      resetChannelForm();
      await onRefreshAll();
      try {
        const headers = await authHeaders();
        const statsResp = await fetch('/api/telegram/channel-stats', { headers });
        if (statsResp.ok) setChannelStats((await statsResp.json()) as ChannelStatsResponse);
      } catch {
        // non-fatal stats refresh
      }
      onNotify(
        existing
          ? lang === 'uz'
            ? 'Kanal yangilandi.'
            : 'Канал обновлён.'
          : lang === 'uz'
          ? 'Kanal qoʻshildi.'
          : 'Канал добавлен.'
      );
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleVerifyBotInChannel = async (channel: MandatoryChannel) => {
    setCheckingChId(channel.id);
    try {
      const headers = await authHeaders();
      const resp = await fetch('/api/telegram/verify-channel', {
        method: 'POST',
        headers,
        body: JSON.stringify({ channelId: channel.channelId }),
      });
      const data = (await resp.json()) as ChannelDiagnostic;
      setChDiagnostics((prev) => ({
        ...prev,
        [channel.id]: {
          ...data,
          ok: Boolean(resp.ok && data.ok),
          checkedAt: data.checkedAt || new Date().toISOString(),
        },
      }));
      if (!resp.ok || !data.ok) {
        onNotify(data.error || t.common.error, true);
        return;
      }
      onNotify(
        data.isAdmin
          ? lang === 'uz'
            ? `Bot ushbu kanalda administrator (${data.status}).`
            : `Бот является администратором канала (${data.status}).`
          : lang === 'uz'
          ? `Bot statusi: ${data.status}. Administrator huquqini bering.`
          : `Статус бота: ${data.status}. Назначьте бота администратором.`,
        !data.isAdmin
      );
    } catch (err) {
      onNotify((err as Error).message, true);
    } finally {
      setCheckingChId(null);
    }
  };

  const handleSetBotUserPremium = async (
    telegramUserId: number,
    isPremium: boolean,
    durationDays = 30
  ) => {
    setUpdatingBotUserId(telegramUserId);
    try {
      const headers = await authHeaders();
      const resp = await fetch('/api/telegram/users/premium', {
        method: 'POST',
        headers,
        body: JSON.stringify({ telegramUserId, isPremium, durationDays }),
      });
      const data = (await resp.json()) as { ok?: boolean; user?: TelegramBotUserRow; error?: string };
      if (!resp.ok || !data.ok) {
        onNotify(data.error || t.common.error, true);
        return;
      }
      if (data.user) {
        setBotUsers((prev) =>
          prev.map((u) => (u.telegramUserId === telegramUserId ? { ...u, ...data.user } : u))
        );
      }
      onNotify(
        isPremium
          ? lang === 'uz'
            ? `Premium ${durationDays} kunga yoqildi.`
            : `Premium активирован на ${durationDays} дн.`
          : lang === 'uz'
          ? 'Premium bekor qilindi.'
          : 'Premium отменён.'
      );
    } catch (err) {
      onNotify((err as Error).message, true);
    } finally {
      setUpdatingBotUserId(null);
    }
  };

  const handleAddPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const ts = new Date().toISOString();
    try {
      await savePremiumPlan({
        id: makeId('pln'),
        nameUz: planNameUz.trim(),
        nameRu: planNameRu.trim(),
        descriptionUz: planDescUz.trim(),
        descriptionRu: planDescRu.trim(),
        priceUzs: Math.max(0, Number(planPrice) || 0),
        durationDays: Math.max(1, Number(planDays) || 30),
        isActive: true,
        createdAt: ts,
        updatedAt: ts,
      });
      setPlanNameUz('');
      setPlanNameRu('');
      setPlanDescUz('');
      setPlanDescRu('');
      await onRefreshAll();
      onNotify(lang === 'uz' ? 'Premium tarif yaratildi.' : 'Тариф Premium создан.');
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleVerifyPayment = async (pay: PaymentRecord, action: 'verified' | 'rejected') => {
    const plan = plans.find((p) => p.id === pay.planId);
    try {
      await verifyPaymentAndActivate(pay, user.uid, plan?.durationDays || 30, action);
      setPayments(await fetchAllPayments());
      setProfiles(await fetchAllProfiles());
      setSubs(await fetchAllSubscriptions());
      onNotify(
        action === 'verified'
          ? lang === 'uz'
            ? 'Toʻlov tasdiqlandi va Premium faollashtirildi.'
            : 'Оплата подтверждена, Premium активирован.'
          : lang === 'uz'
          ? 'Toʻlov rad etildi.'
          : 'Оплата отклонена.'
      );
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleAddAd = async (e: React.FormEvent) => {
    e.preventDefault();
    const ts = new Date().toISOString();
    try {
      await saveAd({
        id: makeId('ad'),
        titleUz: adTitleUz.trim(),
        titleRu: adTitleRu.trim(),
        bodyUz: adBodyUz.trim(),
        bodyRu: adBodyRu.trim(),
        imageUrl: adImg.trim(),
        buttonLabelUz: adBtnUz.trim(),
        buttonLabelRu: adBtnRu.trim(),
        targetUrl: adTargetUrl.trim(),
        isEnabled: true,
        impressionsCount: 0,
        clicksCount: 0,
        createdAt: ts,
        updatedAt: ts,
      });
      setAdTitleUz('');
      setAdTitleRu('');
      setAdBodyUz('');
      setAdBodyRu('');
      setAdImg('');
      setAdBtnUz('');
      setAdBtnRu('');
      setAdTargetUrl('');
      await onRefreshAll();
      onNotify(lang === 'uz' ? 'Reklama qoʻshildi.' : 'Реклама добавлена.');
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const targets = profiles
      .filter((p) => {
        if (!p.telegramId || !/^-?\d{5,20}$/.test(p.telegramId)) return false;
        if (bcAudience === 'premium') return p.isPremium;
        if (bcAudience === 'uz') return p.language === 'uz';
        if (bcAudience === 'ru') return p.language === 'ru';
        return true;
      })
      .map((p) => p.telegramId!);

    if (targets.length === 0) {
      onNotify(
        lang === 'uz'
          ? 'Tanlangan auditoriyada Telegram ID kiritilgan foydalanuvchilar topilmadi.'
          : 'В выбранной аудитории нет пользователей с указанным Telegram ID.',
        true
      );
      return;
    }

    setSendingBc(true);
    try {
      const headers = await authHeaders();
      const resp = await fetch('/api/telegram/broadcast', {
        method: 'POST',
        headers,
        body: JSON.stringify({ messageText: bcText, chatIds: targets }),
      });
      const data = (await resp.json()) as { ok?: boolean; sentCount?: number; failedCount?: number; error?: string };
      if (!resp.ok) {
        onNotify(data.error || t.common.error, true);
        return;
      }
      const record: BroadcastRecord = {
        id: makeId('bc'),
        title: bcTitle.trim(),
        messageText: bcText.trim(),
        targetAudience: bcAudience,
        sentCount: data.sentCount || 0,
        failedCount: data.failedCount || 0,
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
      };
      await saveBroadcastRecord(record);
      setBroadcasts(await fetchBroadcasts());
      setBcTitle('');
      setBcText('');
      onNotify(
        lang === 'uz'
          ? `Yuborildi: ${record.sentCount}, xatolik: ${record.failedCount}.`
          : `Отправлено: ${record.sentCount}, ошибок: ${record.failedCount}.`
      );
    } catch (err) {
      onNotify((err as Error).message, true);
    } finally {
      setSendingBc(false);
    }
  };

  const handleSetupWebhook = async () => {
    try {
      const headers = await authHeaders();
      const resp = await fetch('/api/telegram/webhook/setup', {
        method: 'POST',
        headers,
        body: JSON.stringify({ webhookUrl: webhookInput.trim() }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok) {
        onNotify(data.error || t.common.error, true);
        return;
      }
      onNotify(lang === 'uz' ? 'Webhook muvaffaqiyatli ulandi.' : 'Webhook успешно установлен.');
      const st = await fetch('/api/telegram/status', { headers });
      if (st.ok) setBotStatus((await st.json()) as BotStatusResponse);
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const totalViews = movies.reduce((acc, m) => acc + m.viewsCount, 0);
  const totalOpens = movies.reduce((acc, m) => acc + m.telegramOpensCount, 0);
  const totalSearches = movies.reduce((acc, m) => acc + m.searchHitsCount, 0);
  const premiumUsers = profiles.filter((p) => p.isPremium).length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const newUsersToday = profiles.filter((p) => p.createdAt.startsWith(todayStr)).length;

  const sidebarItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: t.admin.tabs.overview, icon: LayoutDashboard },
    { id: 'movies', label: t.admin.tabs.movies, icon: Film },
    { id: 'addMovie', label: t.admin.tabs.addMovie, icon: Plus },
    { id: 'categories', label: t.admin.tabs.categories, icon: FolderPlus },
    { id: 'channels', label: t.admin.tabs.channels, icon: Radio },
    { id: 'users', label: t.admin.tabs.users, icon: Users },
    { id: 'premium', label: t.admin.tabs.premium, icon: Crown },
    { id: 'ads', label: t.admin.tabs.ads, icon: Megaphone },
    { id: 'referrals', label: t.admin.tabs.referrals, icon: Send },
    { id: 'ratings', label: t.admin.tabs.ratings, icon: Star },
    { id: 'analytics', label: t.admin.tabs.analytics, icon: BarChart3 },
    { id: 'broadcast', label: t.admin.tabs.broadcast, icon: MessageSquare },
    { id: 'settings', label: t.admin.tabs.settings, icon: Settings },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6 pb-4 border-b border-[#26262F] flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#D4A84F] font-semibold">FILMPLAYX</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F7]">
            {t.admin.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            resetMovieForm();
            setTab('addMovie');
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.admin.tabs.addMovie}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#18181F] text-[#F5F5F7] border border-[#26262F]'
                      : 'text-[#9A9AA6] hover:text-[#F5F5F7] hover:bg-[#111115]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C81E2B]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 xl:col-span-10 min-w-0">
          {tab === 'overview' ? (
            <div className="space-y-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: t.admin.tabs.movies, val: movies.length },
                  { label: t.admin.tabs.users, val: profiles.length },
                  { label: 'Premium', val: premiumUsers },
                  { label: lang === 'uz' ? 'Bugungi yangilar' : 'Новых сегодня', val: newUsersToday },
                  { label: t.movie.viewsLabel, val: totalViews },
                  { label: t.movie.opensLabel, val: totalOpens },
                  { label: lang === 'uz' ? 'Qidiruvlar' : 'Поиски', val: totalSearches },
                  { label: t.admin.tabs.channels, val: channels.length },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl bg-[#111115] border border-[#26262F] p-5"
                  >
                    <div className="text-xs text-[#9A9AA6]">{kpi.label}</div>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F5F5F7] tabular-nums">
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-[#111115] border border-[#26262F] p-6 space-y-2">
                <h2 className="font-display text-xl font-semibold text-[#F5F5F7]">
                  Telegram Bot & Mini App
                </h2>
                <p className="text-sm text-[#9A9AA6]">
                  {botStatus?.configured
                    ? botStatus.bot
                      ? `@${botStatus.bot.username} (${botStatus.bot.first_name})`
                      : botStatus.botError || 'Token configured'
                    : lang === 'uz'
                    ? 'TELEGRAM_BOT_TOKEN server muhitida hali kiritilmagan.'
                    : 'TELEGRAM_BOT_TOKEN ещё не добавлен на сервере.'}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9A9AA6] font-mono">
                  {botStatus?.mode ? <span>Mode: {botStatus.mode}</span> : null}
                  {botStatus?.storageMode ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Storage: {botStatus.storageMode}</span>
                    </>
                  ) : null}
                  {typeof botStatus?.registeredBotUsers === 'number' ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {lang === 'uz' ? 'Bot foydalanuvchilari' : 'Пользователей бота'}:{' '}
                        {botStatus.registeredBotUsers}
                      </span>
                    </>
                  ) : null}
                </div>
                {botStatus?.webhook?.url ? (
                  <p className="font-mono text-xs text-[#D4A84F] break-all">
                    Webhook: {botStatus.webhook.url}
                  </p>
                ) : null}
                {botStatus?.webhookSecretNormalized ? (
                  <p className="text-xs text-[#D4A84F]">
                    {lang === 'uz'
                      ? 'TELEGRAM_WEBHOOK_SECRET Telegram talablariga avtomatik moslashtirilgan.'
                      : 'TELEGRAM_WEBHOOK_SECRET автоматически нормализован под формат Telegram.'}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {tab === 'movies' ? (
            <div className="space-y-4">
              {movies.length === 0 ? (
                <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10 text-center">
                  <p className="text-sm text-[#9A9AA6] mb-4">{t.movie.noMoviesTitle}</p>
                  <button
                    type="button"
                    onClick={() => setTab('addMovie')}
                    className="px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {t.movie.addFirstMovie}
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                      <tr>
                        <th className="py-3 px-4">{t.movie.codeLabel}</th>
                        <th className="py-3 px-4">Title</th>
                        <th className="py-3 px-4 text-right">{t.movie.yearLabel}</th>
                        <th className="py-3 px-4 text-right">{t.movie.viewsLabel}</th>
                        <th className="py-3 px-4 text-right">{t.movie.ratingLabel}</th>
                        <th className="py-3 px-4 text-right">{t.common.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#26262F]">
                      {movies.map((m) => (
                        <tr key={m.id} className="hover:bg-[#18181F]/60">
                          <td className="py-3 px-4 font-mono text-xs text-[#D4A84F]">{m.code}</td>
                          <td className="py-3 px-4 text-[#F5F5F7] max-w-[260px] truncate">
                            {lang === 'uz' ? m.titleUz : m.titleRu}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#9A9AA6]">
                            {m.releaseYear}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5F5F7]">
                            {m.viewsCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5F5F7]">
                            {m.averageRating.toFixed(1)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleEditMovie(m)}
                              className="text-xs text-[#D4A84F] hover:underline mr-3 cursor-pointer"
                            >
                              {t.common.edit}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteMovie(m.id)}
                              className="text-xs text-[#C81E2B] hover:underline cursor-pointer"
                            >
                              {t.common.delete}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}

          {tab === 'addMovie' ? (
            <form onSubmit={(e) => void handleSaveMovie(e)} className="space-y-6 max-w-4xl">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-[#F5F5F7]">
                  {editingMovieId
                    ? lang === 'uz'
                      ? 'Filmni tahrirlash'
                      : 'Редактирование фильма'
                    : t.admin.tabs.addMovie}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="px-3.5 py-2 border border-[#26262F] rounded-lg text-xs font-semibold text-[#F5F5F7] hover:border-[#D4A84F] cursor-pointer"
                >
                  {t.common.preview}
                </button>
              </div>

              {showPreview ? (
                <div className="rounded-xl bg-[#111115] border border-[#D4A84F]/40 p-5 flex gap-5">
                  <div className="w-28 aspect-[3/4] shrink-0 rounded-lg overflow-hidden">
                    <MoviePoster src={posterUrl} alt={titleUz || 'Preview'} code={movieCode} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-xs text-[#D4A84F]">{movieCode}</div>
                    <h3 className="font-display text-2xl text-[#F5F5F7] mt-1">
                      {titleUz || '—'} / {titleRu || '—'}
                    </h3>
                    <p className="mt-2 text-xs text-[#9A9AA6] line-clamp-3">
                      {lang === 'uz' ? descUz : descRu}
                    </p>
                    <p className="mt-3 font-mono text-[11px] text-[#9A9AA6] break-all">
                      {parsedLink ? parsedLink.normalizedUrl : 'Invalid Telegram post URL'}
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">
                    Telegram channel post URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={postUrl}
                    onChange={(e) => setPostUrl(e.target.value)}
                    placeholder="https://t.me/your_channel/123"
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                  />
                  {postUrl ? (
                    <p className={`mt-1 text-xs font-mono ${parsedLink ? 'text-emerald-400' : 'text-[#C81E2B]'}`}>
                      {parsedLink
                        ? `Channel: ${parsedLink.channelId} · Message ID: ${parsedLink.messageId}`
                        : lang === 'uz'
                        ? 'Format: https://t.me/kanal/123 yoki https://t.me/c/123456789/123'
                        : 'Формат: https://t.me/channel/123 или https://t.me/c/123456789/123'}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">Title (Oʻzbekcha) *</label>
                  <input
                    type="text"
                    required
                    value={titleUz}
                    onChange={(e) => setTitleUz(e.target.value)}
                    maxLength={180}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">Title (Русский) *</label>
                  <input
                    type="text"
                    required
                    value={titleRu}
                    onChange={(e) => setTitleRu(e.target.value)}
                    maxLength={180}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">Description (Oʻzbekcha) *</label>
                  <textarea
                    required
                    rows={4}
                    value={descUz}
                    onChange={(e) => setDescUz(e.target.value)}
                    maxLength={3000}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">Description (Русский) *</label>
                  <textarea
                    required
                    rows={4}
                    value={descRu}
                    onChange={(e) => setDescRu(e.target.value)}
                    maxLength={3000}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">{t.movie.codeLabel} *</label>
                  <input
                    type="text"
                    required
                    value={movieCode}
                    onChange={(e) => setMovieCode(e.target.value.toUpperCase())}
                    maxLength={32}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm font-mono text-[#D4A84F] focus:outline-none focus:border-[#D4A84F]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">
                    {lang === 'uz' ? 'Film posteri (yuklash yoki URL)' : 'Постер фильма (загрузка или URL)'}
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {posterUrl ? (
                      <div className="w-12 h-16 rounded-lg overflow-hidden border border-[#26262F] shrink-0 bg-[#08080A]">
                        <MoviePoster src={posterUrl} alt={titleUz || 'Poster'} code={movieCode} />
                      </div>
                    ) : null}
                    <input
                      type="text"
                      value={posterUrl}
                      onChange={(e) => setPosterUrl(e.target.value)}
                      placeholder="https://... / /api/posters/..."
                      maxLength={600}
                      className="flex-1 min-w-[200px] px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                    />
                    <label
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4A84F]/60 bg-[#18181F] hover:bg-[#26262F] text-[#D4A84F] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        uploadingPoster ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <Upload className="w-4 h-4" />
                      <span>
                        {uploadingPoster
                          ? lang === 'uz'
                            ? 'Yuklanmoqda...'
                            : 'Загрузка...'
                          : lang === 'uz'
                          ? 'Poster yuklash'
                          : 'Загрузить постер'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void handlePosterFileUpload(f);
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">{t.movie.yearLabel}</label>
                  <input
                    type="number"
                    min={1900}
                    max={2035}
                    value={releaseYear}
                    onChange={(e) => setReleaseYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">
                    {t.movie.durationLabel} (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1200}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">{t.movie.languageLabel}</label>
                  <input
                    type="text"
                    value={movieLang}
                    onChange={(e) => setMovieLang(e.target.value)}
                    maxLength={60}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">
                    {lang === 'uz' ? 'Sifat (Quality)' : 'Качество (Quality)'}
                  </label>
                  <input
                    type="text"
                    value={movieQuality}
                    onChange={(e) => setMovieQuality(e.target.value)}
                    placeholder="Full HD 1080p / 4K UHD / HD 720p"
                    maxLength={40}
                    className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                </div>

                {/* Categories selector */}
                <div className="md:col-span-2">
                  <label className="block text-xs text-[#9A9AA6] mb-2">{t.movie.genresLabel}</label>
                  {categories.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleSeedCategories()}
                      className="text-xs text-[#D4A84F] hover:underline cursor-pointer"
                    >
                      {lang === 'uz'
                        ? '14 ta standart kategoriyani yaratish'
                        : 'Создать 14 базовых категорий'}
                    </button>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => {
                        const selected = selectedCatIds.includes(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() =>
                              setSelectedCatIds((prev) =>
                                selected ? prev.filter((id) => id !== cat.id) : [...prev, cat.id].slice(0, 10)
                              )
                            }
                            className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#C81E2B] border-[#C81E2B] text-white'
                                : 'bg-[#111115] border-[#26262F] text-[#9A9AA6] hover:text-[#F5F5F7]'
                            }`}
                          >
                            {lang === 'uz' ? cat.nameUz : cat.nameRu}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2.5 text-sm text-[#F5F5F7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="accent-[#C81E2B]"
                  />
                  <span>{t.sections.featured}</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-[#F5F5F7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPremiumOnly}
                    onChange={(e) => setIsPremiumOnly(e.target.checked)}
                    className="accent-[#D4A84F]"
                  />
                  <span>{t.common.premiumOnly}</span>
                </label>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={savingMovie}
                  className="px-6 py-3 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {t.common.save}
                </button>
                {editingMovieId ? (
                  <button
                    type="button"
                    onClick={resetMovieForm}
                    className="px-4 py-3 text-sm text-[#9A9AA6] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}

          {tab === 'categories' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#F5F5F7]">
                  {t.admin.tabs.categories}
                </h2>
                <button
                  type="button"
                  onClick={() => void handleSeedCategories()}
                  className="px-4 py-2 bg-[#D4A84F] hover:bg-[#c19740] text-[#08080A] text-xs font-bold rounded-lg cursor-pointer"
                >
                  {lang === 'uz'
                    ? '14 ta standart kategoriyani qoʻshish'
                    : 'Добавить 14 базовых категорий'}
                </button>
              </div>

              <form onSubmit={(e) => void handleCreateCategory(e)} className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#111115] border border-[#26262F] p-4 rounded-xl">
                <input
                  type="text"
                  required
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="slug (e.g. action)"
                  className="px-3 py-2 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                />
                <input
                  type="text"
                  required
                  value={catNameUz}
                  onChange={(e) => setCatNameUz(e.target.value)}
                  placeholder="Nomi (UZ)"
                  className="px-3 py-2 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  required
                  value={catNameRu}
                  onChange={(e) => setCatNameRu(e.target.value)}
                  placeholder="Название (RU)"
                  className="px-3 py-2 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-[#9A9AA6] whitespace-nowrap cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catPremium}
                      onChange={(e) => setCatPremium(e.target.checked)}
                    />
                    Premium
                  </label>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-[#C81E2B] hover:bg-[#A81622] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {t.common.create}
                  </button>
                </div>
              </form>

              <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                    <tr>
                      <th className="py-3 px-4">Slug</th>
                      <th className="py-3 px-4">UZ</th>
                      <th className="py-3 px-4">RU</th>
                      <th className="py-3 px-4">Access</th>
                      <th className="py-3 px-4 text-right">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26262F]">
                    {categories.map((cat) => (
                      <tr key={cat.id}>
                        <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">{cat.slug}</td>
                        <td className="py-3 px-4 text-[#F5F5F7]">{cat.nameUz}</td>
                        <td className="py-3 px-4 text-[#F5F5F7]">{cat.nameRu}</td>
                        <td className="py-3 px-4 text-xs text-[#D4A84F]">
                          {cat.isPremiumOnly ? 'Premium' : t.common.freeAccess}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteCategory(cat.id);
                              await onRefreshAll();
                            }}
                            className="text-xs text-[#C81E2B] hover:underline cursor-pointer"
                          >
                            {t.common.delete}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {tab === 'channels' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="font-display text-2xl font-bold text-[#F5F5F7]">
                  {t.admin.tabs.channels}
                </h2>
                <p className="text-xs text-[#9A9AA6]">
                  {lang === 'uz'
                    ? 'Mini App ochilishi uchun bot barcha faol kanallarda administrator boʻlishi kerak.'
                    : 'Для работы проверки бот должен быть администратором во всех активных каналах.'}
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  {
                    label: lang === 'uz' ? 'Jami Telegram foydalanuvchilar' : 'Всего в Telegram',
                    val: channelStats?.totalUsers ?? botUsers.length,
                  },
                  {
                    label: lang === 'uz' ? 'Tasdiqlangan obunachilar' : 'Подписка подтверждена',
                    val: channelStats?.verifiedSubscribers ?? 0,
                  },
                  {
                    label: lang === 'uz' ? 'Kutilayotgan arizalar' : 'Ожидающие заявки',
                    val: channelStats?.pendingJoinRequests ?? 0,
                  },
                  {
                    label: lang === 'uz' ? 'Faol kanallar' : 'Активных каналов',
                    val:
                      channelStats?.enabledChannelsCount ??
                      channels.filter((c) => c.isEnabled).length,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl bg-[#111115] border border-[#26262F] p-4"
                  >
                    <div className="text-xs text-[#9A9AA6]">{kpi.label}</div>
                    <div className="mt-1.5 font-mono text-2xl font-semibold text-[#F5F5F7] tabular-nums">
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void handleAddChannel(e)} className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#111115] border border-[#26262F] p-5 rounded-xl">
                <input
                  type="text"
                  required
                  value={chTitle}
                  onChange={(e) => setChTitle(e.target.value)}
                  placeholder={lang === 'uz' ? 'Kanal nomi' : 'Название канала'}
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  required
                  value={chId}
                  onChange={(e) => setChId(e.target.value)}
                  placeholder="@channel yoki -1001234567890"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                />
                <input
                  type="text"
                  value={chUsername}
                  onChange={(e) => setChUsername(e.target.value)}
                  placeholder="username (optional)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={chInviteUrl}
                    onChange={(e) => setChInviteUrl(e.target.value)}
                    placeholder="https://t.me/kanal yoki https://t.me/+invite"
                    className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={chSortOrder}
                    onChange={(e) => setChSortOrder(e.target.value)}
                    aria-label={lang === 'uz' ? 'Tartib raqami' : 'Порядок'}
                    title={lang === 'uz' ? 'Tartib raqami' : 'Порядок'}
                    className="w-20 px-3 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7] tabular-nums"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-[#9A9AA6] mb-1.5">
                    {lang === 'uz' ? 'Kanal turi (obuna usuli)' : 'Тип канала (способ подписки)'}
                  </label>
                  <select
                    value={chType}
                    onChange={(e) => setChType(e.target.value as MandatoryChannelType)}
                    className="w-full sm:w-80 px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                  >
                    <option value="public">
                      {lang === 'uz' ? 'Ochiq kanal (Public link)' : 'Открытый канал (Public)'}
                    </option>
                    <option value="private">
                      {lang === 'uz' ? 'Yopiq kanal (Private invite link)' : 'Закрытый канал (Private invite)'}
                    </option>
                    <option value="join_request">
                      {lang === 'uz'
                        ? 'So‘rov orqali kanal (Join-request link)'
                        : 'Канал по заявке (Join request)'}
                    </option>
                  </select>
                  {chType === 'join_request' ? (
                    <p className="mt-1.5 text-xs text-[#D4A84F]/90">
                      {lang === 'uz'
                        ? 'Ariza yuborilgani obuna hisoblanmaydi — foydalanuvchi faqat administrator tasdiqlagandan keyin filmni ko‘ra oladi.'
                        : 'Отправленная заявка не считается подпиской — доступ откроется только после одобрения администратором.'}
                    </p>
                  ) : null}
                </div>
                <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {editingChId ? t.common.save : t.common.create}
                  </button>
                  {editingChId ? (
                    <button
                      type="button"
                      onClick={resetChannelForm}
                      className="px-4 py-2.5 border border-[#26262F] text-[#9A9AA6] hover:text-[#F5F5F7] text-sm font-medium rounded-lg cursor-pointer"
                    >
                      {t.common.cancel}
                    </button>
                  ) : null}
                </div>
              </form>

              <div className="divide-y divide-[#26262F] border border-[#26262F] rounded-xl bg-[#111115]">
                {channels.length === 0 ? (
                  <p className="p-6 text-sm text-[#9A9AA6]">
                    {lang === 'uz' ? 'Majburiy kanallar hali qoʻshilmagan.' : 'Обязательные каналы пока не добавлены.'}
                  </p>
                ) : (
                  channels.map((ch) => {
                    const diag = chDiagnostics[ch.id];
                    return (
                      <div key={ch.id} className="p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#F5F5F7]">
                              <span>{ch.title}</span>
                              <span className="text-xs font-mono font-normal text-[#9A9AA6]">
                                #{ch.sortOrder ?? 1}
                              </span>
                              <span
                                className={`text-xs font-normal ${
                                  ch.isEnabled ? 'text-[#2DD4BF]' : 'text-[#9A9AA6]'
                                }`}
                              >
                                · {ch.isEnabled ? t.common.enabled : t.common.disabled}
                              </span>
                              <span className="text-xs font-normal text-[#D4A84F]">
                                ·{' '}
                                {ch.channelType === 'join_request'
                                  ? lang === 'uz'
                                    ? 'So‘rovli kanal'
                                    : 'По заявке'
                                  : ch.channelType === 'private'
                                  ? lang === 'uz'
                                    ? 'Yopiq'
                                    : 'Закрытый'
                                  : lang === 'uz'
                                  ? 'Ochiq'
                                  : 'Открытый'}
                              </span>
                            </div>
                            <div className="text-xs font-mono text-[#9A9AA6] mt-0.5 break-all">
                              {ch.channelId}
                              {ch.username ? ` · @${ch.username.replace(/^@/, '')}` : ''} · {ch.inviteUrl}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <button
                              type="button"
                              disabled={checkingChId === ch.id}
                              onClick={() => void handleVerifyBotInChannel(ch)}
                              className="text-[#D4A84F] hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              {checkingChId === ch.id
                                ? t.common.loading
                                : lang === 'uz'
                                ? 'Tekshirish'
                                : 'Проверить'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditChannel(ch)}
                              className="text-[#F5F5F7] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              {t.common.edit}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await saveMandatoryChannel({
                                  ...ch,
                                  isEnabled: !ch.isEnabled,
                                  updatedAt: new Date().toISOString(),
                                });
                                await onRefreshAll();
                                try {
                                  const headers = await authHeaders();
                                  const statsResp = await fetch('/api/telegram/channel-stats', { headers });
                                  if (statsResp.ok) setChannelStats((await statsResp.json()) as ChannelStatsResponse);
                                } catch {
                                  // ignore stats refresh error
                                }
                              }}
                              className="text-[#9A9AA6] hover:text-[#F5F5F7] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              {ch.isEnabled
                                ? lang === 'uz'
                                  ? 'Oʻchirish'
                                  : 'Выключить'
                                : lang === 'uz'
                                ? 'Yoqish'
                                : 'Включить'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteMandatoryChannel(ch.id);
                                if (editingChId === ch.id) resetChannelForm();
                                await onRefreshAll();
                              }}
                              className="text-[#C81E2B] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              {t.common.delete}
                            </button>
                          </div>
                        </div>

                        {diag ? (
                          <div
                            className={`rounded-lg border px-3 py-2 text-xs font-mono flex flex-wrap items-center gap-x-3 gap-y-1 ${
                              diag.ok && diag.isAdmin
                                ? 'bg-[#0C1D1A] border-[#2DD4BF]/40 text-[#99F6E4]'
                                : 'bg-[#211014] border-[#C81E2B]/50 text-[#FCA5A5]'
                            }`}
                          >
                            {diag.ok ? (
                              <>
                                <span>
                                  {diag.isAdmin
                                    ? lang === 'uz'
                                      ? 'Bot admin: HA'
                                      : 'Бот админ: ДА'
                                    : lang === 'uz'
                                    ? 'Bot admin: YOʻQ'
                                    : 'Бот админ: НЕТ'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>Status: {diag.status}</span>
                                {diag.chatTitle ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{diag.chatTitle}</span>
                                  </>
                                ) : null}
                                {typeof diag.memberCount === 'number' ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      {diag.memberCount}{' '}
                                      {lang === 'uz' ? 'obunachi' : 'уч.'}
                                    </span>
                                  </>
                                ) : null}
                                {diag.checkedAt ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      {new Date(diag.checkedAt).toLocaleTimeString()}
                                    </span>
                                  </>
                                ) : null}
                              </>
                            ) : (
                              <span>{diag.error || t.common.error}</span>
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}

          {tab === 'users' ? (
            <div className="space-y-8">
              <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
                <div className="px-4 py-3 border-b border-[#26262F] text-sm font-semibold text-[#F5F5F7]">
                  {lang === 'uz' ? 'Web foydalanuvchilar' : 'Веб-пользователи'} ({profiles.length})
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                    <tr>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Telegram ID</th>
                      <th className="py-3 px-4">Lang</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Refs</th>
                      <th className="py-3 px-4 text-right">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26262F]">
                    {profiles.map((p) => (
                      <tr key={p.uid}>
                        <td className="py-3 px-4">
                          <div className="text-[#F5F5F7] font-medium">{p.displayName}</div>
                          <div className="text-xs text-[#9A9AA6]">{p.email || p.username}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">
                          {p.telegramId || '—'}
                        </td>
                        <td className="py-3 px-4 uppercase text-xs text-[#9A9AA6]">{p.language}</td>
                        <td className="py-3 px-4 text-xs text-[#D4A84F]">
                          {p.isPremium ? 'Premium' : t.common.freeAccess}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5F5F7]">
                          {p.referralCount}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {p.isPremium ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await cancelUserPremium(p.uid);
                                setProfiles(await fetchAllProfiles());
                              }}
                              className="text-xs text-[#C81E2B] hover:underline cursor-pointer"
                            >
                              {t.common.cancel} Premium
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                await activateUserPremium(p.uid, 'manual', 30, user.uid);
                                setProfiles(await fetchAllProfiles());
                              }}
                              className="text-xs text-[#D4A84F] hover:underline cursor-pointer"
                            >
                              +30d Premium
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
                <div className="px-4 py-3 border-b border-[#26262F] text-sm font-semibold text-[#F5F5F7]">
                  {lang === 'uz'
                    ? 'Telegram Mini App / Bot foydalanuvchilari'
                    : 'Пользователи Telegram Mini App / бота'}{' '}
                  ({botUsers.length})
                </div>
                {botUsers.length === 0 ? (
                  <p className="p-6 text-sm text-[#9A9AA6]">
                    {lang === 'uz'
                      ? 'Hozircha bot orqali roʻyxatdan oʻtgan foydalanuvchi yoʻq.'
                      : 'Пока нет зарегистрированных пользователей бота.'}
                  </p>
                ) : (
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                      <tr>
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Telegram ID</th>
                        <th className="py-3 px-4">Lang</th>
                        <th className="py-3 px-4">
                          {lang === 'uz' ? 'Obuna' : 'Подписка'}
                        </th>
                        <th className="py-3 px-4">Premium</th>
                        <th className="py-3 px-4 text-right">{t.common.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#26262F]">
                      {botUsers.map((bu) => {
                        const premiumActive = Boolean(
                          bu.isPremium &&
                            (!bu.premiumUntil || new Date(bu.premiumUntil).getTime() > Date.now())
                        );
                        return (
                          <tr key={bu.telegramUserId}>
                            <td className="py-3 px-4">
                              <div className="text-[#F5F5F7] font-medium">
                                {[bu.firstName, bu.lastName].filter(Boolean).join(' ') || 'User'}
                              </div>
                              <div className="text-xs text-[#9A9AA6]">
                                {bu.username ? `@${bu.username}` : '—'}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">
                              {bu.telegramUserId}
                            </td>
                            <td className="py-3 px-4 uppercase text-xs text-[#9A9AA6]">
                              {bu.language}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <span
                                className={
                                  bu.subscriptionVerified ? 'text-[#2DD4BF]' : 'text-[#9A9AA6]'
                                }
                              >
                                {bu.subscriptionVerified
                                  ? lang === 'uz'
                                    ? 'Tasdiqlangan'
                                    : 'Подтверждена'
                                  : lang === 'uz'
                                  ? 'Kutilmoqda'
                                  : 'Не подтверждена'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#D4A84F]">
                              {premiumActive ? (
                                <span>
                                  Premium
                                  {bu.premiumUntil
                                    ? ` · ${new Date(bu.premiumUntil).toLocaleDateString()}`
                                    : ''}
                                </span>
                              ) : (
                                <span className="text-[#9A9AA6]">{t.common.freeAccess}</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {premiumActive ? (
                                <button
                                  type="button"
                                  disabled={updatingBotUserId === bu.telegramUserId}
                                  onClick={() =>
                                    void handleSetBotUserPremium(bu.telegramUserId, false)
                                  }
                                  className="text-xs text-[#C81E2B] hover:underline cursor-pointer disabled:opacity-50"
                                >
                                  {t.common.cancel} Premium
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={updatingBotUserId === bu.telegramUserId}
                                  onClick={() =>
                                    void handleSetBotUserPremium(bu.telegramUserId, true, 30)
                                  }
                                  className="text-xs text-[#D4A84F] hover:underline cursor-pointer disabled:opacity-50"
                                >
                                  +30d Premium
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : null}

          {tab === 'premium' ? (
            <div className="space-y-8">
              <form onSubmit={(e) => void handleAddPlan(e)} className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#111115] border border-[#26262F] p-5 rounded-xl">
                <input
                  type="text"
                  required
                  value={planNameUz}
                  onChange={(e) => setPlanNameUz(e.target.value)}
                  placeholder="Tarif nomi (UZ)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  required
                  value={planNameRu}
                  onChange={(e) => setPlanNameRu(e.target.value)}
                  placeholder="Название тарифа (RU)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    required
                    min={0}
                    value={planPrice}
                    onChange={(e) => setPlanPrice(e.target.value)}
                    placeholder="UZS"
                    className="w-1/2 px-3 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={planDays}
                    onChange={(e) => setPlanDays(e.target.value)}
                    placeholder="Days"
                    className="w-1/2 px-3 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                </div>
                <input
                  type="text"
                  value={planDescUz}
                  onChange={(e) => setPlanDescUz(e.target.value)}
                  placeholder="Tavsif (UZ)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  value={planDescRu}
                  onChange={(e) => setPlanDescRu(e.target.value)}
                  placeholder="Описание (RU)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#D4A84F] hover:bg-[#c19740] text-[#08080A] text-sm font-bold rounded-lg cursor-pointer"
                >
                  {t.common.create}
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {plans.map((p) => (
                  <div key={p.id} className="rounded-xl bg-[#111115] border border-[#26262F] p-5">
                    <div className="font-display text-xl text-[#F5F5F7]">
                      {lang === 'uz' ? p.nameUz : p.nameRu}
                    </div>
                    <div className="mt-1 font-mono text-sm text-[#D4A84F] tabular-nums">
                      {p.priceUzs.toLocaleString()} {t.premium.uzs} · {p.durationDays} {t.premium.days}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deletePremiumPlan(p.id);
                        await onRefreshAll();
                      }}
                      className="mt-4 text-xs text-[#C81E2B] hover:underline cursor-pointer"
                    >
                      {t.common.delete}
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="font-display text-xl font-semibold text-[#F5F5F7] mb-3">
                  {lang === 'uz' ? 'Toʻlov soʻrovlari' : 'Заявки на оплату'} ({payments.length}) ·{' '}
                  {lang === 'uz' ? 'Obunalar' : 'Подписки'} ({subs.length})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                      <tr>
                        <th className="py-3 px-4">User ID</th>
                        <th className="py-3 px-4">Method / Note</th>
                        <th className="py-3 px-4 text-right">UZS</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">{t.common.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#26262F]">
                      {payments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">{pay.userId.slice(0, 10)}</td>
                          <td className="py-3 px-4 text-[#F5F5F7]">
                            {pay.method} · <span className="text-xs text-[#9A9AA6]">{pay.referenceNote}</span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5F5F7]">
                            {pay.amountUzs.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#D4A84F]">{pay.status}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {pay.status === 'pending' ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleVerifyPayment(pay, 'verified')}
                                  className="text-emerald-400 hover:underline inline-flex items-center gap-1 text-xs cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {t.common.confirm}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleVerifyPayment(pay, 'rejected')}
                                  className="text-[#C81E2B] hover:underline inline-flex items-center gap-1 text-xs cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  {t.common.cancel}
                                </button>
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'ads' ? (
            <div className="space-y-6">
              <form onSubmit={(e) => void handleAddAd(e)} className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#111115] border border-[#26262F] p-5 rounded-xl">
                <input
                  type="text"
                  required
                  value={adTitleUz}
                  onChange={(e) => setAdTitleUz(e.target.value)}
                  placeholder="Sarlavha (UZ)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  required
                  value={adTitleRu}
                  onChange={(e) => setAdTitleRu(e.target.value)}
                  placeholder="Заголовок (RU)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  value={adBodyUz}
                  onChange={(e) => setAdBodyUz(e.target.value)}
                  placeholder="Matn (UZ)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  value={adBodyRu}
                  onChange={(e) => setAdBodyRu(e.target.value)}
                  placeholder="Текст (RU)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  value={adImg}
                  onChange={(e) => setAdImg(e.target.value)}
                  placeholder="Image URL (optional)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="url"
                  value={adTargetUrl}
                  onChange={(e) => setAdTargetUrl(e.target.value)}
                  placeholder="Target URL (https://...)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                />
                <input
                  type="text"
                  value={adBtnUz}
                  onChange={(e) => setAdBtnUz(e.target.value)}
                  placeholder="Tugma matni (UZ)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <input
                  type="text"
                  value={adBtnRu}
                  onChange={(e) => setAdBtnRu(e.target.value)}
                  placeholder="Текст кнопки (RU)"
                  className="px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <button
                  type="submit"
                  className="md:col-span-2 w-fit px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {t.common.create}
                </button>
              </form>

              <div className="divide-y divide-[#26262F] border border-[#26262F] rounded-xl bg-[#111115]">
                {ads.map((ad) => (
                  <div key={ad.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-[#F5F5F7]">
                        {lang === 'uz' ? ad.titleUz : ad.titleRu}
                      </div>
                      <div className="text-xs font-mono text-[#9A9AA6] tabular-nums mt-0.5">
                        Impressions: {ad.impressionsCount} · Clicks: {ad.clicksCount}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={async () => {
                          await saveAd({ ...ad, isEnabled: !ad.isEnabled });
                          await onRefreshAll();
                        }}
                        className="text-[#D4A84F] hover:underline cursor-pointer"
                      >
                        {ad.isEnabled ? t.common.enabled : t.common.disabled}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAd(ad.id);
                          await onRefreshAll();
                        }}
                        className="text-[#C81E2B] hover:underline cursor-pointer"
                      >
                        {t.common.delete}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {tab === 'referrals' ? (
            <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                  <tr>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Referrer</th>
                    <th className="py-3 px-4">Referred</th>
                    <th className="py-3 px-4">Reward</th>
                    <th className="py-3 px-4 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26262F]">
                  {referrals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 px-4 text-center text-[#9A9AA6]">
                        {t.top.noData}
                      </td>
                    </tr>
                  ) : (
                    referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4 font-mono text-xs text-[#D4A84F]">{r.referralCode}</td>
                        <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">{r.referrerUid.slice(0, 10)}</td>
                        <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">{r.referredUid.slice(0, 10)}</td>
                        <td className="py-3 px-4 text-xs">{r.rewardGranted ? 'Granted' : 'Pending'}</td>
                        <td className="py-3 px-4 text-right">
                          {!r.rewardGranted ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await grantReferralReward(r, r.referrerUid, settings.referralRewardDays);
                                setReferrals(await fetchReferrals());
                              }}
                              className="text-xs text-[#D4A84F] hover:underline cursor-pointer"
                            >
                              Grant +{settings.referralRewardDays}d
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'ratings' ? (
            <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                  <tr>
                    <th className="py-3 px-4">Movie</th>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4 text-right">Stars</th>
                    <th className="py-3 px-4 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26262F]">
                  {ratings.map((r) => {
                    const mv = movies.find((m) => m.id === r.movieId);
                    return (
                      <tr key={r.id}>
                        <td className="py-3 px-4 text-[#F5F5F7]">
                          {mv ? `${mv.code} · ${lang === 'uz' ? mv.titleUz : mv.titleRu}` : r.movieId}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">{r.userId.slice(0, 10)}</td>
                        <td className="py-3 px-4 text-right font-mono text-[#D4A84F] tabular-nums">{r.stars}/5</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteRatingAdmin(r, mv);
                              await onRefreshAll();
                            }}
                            className="inline-flex items-center gap-1 text-xs text-[#C81E2B] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {t.common.delete}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'analytics' ? (
            <div className="space-y-6">
              <div className="rounded-xl bg-[#111115] border border-[#26262F] p-6">
                <h2 className="font-display text-2xl font-semibold text-[#F5F5F7] mb-1">
                  {t.admin.tabs.analytics}
                </h2>
                <p className="text-xs text-[#9A9AA6] mb-6 tabular-nums">
                  Events logged: {events.length} · Ads impressions:{' '}
                  {ads.reduce((a, b) => a + b.impressionsCount, 0)} · Ads clicks:{' '}
                  {ads.reduce((a, b) => a + b.clicksCount, 0)}
                </p>
                <div className="h-[320px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#26262F" />
                      <XAxis dataKey="name" stroke="#9A9AA6" fontSize={12} />
                      <YAxis stroke="#9A9AA6" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111115',
                          borderColor: '#26262F',
                          color: '#F5F5F7',
                        }}
                      />
                      <Bar dataKey="views" fill="#D4A84F" name={t.movie.viewsLabel} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="opens" fill="#C81E2B" name={t.movie.opensLabel} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'broadcast' ? (
            <div className="space-y-6">
              <form onSubmit={(e) => void handleBroadcast(e)} className="space-y-4 bg-[#111115] border border-[#26262F] p-6 rounded-xl max-w-2xl">
                <h2 className="font-display text-2xl font-semibold text-[#F5F5F7]">
                  {t.admin.tabs.broadcast}
                </h2>
                <input
                  type="text"
                  required
                  value={bcTitle}
                  onChange={(e) => setBcTitle(e.target.value)}
                  placeholder="Campaign title"
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <select
                  value={bcAudience}
                  onChange={(e) => setBcAudience(e.target.value as 'all' | 'premium' | 'uz' | 'ru')}
                  className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                >
                  <option value="all">All linked Telegram users</option>
                  <option value="premium">Premium users only</option>
                  <option value="uz">Uzbek users</option>
                  <option value="ru">Russian users</option>
                </select>
                <textarea
                  required
                  rows={5}
                  value={bcText}
                  onChange={(e) => setBcText(e.target.value)}
                  placeholder="Telegram message text..."
                  maxLength={3500}
                  className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7]"
                />
                <button
                  type="submit"
                  disabled={sendingBc}
                  className="px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {lang === 'uz' ? 'Xabarni yuborish' : 'Отправить рассылку'}
                </button>
              </form>

              <div className="divide-y divide-[#26262F] border border-[#26262F] rounded-xl bg-[#111115]">
                {broadcasts.map((b) => (
                  <div key={b.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-[#F5F5F7]">{b.title}</div>
                      <div className="text-xs text-[#9A9AA6] mt-0.5 line-clamp-1">{b.messageText}</div>
                    </div>
                    <div className="text-xs font-mono text-[#D4A84F] tabular-nums whitespace-nowrap">
                      {b.sentCount} ok / {b.failedCount} fail
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {tab === 'settings' ? (
            <div className="space-y-8 max-w-2xl">
              <div className="rounded-xl bg-[#111115] border border-[#26262F] p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#F5F5F7]">
                  {t.admin.tabs.settings}
                </h2>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1">Bot username</label>
                  <input
                    type="text"
                    value={cfg.botUsername || ''}
                    onChange={(e) => setCfg({ ...cfg, botUsername: e.target.value })}
                    placeholder="playxkino_bot"
                    className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A9AA6] mb-1">Primary movie channel URL</label>
                  <input
                    type="text"
                    value={cfg.primaryMovieChannelUrl || ''}
                    onChange={(e) => setCfg({ ...cfg, primaryMovieChannelUrl: e.target.value })}
                    placeholder="https://t.me/your_channel"
                    className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#9A9AA6] mb-1">Referral days</label>
                    <input
                      type="number"
                      min={0}
                      max={365}
                      value={cfg.referralRewardDays}
                      onChange={(e) => setCfg({ ...cfg, referralRewardDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9A9AA6] mb-1">Free fav limit</label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={cfg.freeFavoritesLimit}
                      onChange={(e) => setCfg({ ...cfg, freeFavoritesLimit: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9A9AA6] mb-1">Premium fav limit</label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={cfg.premiumFavoritesLimit}
                      onChange={(e) => setCfg({ ...cfg, premiumFavoritesLimit: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2.5 text-sm text-[#F5F5F7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.hideAdsForPremium}
                    onChange={(e) => setCfg({ ...cfg, hideAdsForPremium: e.target.checked })}
                    className="accent-[#D4A84F]"
                  />
                  <span>
                    {lang === 'uz'
                      ? 'Premium foydalanuvchilarga reklamalarni yashirish'
                      : 'Скрывать рекламу для пользователей Premium'}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    await saveSystemSettings(cfg);
                    await onRefreshAll();
                    onNotify(lang === 'uz' ? 'Sozlamalar saqlandi.' : 'Настройки сохранены.');
                  }}
                  className="px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {t.common.save}
                </button>
              </div>

              <div className="rounded-xl bg-[#111115] border border-[#26262F] p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#F5F5F7]">
                  Telegram Webhook
                </h3>
                <input
                  type="url"
                  value={webhookInput}
                  onChange={(e) => setWebhookInput(e.target.value)}
                  placeholder="https://your-domain.com/api/telegram/webhook"
                  className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7]"
                />
                <button
                  type="button"
                  onClick={() => void handleSetupWebhook()}
                  className="px-5 py-2.5 bg-[#D4A84F] hover:bg-[#c19740] text-[#08080A] text-sm font-bold rounded-lg cursor-pointer"
                >
                  {lang === 'uz' ? 'Webhookni sozlash' : 'Установить webhook'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
