import { prisma } from '../database.js';
import { logger } from '../config.js';

export const messages = {
  uz: {
    // Main menu
    btn_watch: "🎬 Kino ko'rish",
    btn_favorites: '⭐ Sevimlilar',
    btn_top: '🔥 Top kinolar',
    btn_language: "🌐 Tilni o'zgartirish",
    btn_referral: "👥 Do'st taklif qilish",
    btn_profile: '👤 Profil',
    btn_back_menu: '🏠 Asosiy menyu',
    btn_cancel: '❌ Bekor qilish',
    btn_back: '⬅️ Orqaga',
    btn_prev: '⬅️ Oldingi',
    btn_next: 'Keyingi ➡️',
    btn_admin_panel: '🔐 Admin panel',

    // Prompts & general
    welcome_default:
      "🎬 <b>PLAYX KINO</b> ga xush kelibsiz!\n\nKino kodini yuboring yoki quyidagi tugmalardan foydalaning.\n🍿 Yoqimli tomosha!",
    enter_movie_code:
      '🎬 <b>Kino ko‘rish</b>\n\nIltimos, kino kodini yuboring (masalan: <code>101</code>) yoki kino nomini yozing:',
    choose_language: '🌐 Tilni tanlang / Выберите язык:',
    lang_saved_uz: '✅ Til o‘zbekchaga o‘zgartirildi!',
    lang_saved_ru: '✅ Язык изменён на русский!',
    unknown_command: 'ℹ️ Kino kodini yuboring yoki menyudan foydalaning.',
    db_error: '⚠️ Ma’lumotlar bazasida xatolik yuz berdi. Birozdan so‘ng urinib ko‘ring.',
    maintenance: '🛠 Botda texnik ishlar olib borilmoqda. Tez orada qaytamiz!',
    cancelled: '❌ Amal bekor qilindi.',
    session_expired: '⚠️ Sessiya tugagan. Qaytadan boshlang.',

    // Subscription
    sub_required_title: '📢 <b>Botdan foydalanish uchun quyidagi kanallarga obuna bo‘ling:</b>',
    sub_btn_check: '✅ Obunani tekshirish',
    sub_btn_join: '➕ Obuna bo‘lish',
    sub_verified: '✅ Obuna tasdiqlandi! Endi kinolardan bahramand bo‘lishingiz mumkin.',
    sub_still_missing: '❗ Siz hali barcha majburiy kanallarga obuna bo‘lmagansiz!',
    sub_error: '⚠️ Obunani tekshirishda xatolik. Bot kanalda administrator ekanligini tekshiring.',

    // Movies
    movie_not_found: '😔 Bunday kod yoki nom bo‘yicha kino topilmadi.',
    movie_premium_locked:
      '👑 Bu kino faqat <b>Premium</b> foydalanuvchilar uchun!\n\nPremium olish uchun do‘st taklif qiling yoki administratorga murojaat qiling.',
    movie_watch_btn: '▶️ Kinoni tomosha qilish',
    movie_parts_btn: '🎞 Qismlar',
    movie_part_label: 'qism',
    movie_fav_add: '⭐ Sevimlilarga qo‘shish',
    movie_fav_remove: '💔 Sevimlilardan o‘chirish',
    movie_rate_btn: '⭐️ Baholash',
    movie_added_fav: '⭐ Sevimlilarga qo‘shildi!',
    movie_removed_fav: '💔 Sevimlilardan o‘chirildi.',
    movie_rated: '✅ Bahoyingiz qabul qilindi',
    movie_no_video: '⚠️ Bu kino uchun video fayl hali biriktirilmagan.',
    top_movies_title: '🔥 <b>Eng mashhur kinolar</b>',
    top_movies_empty: '📭 Hozircha kinolar qo‘shilmagan.',
    favorites_title: '⭐ <b>Sevimli kinolaringiz</b>',
    favorites_empty: '📭 Sizda hali sevimli kinolar yo‘q.',
    search_results_title: '🔎 <b>Qidiruv natijalari</b>',

    // Profile & Referral
    profile_title: '👤 <b>Shaxsiy profil</b>',
    profile_id: '🆔 ID',
    profile_name: '👤 Ism',
    profile_lang: '🌐 Til',
    profile_status: '👑 Status',
    profile_free: 'Oddiy',
    profile_premium: 'Premium',
    profile_until: 'Amal qilish muddati',
    profile_favs: '⭐ Sevimlilar',
    profile_refs: '👥 Taklif qilinganlar',
    profile_views: '🎬 Ko‘rilgan kinolar',
    referral_title: '👥 <b>Do‘st taklif qilish</b>',
    referral_desc: 'Quyidagi shaxsiy havolangizni do‘stlaringizga yuboring:',
    referral_invited: 'Jami taklif qilinganlar',
    referral_rewarded: 'Mukofot berilganlar',
    referral_joined_msg: '🎉 Siz do‘stingiz havolasi orqali qo‘shildingiz!',
    referral_reward_notify: '🎁 Tabriklaymiz! Do‘stingiz qo‘shilgani uchun sizga <b>{days} kunlik Premium</b> berildi!',

    // Admin
    admin_title: '🔐 <b>PLAYX KINO — ADMIN PANEL</b>',
    admin_denied: '⛔ Sizda administrator huquqi yo‘q.',
    admin_btn_add_movie: '🎬 Kino qo‘shish',
    admin_btn_movies: '📚 Kinolar boshqaruvi',
    admin_btn_categories: '📂 Kategoriyalar',
    admin_btn_channels: '📢 Majburiy kanallar',
    admin_btn_users: '👥 Foydalanuvchilar',
    admin_btn_stats: '📊 Statistika',
    admin_btn_ads: '📣 Reklama yuborish',
    admin_btn_premium: '👑 Premium boshqaruvi',
    admin_btn_export: '📦 Bazani eksport qilish',
    admin_btn_settings: '⚙️ Sozlamalar',
    admin_btn_admins: '🛡 Adminlar',
  },
  ru: {
    // Main menu
    btn_watch: '🎬 Смотреть фильм',
    btn_favorites: '⭐ Избранное',
    btn_top: '🔥 Топ фильмы',
    btn_language: '🌐 Сменить язык',
    btn_referral: '👥 Пригласить друга',
    btn_profile: '👤 Профиль',
    btn_back_menu: '🏠 Главное меню',
    btn_cancel: '❌ Отмена',
    btn_back: '⬅️ Назад',
    btn_prev: '⬅️ Назад',
    btn_next: 'Далее ➡️',
    btn_admin_panel: '🔐 Админ-панель',

    // Prompts & general
    welcome_default:
      '🎬 Добро пожаловать в <b>PLAYX KINO</b>!\n\nОтправьте код фильма или воспользуйтесь кнопками ниже.\n🍿 Приятного просмотра!',
    enter_movie_code:
      '🎬 <b>Смотреть фильм</b>\n\nОтправьте код фильма (например: <code>101</code>) или название фильма:',
    choose_language: '🌐 Tilni tanlang / Выберите язык:',
    lang_saved_uz: '✅ Til o‘zbekchaga o‘zgartirildi!',
    lang_saved_ru: '✅ Язык изменён на русский!',
    unknown_command: 'ℹ️ Отправьте код фильма или выберите пункт меню.',
    db_error: '⚠️ Произошла ошибка базы данных. Попробуйте немного позже.',
    maintenance: '🛠 Бот находится на техническом обслуживании. Скоро вернёмся!',
    cancelled: '❌ Действие отменено.',
    session_expired: '⚠️ Сессия истекла. Начните заново.',

    // Subscription
    sub_required_title: '📢 <b>Для использования бота подпишитесь на каналы:</b>',
    sub_btn_check: '✅ Проверить подписку',
    sub_btn_join: '➕ Подписаться',
    sub_verified: '✅ Подписка подтверждена! Теперь можно смотреть фильмы.',
    sub_still_missing: '❗ Вы ещё не подписались на все обязательные каналы!',
    sub_error: '⚠️ Ошибка проверки подписки. Убедитесь, что бот — администратор канала.',

    // Movies
    movie_not_found: '😔 Фильм с таким кодом или названием не найден.',
    movie_premium_locked:
      '👑 Этот фильм доступен только пользователям <b>Premium</b>!\n\nПригласите друзей или обратитесь к администратору.',
    movie_watch_btn: '▶️ Смотреть фильм',
    movie_parts_btn: '🎞 Части',
    movie_part_label: 'часть',
    movie_fav_add: '⭐ В избранное',
    movie_fav_remove: '💔 Убрать из избранного',
    movie_rate_btn: '⭐️ Оценить',
    movie_added_fav: '⭐ Добавлено в избранное!',
    movie_removed_fav: '💔 Удалено из избранного.',
    movie_rated: '✅ Ваша оценка принята',
    movie_no_video: '⚠️ Видеофайл для этого фильма ещё не прикреплён.',
    top_movies_title: '🔥 <b>Популярные фильмы</b>',
    top_movies_empty: '📭 Фильмы ещё не добавлены.',
    favorites_title: '⭐ <b>Избранные фильмы</b>',
    favorites_empty: '📭 У вас пока нет избранных фильмов.',
    search_results_title: '🔎 <b>Результаты поиска</b>',

    // Profile & Referral
    profile_title: '👤 <b>Личный профиль</b>',
    profile_id: '🆔 ID',
    profile_name: '👤 Имя',
    profile_lang: '🌐 Язык',
    profile_status: '👑 Статус',
    profile_free: 'Обычный',
    profile_premium: 'Premium',
    profile_until: 'Действует до',
    profile_favs: '⭐ Избранное',
    profile_refs: '👥 Приглашённых',
    profile_views: '🎬 Просмотров',
    referral_title: '👥 <b>Пригласить друга</b>',
    referral_desc: 'Отправьте эту личную ссылку друзьям:',
    referral_invited: 'Всего приглашено',
    referral_rewarded: 'С наградой',
    referral_joined_msg: '🎉 Вы присоединились по ссылке друга!',
    referral_reward_notify: '🎁 Поздравляем! За приглашённого друга вам начислено <b>{days} дн. Premium</b>!',

    // Admin
    admin_title: '🔐 <b>PLAYX KINO — АДМИН-ПАНЕЛЬ</b>',
    admin_denied: '⛔ У вас нет прав администратора.',
    admin_btn_add_movie: '🎬 Добавить фильм',
    admin_btn_movies: '📚 Управление фильмами',
    admin_btn_categories: '📂 Категории',
    admin_btn_channels: '📢 Обязательные каналы',
    admin_btn_users: '👥 Пользователи',
    admin_btn_stats: '📊 Статистика',
    admin_btn_ads: '📣 Рассылка рекламы',
    admin_btn_premium: '👑 Управление Premium',
    admin_btn_export: '📦 Экспорт базы',
    admin_btn_settings: '⚙️ Настройки',
    admin_btn_admins: '🛡 Админы',
  },
};

export function t(lang, key, vars = {}) {
  const dict = messages[lang] || messages.uz;
  let text = dict[key] ?? messages.uz[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function languageMiddleware(ctx, next) {
  const tgId = ctx.from?.id;
  if (!tgId) {
    ctx.state.lang = 'uz';
    return next();
  }
  try {
    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(tgId) },
      select: { id: true, language: true, isPremium: true, premiumUntil: true, isBlocked: true },
    });
    if (user) {
      ctx.state.dbUser = user;
      ctx.state.lang = user.language === 'ru' ? 'ru' : 'uz';
    } else {
      ctx.state.lang = ctx.from.language_code?.startsWith('ru') ? 'ru' : 'uz';
    }
  } catch (err) {
    logger('warn', 'language_middleware_fallback', { error: err.message });
    ctx.state.lang = 'uz';
  }
  return next();
}
