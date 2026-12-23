import { prisma } from '../database.js';
import { logger } from '../config.js';

function normalizeCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/['‘’`]/g, '')
    .replace(/[^a-z0-9а-яё\s-]/gi, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

/**
 * Generates a unique numeric movie code (starts from 101 and never duplicates).
 */
export async function generateUniqueMovieCode(preferredCode = null) {
  if (preferredCode) {
    const clean = normalizeCode(preferredCode);
    if (clean) {
      const existing = await prisma.movie.findUnique({ where: { code: clean } });
      if (!existing) return clean;
      throw new Error(`DUPLICATE_CODE:${clean}`);
    }
  }

  const movies = await prisma.movie.findMany({
    select: { code: true },
  });
  let maxNum = 100;
  for (const m of movies) {
    if (/^\d+$/.test(m.code)) {
      const n = Number(m.code);
      if (Number.isSafeInteger(n) && n > maxNum) maxNum = n;
    }
  }

  let candidate = maxNum + 1;
  // Loop defensively in case of race conditions or non-contiguous codes
  for (let i = 0; i < 50; i += 1) {
    const code = String(candidate);
    const exists = await prisma.movie.findUnique({ where: { code } });
    if (!exists) return code;
    candidate += 1;
  }

  return `${Date.now().toString().slice(-6)}`;
}

export async function createMovie(input) {
  const title = String(input.title || '').trim();
  if (!title) throw new Error('TITLE_REQUIRED');

  const year = Number(input.year) || new Date().getFullYear();
  if (year < 1888 || year > new Date().getFullYear() + 5) {
    throw new Error('INVALID_YEAR');
  }

  const code = await generateUniqueMovieCode(input.code || null);

  let categoryId = input.categoryId ? Number(input.categoryId) : null;
  if (categoryId) {
    const cat = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!cat) categoryId = null;
  }

  const movie = await prisma.movie.create({
    data: {
      code,
      title,
      description: String(input.description || '').trim(),
      year,
      genre: String(input.genre || '').trim(),
      categoryId,
      language: String(input.language || "O'zbekcha").trim(),
      posterFileId: input.posterFileId || null,
      videoFileId: input.videoFileId || null,
      quality: String(input.quality || 'HD').trim(),
      durationMin: input.durationMin ? Number(input.durationMin) : null,
      isPremiumOnly: Boolean(input.isPremiumOnly),
      isPublished: input.isPublished !== false,
      createdByTgId: input.createdByTgId ? BigInt(input.createdByTgId) : null,
    },
    include: {
      category: true,
      parts: { orderBy: { partNumber: 'asc' } },
    },
  });

  logger('info', 'movie_created', { movieId: movie.id, code: movie.code });
  return movie;
}

export async function updateMovie(id, patch) {
  const movieId = Number(id);
  const existing = await prisma.movie.findUnique({ where: { id: movieId } });
  if (!existing) return null;

  const data = {};
  if (patch.title !== undefined) {
    const t = String(patch.title).trim();
    if (!t) throw new Error('TITLE_REQUIRED');
    data.title = t;
  }
  if (patch.code !== undefined) {
    const clean = normalizeCode(patch.code);
    if (!clean) throw new Error('INVALID_CODE');
    if (clean !== existing.code) {
      const dup = await prisma.movie.findUnique({ where: { code: clean } });
      if (dup) throw new Error(`DUPLICATE_CODE:${clean}`);
    }
    data.code = clean;
  }
  if (patch.description !== undefined) data.description = String(patch.description).trim();
  if (patch.year !== undefined) {
    const y = Number(patch.year);
    if (!Number.isInteger(y) || y < 1888 || y > new Date().getFullYear() + 5) {
      throw new Error('INVALID_YEAR');
    }
    data.year = y;
  }
  if (patch.genre !== undefined) data.genre = String(patch.genre).trim();
  if (patch.categoryId !== undefined) data.categoryId = patch.categoryId ? Number(patch.categoryId) : null;
  if (patch.language !== undefined) data.language = String(patch.language).trim();
  if (patch.posterFileId !== undefined) data.posterFileId = patch.posterFileId || null;
  if (patch.videoFileId !== undefined) data.videoFileId = patch.videoFileId || null;
  if (patch.quality !== undefined) data.quality = String(patch.quality).trim();
  if (patch.durationMin !== undefined) data.durationMin = patch.durationMin ? Number(patch.durationMin) : null;
  if (patch.isPremiumOnly !== undefined) data.isPremiumOnly = Boolean(patch.isPremiumOnly);
  if (patch.isPublished !== undefined) data.isPublished = Boolean(patch.isPublished);

  return prisma.movie.update({
    where: { id: movieId },
    data,
    include: {
      category: true,
      parts: { orderBy: { partNumber: 'asc' } },
    },
  });
}

export async function deleteMovie(id) {
  const movieId = Number(id);
  const existing = await prisma.movie.findUnique({ where: { id: movieId } });
  if (!existing) return null;
  await prisma.movie.delete({ where: { id: movieId } });
  logger('info', 'movie_deleted', { movieId, code: existing.code });
  return existing;
}

export async function addMoviePart(movieId, { fileId, title = null, partNumber = null, fileSize = null, duration = null }) {
  const mId = Number(movieId);
  const existingParts = await prisma.moviePart.findMany({
    where: { movieId: mId },
    orderBy: { partNumber: 'asc' },
  });

  const nextNumber =
    partNumber && Number.isInteger(Number(partNumber)) && Number(partNumber) > 0
      ? Number(partNumber)
      : existingParts.length > 0
      ? existingParts[existingParts.length - 1].partNumber + 1
      : 1;

  const existingSame = existingParts.find((p) => p.partNumber === nextNumber);
  if (existingSame) {
    return prisma.moviePart.update({
      where: { id: existingSame.id },
      data: {
        fileId,
        title: title ? String(title).trim() : existingSame.title,
        fileSize: fileSize !== null ? BigInt(fileSize) : existingSame.fileSize,
        duration: duration !== null ? Number(duration) : existingSame.duration,
      },
    });
  }

  return prisma.moviePart.create({
    data: {
      movieId: mId,
      partNumber: nextNumber,
      title: title ? String(title).trim() : null,
      fileId,
      fileSize: fileSize !== null ? BigInt(fileSize) : null,
      duration: duration !== null ? Number(duration) : null,
    },
  });
}

export async function removeMoviePart(partId) {
  const pId = Number(partId);
  const existing = await prisma.moviePart.findUnique({ where: { id: pId } });
  if (!existing) return null;
  await prisma.moviePart.delete({ where: { id: pId } });
  return existing;
}

export async function listMovieParts(movieId) {
  return prisma.moviePart.findMany({
    where: { movieId: Number(movieId) },
    orderBy: { partNumber: 'asc' },
  });
}

export async function getMovieById(id, { includeUnpublished = false } = {}) {
  const movieId = Number(id);
  if (!Number.isInteger(movieId) || movieId <= 0) return null;
  const movie = await prisma.movie.findUnique({
    where: { id: movieId },
    include: {
      category: true,
      parts: { orderBy: { partNumber: 'asc' } },
    },
  });
  if (!movie) return null;
  if (!includeUnpublished && !movie.isPublished) return null;
  return movie;
}

export async function findMovieByCodeOrQuery(rawQuery, { limit = 8 } = {}) {
  const query = String(rawQuery || '').trim();
  if (!query) return { exact: null, matches: [] };

  const normalized = normalizeCode(query);
  if (normalized) {
    const exact = await prisma.movie.findFirst({
      where: {
        code: { equals: normalized, mode: 'insensitive' },
        isPublished: true,
      },
      include: {
        category: true,
        parts: { orderBy: { partNumber: 'asc' } },
      },
    });
    if (exact) {
      return { exact, matches: [exact] };
    }
  }

  const matches = await prisma.movie.findMany({
    where: {
      isPublished: true,
      OR: [
        { title: { contains: query, mode: 'insensitive' } },
        { genre: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
      ],
    },
    include: {
      category: true,
      parts: { orderBy: { partNumber: 'asc' } },
    },
    orderBy: [{ viewsCount: 'desc' }, { createdAt: 'desc' }],
    take: limit,
  });

  return { exact: null, matches };
}

export async function getTopMovies(limit = 10) {
  return prisma.movie.findMany({
    where: { isPublished: true },
    include: {
      category: true,
      parts: { orderBy: { partNumber: 'asc' } },
    },
    orderBy: [{ viewsCount: 'desc' }, { averageRating: 'desc' }, { createdAt: 'desc' }],
    take: limit,
  });
}

export async function listMoviesPaginated({ page = 1, pageSize = 8, includeUnpublished = true, categoryId = null } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(25, Math.max(1, Number(pageSize) || 8));
  const where = {};
  if (!includeUnpublished) where.isPublished = true;
  if (categoryId) where.categoryId = Number(categoryId);

  const [items, total] = await Promise.all([
    prisma.movie.findMany({
      where,
      include: {
        category: true,
        parts: { orderBy: { partNumber: 'asc' } },
      },
      orderBy: [{ createdAt: 'desc' }],
      skip: (safePage - 1) * safeSize,
      take: safeSize,
    }),
    prisma.movie.count({ where }),
  ]);

  return {
    items,
    total,
    page: safePage,
    pageSize: safeSize,
    totalPages: Math.max(1, Math.ceil(total / safeSize)),
  };
}

export async function isFavorite(userId, movieId) {
  if (!userId || !movieId) return false;
  const fav = await prisma.favorite.findUnique({
    where: { userId_movieId: { userId: Number(userId), movieId: Number(movieId) } },
  });
  return Boolean(fav);
}

export async function toggleFavorite(userId, movieId) {
  const uId = Number(userId);
  const mId = Number(movieId);
  const existing = await prisma.favorite.findUnique({
    where: { userId_movieId: { userId: uId, movieId: mId } },
  });

  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
    return { added: false };
  }

  await prisma.favorite.create({
    data: { userId: uId, movieId: mId },
  });
  return { added: true };
}

export async function listUserFavorites(userId, { page = 1, pageSize = 8 } = {}) {
  const uId = Number(userId);
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(20, Math.max(1, Number(pageSize) || 8));

  const [rows, total] = await Promise.all([
    prisma.favorite.findMany({
      where: { userId: uId },
      include: {
        movie: {
          include: {
            category: true,
            parts: { orderBy: { partNumber: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * safeSize,
      take: safeSize,
    }),
    prisma.favorite.count({ where: { userId: uId } }),
  ]);

  return {
    items: rows.map((r) => r.movie).filter(Boolean),
    total,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safeSize)),
  };
}

export async function rateMovie(userId, movieId, score) {
  const uId = Number(userId);
  const mId = Number(movieId);
  const numericScore = Number(score);
  if (!Number.isInteger(numericScore) || numericScore < 1 || numericScore > 5) {
    throw new Error('INVALID_SCORE');
  }

  await prisma.rating.upsert({
    where: { userId_movieId: { userId: uId, movieId: mId } },
    update: { score: numericScore },
    create: { userId: uId, movieId: mId, score: numericScore },
  });

  const agg = await prisma.rating.aggregate({
    where: { movieId: mId },
    _sum: { score: true },
    _count: { score: true },
  });

  const sum = agg._sum.score || 0;
  const count = agg._count.score || 0;
  const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;

  const updated = await prisma.movie.update({
    where: { id: mId },
    data: {
      ratingSum: sum,
      ratingCount: count,
      averageRating: avg,
    },
  });

  return { score: numericScore, averageRating: updated.averageRating, ratingCount: updated.ratingCount };
}

export async function recordMovieView(userId, movieId) {
  const uId = Number(userId);
  const mId = Number(movieId);
  try {
    await prisma.$transaction([
      prisma.movieView.create({ data: { userId: uId, movieId: mId } }),
      prisma.movie.update({
        where: { id: mId },
        data: { viewsCount: { increment: 1 } },
      }),
      prisma.user.update({
        where: { id: uId },
        data: {
          totalRequests: { increment: 1 },
          lastActiveAt: new Date(),
        },
      }),
    ]);
  } catch (err) {
    logger('warn', 'record_movie_view_failed', { error: err.message, movieId: mId });
  }
}

export async function listCategories() {
  return prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    include: {
      _count: { select: { movies: true } },
    },
  });
}

export async function createCategory({ nameUz, nameRu, sortOrder = 0 }) {
  const uz = String(nameUz || '').trim();
  const ru = String(nameRu || uz).trim();
  if (!uz) throw new Error('CATEGORY_NAME_REQUIRED');

  const baseSlug = slugify(uz) || `cat-${Date.now()}`;
  let slug = baseSlug;
  let attempt = 1;
  while (await prisma.category.findUnique({ where: { slug } })) {
    attempt += 1;
    slug = `${baseSlug}-${attempt}`;
  }

  return prisma.category.create({
    data: {
      slug,
      nameUz: uz,
      nameRu: ru,
      sortOrder: Number(sortOrder) || 0,
    },
  });
}

export async function updateCategory(id, patch) {
  const data = {};
  if (patch.nameUz !== undefined) data.nameUz = String(patch.nameUz).trim();
  if (patch.nameRu !== undefined) data.nameRu = String(patch.nameRu).trim();
  if (patch.sortOrder !== undefined) data.sortOrder = Number(patch.sortOrder) || 0;
  return prisma.category.update({
    where: { id: Number(id) },
    data,
  });
}

export async function deleteCategory(id) {
  const catId = Number(id);
  const existing = await prisma.category.findUnique({ where: { id: catId } });
  if (!existing) return null;
  await prisma.category.delete({ where: { id: catId } });
  return existing;
}

export async function getMovieStats() {
  const [total, published, premiumOnly, topViewed, topRated, totalsAgg] = await Promise.all([
    prisma.movie.count(),
    prisma.movie.count({ where: { isPublished: true } }),
    prisma.movie.count({ where: { isPremiumOnly: true } }),
    prisma.movie.findMany({
      orderBy: { viewsCount: 'desc' },
      take: 5,
      select: { code: true, title: true, viewsCount: true, averageRating: true },
    }),
    prisma.movie.findMany({
      where: { ratingCount: { gt: 0 } },
      orderBy: [{ averageRating: 'desc' }, { ratingCount: 'desc' }],
      take: 5,
      select: { code: true, title: true, averageRating: true, ratingCount: true },
    }),
    prisma.movie.aggregate({
      _sum: { viewsCount: true, ratingCount: true },
    }),
  ]);

  return {
    total,
    published,
    unpublished: total - published,
    premiumOnly,
    totalViews: totalsAgg._sum.viewsCount || 0,
    totalRatings: totalsAgg._sum.ratingCount || 0,
    topViewed,
    topRated,
  };
}
