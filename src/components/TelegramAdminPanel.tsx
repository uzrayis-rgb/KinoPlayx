import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Film,
  FolderPlus,
  Loader2,
  Pencil,
  Radio,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  AppLanguage,
  Category,
  MandatoryChannel,
  MandatoryChannelType,
  Movie,
} from '../lib/types';
import { generateMovieCode } from '../lib/types';
import { getTelegramInitData, hapticImpact, hapticNotify } from '../lib/telegramWebApp';
import { FilmplayxLogo } from './FilmplayxLogo';
import { MoviePoster } from './MoviePoster';

interface TelegramAdminPanelProps {
  lang: AppLanguage;
  onBack: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

interface AdminOverviewStats {
  moviesCount: number;
  categoriesCount: number;
  enabledChannelsCount: number;
  totalChannelsCount: number;
  registeredUsersCount: number;
  pendingJoinRequests: number;
  botMode: string;
  botUsername: string;
  storageMode: string;
  firestoreAdminReady: boolean;
  webhookUrl: string;
  webhookPendingUpdates: number;
  webhookLastError: string;
}

interface ChannelCheckResult {
  ok: boolean;
  status?: string;
  isAdmin?: boolean;
  chatTitle?: string;
  memberCount?: number | null;
  error?: string;
}

type PanelTab = 'movies' | 'channels' | 'categories';

const EMPTY_MOVIE = {
  id: '',
  code: '',
  titleUz: '',
  titleRu: '',
  descriptionUz: '',
  descriptionRu: '',
  releaseYear: String(new Date().getFullYear()),
  durationMinutes: '110',
  language: "O'zbekcha",
  quality: 'Full HD 1080p',
  posterUrl: '',
  telegramPostUrl: '',
  categoryIds: [] as string[],
};

const EMPTY_CHANNEL = {
  id: '',
  title: '',
  channelId: '',
  inviteUrl: '',
  channelType: 'public' as MandatoryChannelType,
  isEnabled: true,
  sortOrder: '1',
};

const EMPTY_CATEGORY = {
  id: '',
  slug: '',
  nameUz: '',
  nameRu: '',
  sortOrder: '10',
};

export function TelegramAdminPanel({ lang, onBack, onNotify }: TelegramAdminPanelProps) {
  const isUz = lang === 'uz';
  const [tab, setTab] = useState<PanelTab>('movies');
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [movies, setMovies] = useState<Movie[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [channels, setChannels] = useState<MandatoryChannel[]>([]);
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);

  const [movieForm, setMovieForm] = useState(EMPTY_MOVIE);
  const [savingMovie, setSavingMovie] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [confirmDeleteMovieId, setConfirmDeleteMovieId] = useState<string | null>(null);

  const [channelForm, setChannelForm] = useState(EMPTY_CHANNEL);
  const [savingChannel, setSavingChannel] = useState(false);
  const [confirmDeleteChannelId, setConfirmDeleteChannelId] = useState<string | null>(null);
  const [verifyingChannelId, setVerifyingChannelId] = useState<string | null>(null);
  const [channelChecks, setChannelChecks] = useState<Record<string, ChannelCheckResult>>({});

  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY);
  const [savingCategory, setSavingCategory] = useState(false);
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  const postAdmin = useCallback(async <T,>(path: string, body: Record<string, unknown>) => {
    const initData = getTelegramInitData();
    const resp = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, initData }),
    });
    const data = (await resp.json()) as T & { ok?: boolean; error?: string };
    return { status: resp.status, ok: resp.ok && Boolean(data.ok), data };
  }, []);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setDenied(false);
    try {
      const res = await postAdmin<{
        movies?: Movie[];
        categories?: Category[];
        channels?: MandatoryChannel[];
        stats?: AdminOverviewStats;
      }>('/api/miniapp/admin/overview', {});

      if (res.status === 403) {
        setDenied(true);
        return;
      }
      if (!res.ok) {
        setLoadError(
          res.data.error ||
            (isUz ? 'Maʼlumotlarni yuklab boʻlmadi.' : 'Не удалось загрузить данные.')
        );
        return;
      }
      setMovies(res.data.movies || []);
      setCategories(res.data.categories || []);
      setChannels(res.data.channels || []);
      setStats(res.data.stats || null);
      setMovieForm((prev) =>
        prev.code
          ? prev
          : {
              ...prev,
              code: generateMovieCode(new Set((res.data.movies || []).map((m) => m.code))),
            }
      );
    } catch {
      setLoadError(isUz ? 'Tarmoq xatoligi.' : 'Ошибка сети.');
    } finally {
      setLoading(false);
    }
  }, [isUz, postAdmin]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const handlePosterFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1_500_000) {
      onNotify(isUz ? 'Rasm hajmi 1.5 MB dan kichik boʻlishi kerak.' : 'Размер файла до 1.5 МБ.', true);
      return;
    }
    setUploadingPoster(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('File read error'));
        reader.readAsDataURL(file);
      });
      const res = await postAdmin<{ url?: string }>('/api/admin/upload-poster', { dataUrl });
      if (res.status === 403) {
        setDenied(true);
        return;
      }
      if (!res.ok || !res.data.url) {
        onNotify(res.data.error || (isUz ? 'Poster yuklanmadi.' : 'Не удалось загрузить постер.'), true);
        return;
      }
      setMovieForm((prev) => ({ ...prev, posterUrl: res.data.url || '' }));
      hapticNotify('success');
      onNotify(isUz ? 'Poster yuklandi.' : 'Постер загружен.');
    } catch {
      onNotify(isUz ? 'Poster yuklashda xatolik.' : 'Ошибка загрузки постера.', true);
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleSaveMovie = async (e: FormEvent) => {
    e.preventDefault();
    setSavingMovie(true);
    try {
      const res = await postAdmin<{ movie?: Movie }>('/api/miniapp/admin/movies/save', {
        id: movieForm.id || undefined,
        code: movieForm.code.trim().toUpperCase(),
        titleUz: movieForm.titleUz.trim(),
        titleRu: movieForm.titleRu.trim() || movieForm.titleUz.trim(),
        descriptionUz: movieForm.descriptionUz.trim(),
        descriptionRu: movieForm.descriptionRu.trim() || movieForm.descriptionUz.trim(),
        releaseYear: Number(movieForm.releaseYear),
        durationMinutes: Number(movieForm.durationMinutes) || 100,
        language: movieForm.language.trim() || "O'zbekcha",
        quality: movieForm.quality.trim(),
        posterUrl: movieForm.posterUrl.trim(),
        telegramPostUrl: movieForm.telegramPostUrl.trim(),
        categoryIds: movieForm.categoryIds,
      });
      if (res.status === 403) {
        setDenied(true);
        return;
      }
      if (!res.ok) {
        hapticNotify('error');
        onNotify(res.data.error || (isUz ? 'Film saqlanmadi.' : 'Фильм не сохранён.'), true);
        return;
      }
      hapticNotify('success');
      onNotify(isUz ? 'Film muvaffaqiyatli saqlandi!' : 'Фильм сохранён!');
      const nextCodes = new Set(movies.map((m) => m.code));
      if (res.data.movie?.code) nextCodes.add(res.data.movie.code);
      setMovieForm({ ...EMPTY_MOVIE, code: generateMovieCode(nextCodes) });
      await fetchOverview();
    } finally {
      setSavingMovie(false);
    }
  };

  const handleDeleteMovie = async (id: string) => {
    const res = await postAdmin('/api/miniapp/admin/movies/delete', { id });
    if (res.status === 403) {
      setDenied(true);
      return;
    }
    if (!res.ok) {
      onNotify(res.data.error || (isUz ? 'Oʻchirib boʻlmadi.' : 'Не удалось удалить.'), true);
      return;
    }
    hapticNotify('success');
    setConfirmDeleteMovieId(null);
    onNotify(isUz ? 'Film oʻchirildi.' : 'Фильм удалён.');
    await fetchOverview();
  };

  const handleSaveChannel = async (e: FormEvent) => {
    e.preventDefault();
    setSavingChannel(true);
    try {
      const res = await postAdmin('/api/miniapp/admin/channels/save', {
        id: channelForm.id || undefined,
        title: channelForm.title.trim(),
        channelId: channelForm.channelId.trim(),
        inviteUrl: channelForm.inviteUrl.trim(),
        channelType: channelForm.channelType,
        isEnabled: channelForm.isEnabled,
        sortOrder: Number(channelForm.sortOrder) || 1,
      });
      if (res.status === 403) {
        setDenied(true);
        return;
      }
      if (!res.ok) {
        hapticNotify('error');
        onNotify(res.data.error || (isUz ? 'Kanal saqlanmadi.' : 'Канал не сохранён.'), true);
        return;
      }
      hapticNotify('success');
      onNotify(isUz ? 'Kanal saqlandi!' : 'Канал сохранён!');
      setChannelForm({ ...EMPTY_CHANNEL, sortOrder: String(channels.length + 2) });
      await fetchOverview();
    } finally {
      setSavingChannel(false);
    }
  };

  const handleToggleChannel = async (ch: MandatoryChannel) => {
    const res = await postAdmin('/api/miniapp/admin/channels/toggle', {
      id: ch.id,
      isEnabled: !ch.isEnabled,
    });
    if (res.status === 403) {
      setDenied(true);
      return;
    }
    if (!res.ok) {
      onNotify(res.data.error || (isUz ? 'Yangilab boʻlmadi.' : 'Не удалось обновить.'), true);
      return;
    }
    hapticImpact('light');
    await fetchOverview();
  };

  const handleDeleteChannel = async (id: string) => {
    const res = await postAdmin('/api/miniapp/admin/channels/delete', { id });
    if (res.status === 403) {
      setDenied(true);
      return;
    }
    if (!res.ok) {
      onNotify(res.data.error || (isUz ? 'Oʻchirib boʻlmadi.' : 'Не удалось удалить.'), true);
      return;
    }
    hapticNotify('success');
    setConfirmDeleteChannelId(null);
    onNotify(isUz ? 'Kanal oʻchirildi.' : 'Канал удалён.');
    await fetchOverview();
  };

  const handleVerifyChannel = async (ch: MandatoryChannel) => {
    setVerifyingChannelId(ch.id);
    try {
      const res = await postAdmin<ChannelCheckResult>('/api/miniapp/admin/channels/verify', {
        channelId: ch.channelId,
      });
      setChannelChecks((prev) => ({
        ...prev,
        [ch.id]: res.ok
          ? res.data
          : { ok: false, error: res.data.error || 'Verification failed' },
      }));
      hapticNotify(res.ok && res.data.isAdmin ? 'success' : 'warning');
    } finally {
      setVerifyingChannelId(null);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCategory(true);
    try {
      const slug = categoryForm.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const res = await postAdmin('/api/miniapp/admin/categories/save', {
        id: categoryForm.id || undefined,
        slug,
        nameUz: categoryForm.nameUz.trim(),
        nameRu: categoryForm.nameRu.trim() || categoryForm.nameUz.trim(),
        sortOrder: Number(categoryForm.sortOrder) || 10,
      });
      if (res.status === 403) {
        setDenied(true);
        return;
      }
      if (!res.ok) {
        hapticNotify('error');
        onNotify(res.data.error || (isUz ? 'Kategoriya saqlanmadi.' : 'Категория не сохранена.'), true);
        return;
      }
      hapticNotify('success');
      onNotify(isUz ? 'Kategoriya saqlandi!' : 'Категория сохранена!');
      setCategoryForm(EMPTY_CATEGORY);
      await fetchOverview();
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const res = await postAdmin('/api/miniapp/admin/categories/delete', { id });
    if (res.status === 403) {
      setDenied(true);
      return;
    }
    if (!res.ok) {
      onNotify(res.data.error || (isUz ? 'Oʻchirib boʻlmadi.' : 'Не удалось удалить.'), true);
      return;
    }
    hapticNotify('success');
    setConfirmDeleteCategoryId(null);
    onNotify(isUz ? 'Kategoriya oʻchirildi.' : 'Категория удалена.');
    await fetchOverview();
  };

  if (denied) {
    return (
      <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm w-full rounded-2xl bg-[#111115] border border-[#C81E2B]/50 p-7">
          <div className="mb-4 flex justify-center">
            <FilmplayxLogo size="md" />
          </div>
          <p className="text-base font-semibold text-[#FECACA]">
            ⛔ Sizda administrator huquqi yo‘q.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-6 w-full min-h-[44px] px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            {isUz ? 'Katalogga qaytish' : 'Вернуться в каталог'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col">
      {/* Sticky header */}
      <header className="sticky top-0 z-30 h-14 bg-[#08080A]/95 backdrop-blur-md border-b border-[#26262F]">
        <div className="max-w-5xl h-full mx-auto px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#26262F] text-[#9A9AA6] hover:text-[#F5F5F7] shrink-0 cursor-pointer"
              aria-label={isUz ? 'Orqaga' : 'Назад'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Shield className="w-4 h-4 text-[#E11D2E] shrink-0" />
              <span className="text-sm font-bold truncate">
                {isUz ? 'Admin panel' : 'Админ-панель'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchOverview()}
            disabled={loading}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-[#26262F] bg-[#111115] text-xs font-semibold text-[#F5F5F7] hover:border-[#C81E2B]/50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isUz ? 'Yangilash' : 'Обновить'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-5 pb-12 space-y-5">
        {loadError ? (
          <div className="rounded-xl bg-[#2A1014] border border-[#C81E2B]/60 p-4 text-sm text-[#FECACA]">
            {loadError}
          </div>
        ) : null}

        {/* Compact overview stats */}
        {stats ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#111115] border border-[#26262F] p-3.5">
              <p className="text-[11px] text-[#9A9AA6] uppercase tracking-wider">
                {isUz ? 'Filmlar' : 'Фильмы'}
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">{stats.moviesCount}</p>
            </div>
            <div className="rounded-xl bg-[#111115] border border-[#26262F] p-3.5">
              <p className="text-[11px] text-[#9A9AA6] uppercase tracking-wider">
                {isUz ? 'Kanallar' : 'Каналы'}
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {stats.enabledChannelsCount}/{stats.totalChannelsCount}
              </p>
            </div>
            <div className="rounded-xl bg-[#111115] border border-[#26262F] p-3.5">
              <p className="text-[11px] text-[#9A9AA6] uppercase tracking-wider">
                {isUz ? 'Kutilayotgan arizalar' : 'Заявки'}
              </p>
              <p className="mt-1 text-xl font-bold text-[#F59E0B] tabular-nums">
                {stats.pendingJoinRequests}
              </p>
            </div>
            <div className="rounded-xl bg-[#111115] border border-[#26262F] p-3.5">
              <p className="text-[11px] text-[#9A9AA6] uppercase tracking-wider">Bot</p>
              <p className="mt-1 text-sm font-semibold truncate">
                {stats.botUsername ? `@${stats.botUsername}` : '—'}
              </p>
              <p className="text-[11px] text-[#9A9AA6] uppercase">{stats.botMode}</p>
            </div>
          </div>
        ) : null}

        {stats && !stats.firestoreAdminReady ? (
          <div className="rounded-xl bg-[#2A1B0E] border border-[#F59E0B]/50 p-3.5 text-xs text-[#FDE68A]">
            {isUz
              ? 'Diqqat: serverda Firestore Admin kaliti sozlanmagan. Ko‘rish ishlaydi, ammo yozish/o‘chirish uchun FIREBASE_SERVICE_ACCOUNT_JSON kerak.'
              : 'Внимание: на сервере не настроен ключ Firestore Admin (FIREBASE_SERVICE_ACCOUNT_JSON).'}
          </div>
        ) : null}

        {stats?.webhookLastError ? (
          <div className="rounded-xl bg-[#2A1014] border border-[#C81E2B]/50 p-3.5 text-xs text-[#FECACA]">
            Webhook: {stats.webhookLastError}
          </div>
        ) : null}

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#111115] p-1.5 border border-[#26262F]">
          <button
            type="button"
            onClick={() => {
              hapticImpact('light');
              setTab('movies');
            }}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'movies' ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
            }`}
          >
            <Film className="w-4 h-4" />
            <span>{isUz ? 'Filmlar' : 'Фильмы'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              hapticImpact('light');
              setTab('channels');
            }}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'channels' ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>{isUz ? 'Kanallar' : 'Каналы'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              hapticImpact('light');
              setTab('categories');
            }}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'categories' ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
            }`}
          >
            <FolderPlus className="w-4 h-4" />
            <span>{isUz ? 'Kategoriyalar' : 'Категории'}</span>
          </button>
        </div>

        {loading && movies.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-[#9A9AA6]">
            <Loader2 className="w-6 h-6 animate-spin mb-2" />
            <p className="text-sm">{isUz ? 'Yuklanmoqda...' : 'Загрузка...'}</p>
          </div>
        ) : null}

        {/* MOVIES TAB */}
        {tab === 'movies' ? (
          <div className="space-y-6">
            <form
              onSubmit={(e) => void handleSaveMovie(e)}
              className="rounded-2xl bg-[#111115] border border-[#26262F] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#F5F5F7]">
                  {movieForm.id
                    ? isUz
                      ? 'Filmni tahrirlash'
                      : 'Редактировать фильм'
                    : isUz
                    ? 'Yangi film qo‘shish'
                    : 'Добавить фильм'}
                </h2>
                {movieForm.id ? (
                  <button
                    type="button"
                    onClick={() =>
                      setMovieForm({
                        ...EMPTY_MOVIE,
                        code: generateMovieCode(new Set(movies.map((m) => m.code))),
                      })
                    }
                    className="text-xs text-[#9A9AA6] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    {isUz ? 'Bekor qilish' : 'Отмена'}
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={movieForm.titleUz}
                  onChange={(e) => setMovieForm((p) => ({ ...p, titleUz: e.target.value }))}
                  placeholder={isUz ? 'Film nomi (UZ) *' : 'Название (UZ) *'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
                <input
                  value={movieForm.titleRu}
                  onChange={(e) => setMovieForm((p) => ({ ...p, titleRu: e.target.value }))}
                  placeholder={isUz ? 'Film nomi (RU)' : 'Название (RU)'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
                <input
                  required
                  value={movieForm.code}
                  onChange={(e) => setMovieForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  placeholder="PX-1001 *"
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm font-mono focus:outline-none"
                />
                <input
                  required
                  type="number"
                  min={1900}
                  max={2035}
                  value={movieForm.releaseYear}
                  onChange={(e) => setMovieForm((p) => ({ ...p, releaseYear: e.target.value }))}
                  placeholder={isUz ? 'Yili *' : 'Год *'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm font-mono focus:outline-none"
                />
                <input
                  value={movieForm.quality}
                  onChange={(e) => setMovieForm((p) => ({ ...p, quality: e.target.value }))}
                  placeholder={isUz ? 'Sifat (masalan: Full HD 1080p)' : 'Качество (напр: 1080p)'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
                <input
                  value={movieForm.language}
                  onChange={(e) => setMovieForm((p) => ({ ...p, language: e.target.value }))}
                  placeholder={isUz ? 'Tili' : 'Язык'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
              </div>

              <input
                required
                type="url"
                value={movieForm.telegramPostUrl}
                onChange={(e) => setMovieForm((p) => ({ ...p, telegramPostUrl: e.target.value }))}
                placeholder="https://t.me/kanal/123 *"
                className="w-full min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm font-mono focus:outline-none"
              />

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  value={movieForm.posterUrl}
                  onChange={(e) => setMovieForm((p) => ({ ...p, posterUrl: e.target.value }))}
                  placeholder={isUz ? 'Poster URL (HTTPS)' : 'URL постера (HTTPS)'}
                  className="flex-1 min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
                <label className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-[#26262F] bg-[#18181F] hover:border-[#C81E2B]/50 text-xs font-semibold cursor-pointer shrink-0">
                  {uploadingPoster ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>{isUz ? 'Rasm yuklash' : 'Загрузить'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handlePosterFile(e)}
                    className="hidden"
                  />
                </label>
              </div>

              {categories.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-[#9A9AA6]">
                    {isUz ? 'Kategoriyalar:' : 'Категории:'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const active = movieForm.categoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() =>
                            setMovieForm((prev) => ({
                              ...prev,
                              categoryIds: active
                                ? prev.categoryIds.filter((c) => c !== cat.id)
                                : [...prev.categoryIds, cat.id],
                            }))
                          }
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                            active
                              ? 'bg-[#C81E2B] border-[#C81E2B] text-white'
                              : 'bg-[#08080A] border-[#26262F] text-[#9A9AA6]'
                          }`}
                        >
                          {isUz ? cat.nameUz : cat.nameRu}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <textarea
                required
                rows={3}
                value={movieForm.descriptionUz}
                onChange={(e) => setMovieForm((p) => ({ ...p, descriptionUz: e.target.value }))}
                placeholder={isUz ? 'Tavsif (UZ) *' : 'Описание (UZ) *'}
                className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
              />
              <textarea
                rows={2}
                value={movieForm.descriptionRu}
                onChange={(e) => setMovieForm((p) => ({ ...p, descriptionRu: e.target.value }))}
                placeholder={isUz ? 'Tavsif (RU)' : 'Описание (RU)'}
                className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
              />

              <button
                type="submit"
                disabled={savingMovie}
                className="w-full sm:w-auto min-h-[46px] px-6 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingMovie ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{movieForm.id ? (isUz ? 'Yangilash' : 'Обновить') : isUz ? 'Filmni saqlash' : 'Сохранить'}</span>
              </button>
            </form>

            {/* Movie list */}
            <div className="space-y-2.5">
              {movies.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#111115] border border-[#26262F] p-3 flex items-center gap-3"
                >
                  <div className="w-12 h-16 rounded-lg overflow-hidden bg-[#08080A] shrink-0">
                    <MoviePoster src={m.posterUrl} alt={m.titleUz} code={m.code} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{isUz ? m.titleUz : m.titleRu}</p>
                    <p className="text-xs text-[#9A9AA6] font-mono truncate">
                      {m.code} · {m.releaseYear}
                      {m.quality ? ` · ${m.quality}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setMovieForm({
                          id: m.id,
                          code: m.code,
                          titleUz: m.titleUz,
                          titleRu: m.titleRu,
                          descriptionUz: m.descriptionUz,
                          descriptionRu: m.descriptionRu,
                          releaseYear: String(m.releaseYear),
                          durationMinutes: String(m.durationMinutes || 100),
                          language: m.language || "O'zbekcha",
                          quality: m.quality || '',
                          posterUrl: m.posterUrl || '',
                          telegramPostUrl: m.telegramPostUrl || '',
                          categoryIds: m.categoryIds || [],
                        });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-9 h-9 rounded-lg border border-[#26262F] bg-[#18181F] flex items-center justify-center text-[#F5F5F7] cursor-pointer"
                      aria-label={isUz ? 'Tahrirlash' : 'Редактировать'}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteMovieId === m.id ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteMovie(m.id)}
                        className="px-2.5 h-9 rounded-lg bg-[#C81E2B] text-white text-xs font-bold cursor-pointer"
                      >
                        {isUz ? 'Ha' : 'Да'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMovieId(m.id)}
                        className="w-9 h-9 rounded-lg border border-[#26262F] bg-[#18181F] flex items-center justify-center text-[#FCA5A5] cursor-pointer"
                        aria-label={isUz ? 'O‘chirish' : 'Удалить'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* CHANNELS TAB */}
        {tab === 'channels' ? (
          <div className="space-y-6">
            <form
              onSubmit={(e) => void handleSaveChannel(e)}
              className="rounded-2xl bg-[#111115] border border-[#26262F] p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold">
                  {channelForm.id
                    ? isUz
                      ? 'Kanalni tahrirlash'
                      : 'Редактировать канал'
                    : isUz
                    ? 'Majburiy kanal qo‘shish'
                    : 'Добавить канал'}
                </h2>
                {channelForm.id ? (
                  <button
                    type="button"
                    onClick={() => setChannelForm(EMPTY_CHANNEL)}
                    className="text-xs text-[#9A9AA6] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    {isUz ? 'Bekor qilish' : 'Отмена'}
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={channelForm.title}
                  onChange={(e) => setChannelForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder={isUz ? 'Kanal nomi *' : 'Название канала *'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
                <input
                  required
                  value={channelForm.channelId}
                  onChange={(e) => setChannelForm((p) => ({ ...p, channelId: e.target.value }))}
                  placeholder="@kanal yoki -1001234567890 *"
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm font-mono focus:outline-none"
                />
                <input
                  required
                  type="url"
                  value={channelForm.inviteUrl}
                  onChange={(e) => setChannelForm((p) => ({ ...p, inviteUrl: e.target.value }))}
                  placeholder="https://t.me/+... *"
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm font-mono focus:outline-none"
                />
                <select
                  value={channelForm.channelType}
                  onChange={(e) =>
                    setChannelForm((p) => ({
                      ...p,
                      channelType: e.target.value as MandatoryChannelType,
                    }))
                  }
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                >
                  <option value="public">{isUz ? 'Ochiq kanal' : 'Открытый канал'}</option>
                  <option value="private">{isUz ? 'Yopiq (taklif) kanal' : 'Закрытый канал'}</option>
                  <option value="join_request">{isUz ? 'So‘rov (zayavka) kanal' : 'Канал с заявками'}</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={savingChannel}
                className="w-full sm:w-auto min-h-[46px] px-6 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingChannel ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{isUz ? 'Kanalni saqlash' : 'Сохранить канал'}</span>
              </button>
            </form>

            <div className="space-y-2.5">
              {channels.map((ch) => {
                const check = channelChecks[ch.id];
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl bg-[#111115] border border-[#26262F] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{ch.title}</p>
                        <p className="text-xs text-[#9A9AA6] font-mono truncate">
                          {ch.channelId} · {ch.channelType || 'public'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleChannel(ch)}
                        className={`px-3 min-h-[34px] rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                          ch.isEnabled
                            ? 'bg-[#122B1E] text-[#86EFAC] border border-[#22C55E]/40'
                            : 'bg-[#1E1E26] text-[#9A9AA6] border border-[#32323E]'
                        }`}
                      >
                        {ch.isEnabled ? (isUz ? 'FAOL' : 'ВКЛ') : isUz ? 'O‘CHIQ' : 'ВЫКЛ'}
                      </button>
                    </div>

                    {check ? (
                      <div
                        className={`rounded-lg px-3 py-2 text-xs flex items-center gap-2 ${
                          check.ok && check.isAdmin
                            ? 'bg-[#122B1E] text-[#86EFAC]'
                            : 'bg-[#2A1014] text-[#FECACA]'
                        }`}
                      >
                        {check.ok && check.isAdmin ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {check.ok
                            ? check.isAdmin
                              ? `${isUz ? 'Bot admin' : 'Бот админ'}${check.memberCount !== null && check.memberCount !== undefined ? ` · ${check.memberCount}` : ''}`
                              : `${isUz ? 'Bot admin emas' : 'Бот не админ'} (${check.status || 'unknown'})`
                            : check.error}
                        </span>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={verifyingChannelId === ch.id}
                        onClick={() => void handleVerifyChannel(ch)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#18181F] border border-[#26262F] text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {verifyingChannelId === ch.id
                          ? isUz
                            ? 'Tekshirilmoqda...'
                            : 'Проверка...'
                          : isUz
                          ? 'Botni tekshirish'
                          : 'Проверить бота'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setChannelForm({
                            id: ch.id,
                            title: ch.title,
                            channelId: ch.channelId,
                            inviteUrl: ch.inviteUrl,
                            channelType: ch.channelType || 'public',
                            isEnabled: ch.isEnabled,
                            sortOrder: String(ch.sortOrder || 1),
                          })
                        }
                        className="min-h-[36px] px-3 rounded-lg bg-[#18181F] border border-[#26262F] text-xs font-semibold cursor-pointer"
                      >
                        {isUz ? 'Tahrirlash' : 'Изменить'}
                      </button>
                      {confirmDeleteChannelId === ch.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteChannel(ch.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#C81E2B] text-white text-xs font-bold cursor-pointer"
                        >
                          {isUz ? 'Tasdiqlash' : 'Удалить'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteChannelId(ch.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#18181F] border border-[#26262F] text-xs text-[#FCA5A5] cursor-pointer"
                        >
                          {isUz ? 'O‘chirish' : 'Удалить'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* CATEGORIES TAB */}
        {tab === 'categories' ? (
          <div className="space-y-6">
            <form
              onSubmit={(e) => void handleSaveCategory(e)}
              className="rounded-2xl bg-[#111115] border border-[#26262F] p-4 sm:p-5 space-y-3"
            >
              <h2 className="text-sm font-bold">
                {categoryForm.id
                  ? isUz
                    ? 'Kategoriyani tahrirlash'
                    : 'Редактировать категорию'
                  : isUz
                  ? 'Yangi kategoriya'
                  : 'Новая категория'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={categoryForm.nameUz}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCategoryForm((p) => ({
                      ...p,
                      nameUz: v,
                      slug: p.id
                        ? p.slug
                        : v
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-+|-+$/g, ''),
                    }));
                  }}
                  placeholder={isUz ? 'Nomi (UZ) *' : 'Название (UZ) *'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
                <input
                  value={categoryForm.nameRu}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, nameRu: e.target.value }))}
                  placeholder={isUz ? 'Nomi (RU)' : 'Название (RU)'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm focus:outline-none"
                />
                <input
                  required
                  value={categoryForm.slug}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, slug: e.target.value }))}
                  placeholder="slug-masalan-jangari *"
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm font-mono focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={categoryForm.sortOrder}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, sortOrder: e.target.value }))}
                  placeholder={isUz ? 'Tartib' : 'Порядок'}
                  className="min-h-[44px] px-3.5 bg-[#08080A] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm font-mono focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingCategory}
                className="w-full sm:w-auto min-h-[46px] px-6 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingCategory ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{isUz ? 'Saqlash' : 'Сохранить'}</span>
              </button>
            </form>

            <div className="space-y-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-xl bg-[#111115] border border-[#26262F] p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{isUz ? cat.nameUz : cat.nameRu}</p>
                    <p className="text-xs text-[#9A9AA6] font-mono">{cat.slug}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setCategoryForm({
                          id: cat.id,
                          slug: cat.slug,
                          nameUz: cat.nameUz,
                          nameRu: cat.nameRu,
                          sortOrder: String(cat.sortOrder),
                        })
                      }
                      className="w-9 h-9 rounded-lg border border-[#26262F] bg-[#18181F] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteCategoryId === cat.id ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCategory(cat.id)}
                        className="px-2.5 h-9 rounded-lg bg-[#C81E2B] text-white text-xs font-bold cursor-pointer"
                      >
                        {isUz ? 'Ha' : 'Да'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCategoryId(cat.id)}
                        className="w-9 h-9 rounded-lg border border-[#26262F] bg-[#18181F] flex items-center justify-center text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
