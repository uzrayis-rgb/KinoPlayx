import type { AppLanguage } from './types';

export interface Translations {
  brand: string;
  nav: {
    home: string;
    movies: string;
    categories: string;
    favorites: string;
    top: string;
    ratings: string;
    premium: string;
    profile: string;
    admin: string;
    setup: string;
  };
  auth: {
    signIn: string;
    signOut: string;
    signInPromptTitle: string;
    signInPromptBody: string;
    signingIn: string;
    adminBadge: string;
    premiumBadge: string;
    memberBadge: string;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchByTitle: string;
    searchByCode: string;
    searchBtn: string;
    exploreCatalog: string;
    botDocs: string;
    statMovies: string;
    statCategories: string;
    statChannels: string;
    statRatings: string;
  };
  sections: {
    featured: string;
    newReleases: string;
    popular: string;
    topRated: string;
    recentlyAdded: string;
    categories: string;
    premiumSection: string;
    allMovies: string;
    genreShowcase: string;
    sponsored: string;
  };
  search: {
    resultsFor: string;
    recentSearches: string;
    clearHistory: string;
    noResultsTitle: string;
    noResultsBody: string;
    exactCodeMatch: string;
    page: string;
    prev: string;
    next: string;
    allCategories: string;
    sortNewest: string;
    sortPopular: string;
    sortRating: string;
  };
  movie: {
    watchMovie: string;
    addToFavorites: string;
    removeFromFavorites: string;
    rateMovie: string;
    shareMovie: string;
    copied: string;
    codeLabel: string;
    yearLabel: string;
    durationLabel: string;
    languageLabel: string;
    ratingLabel: string;
    viewsLabel: string;
    opensLabel: string;
    genresLabel: string;
    telegramSource: string;
    yourRating: string;
    ratingSaved: string;
    favoriteAdded: string;
    favoriteRemoved: string;
    favoritesLimitReached: string;
    premiumRequired: string;
    goToPremium: string;
    noMoviesTitle: string;
    noMoviesBody: string;
    addFirstMovie: string;
    back: string;
  };
  favorites: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    signInRequired: string;
  };
  top: {
    title: string;
    subtitle: string;
    weekly: string;
    monthly: string;
    allTime: string;
    mostSearched: string;
    highestRated: string;
    recentlyAdded: string;
    noData: string;
  };
  premium: {
    title: string;
    subtitle: string;
    activeUntil: string;
    noPlans: string;
    perksTitle: string;
    perk1: string;
    perk2: string;
    perk3: string;
    perk4: string;
    selectPlan: string;
    paymentModalTitle: string;
    paymentMethod: string;
    referenceNote: string;
    referencePlaceholder: string;
    submitPayment: string;
    paymentSubmitted: string;
    pendingNotice: string;
    days: string;
    uzs: string;
    myPayments: string;
    statusPending: string;
    statusVerified: string;
    statusRejected: string;
  };
  profile: {
    title: string;
    displayName: string;
    username: string;
    telegramId: string;
    languagePref: string;
    joinedAt: string;
    membership: string;
    saveProfile: string;
    profileSaved: string;
    referralTitle: string;
    referralSubtitle: string;
    referralLink: string;
    copyLink: string;
    invitedCount: string;
    favoritesCount: string;
    searchHistoryTitle: string;
    noHistory: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    create: string;
    preview: string;
    confirm: string;
    close: string;
    enabled: string;
    disabled: string;
    error: string;
    retry: string;
    optional: string;
    all: string;
    actions: string;
    openTelegram: string;
    premiumOnly: string;
    freeAccess: string;
  };
  admin: {
    title: string;
    accessDeniedTitle: string;
    accessDeniedBody: string;
    tabs: {
      overview: string;
      movies: string;
      addMovie: string;
      categories: string;
      channels: string;
      users: string;
      premium: string;
      ads: string;
      referrals: string;
      ratings: string;
      analytics: string;
      broadcast: string;
      settings: string;
    };
  };
  setup: {
    title: string;
    subtitle: string;
  };
  footer: {
    tagline: string;
    copyright: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  uz: {
    brand: 'PLAYX KINO',
    nav: {
      home: 'Bosh sahifa',
      movies: 'Filmlar',
      categories: 'Kategoriyalar',
      favorites: 'Saralanganlar',
      top: 'Top filmlar',
      ratings: 'Reytinglar',
      premium: 'Premium',
      profile: 'Profil',
      admin: 'Admin',
      setup: 'Bot sozlash',
    },
    auth: {
      signIn: 'Kirish',
      signOut: 'Chiqish',
      signInPromptTitle: 'Hisobingizga kiring',
      signInPromptBody: 'Saralanganlar, reytinglar, qidiruv tarixi va referal havolalarni sinxronlashtirish uchun Google orqali kiring.',
      signingIn: 'Kirilmoqda...',
      adminBadge: 'Administrator',
      premiumBadge: 'Premium',
      memberBadge: 'Aʼzo',
    },
    hero: {
      kicker: 'Rasmiy Telegram Kino Katalogi',
      title: 'Sevimli filmlarni kod orqali bir zumda toping',
      subtitle: "O'zbek va Rus tillaridagi saralangan kinoteatr katalogi. Har bir film rasmiy Telegram kanalimizdagi asl postga to'g'ridan-to'g'ri ulanadi.",
      searchPlaceholder: 'Film nomi yoki kodni kiriting (masalan: PX-1042)...',
      searchByTitle: 'Nomi boʻyicha',
      searchByCode: 'Kod boʻyicha',
      searchBtn: 'Qidirish',
      exploreCatalog: 'Katalogni koʻrish',
      botDocs: 'Telegram bot qoʻllanmasi',
      statMovies: 'Filmlar',
      statCategories: 'Kategoriyalar',
      statChannels: 'Majburiy kanallar',
      statRatings: 'Baholar',
    },
    sections: {
      featured: 'Tanlangan filmlar',
      newReleases: 'Yangi premyeralar',
      popular: 'Ommabop filmlar',
      topRated: 'Eng yuqori baholangan',
      recentlyAdded: 'Yaqinda qoʻshilgan',
      categories: 'Kategoriyalar',
      premiumSection: 'Premium boʻlim',
      allMovies: 'Barcha filmlar',
      genreShowcase: 'Asosiy janrlar',
      sponsored: 'Homiy eʼloni',
    },
    search: {
      resultsFor: 'Qidiruv natijalari',
      recentSearches: 'Soʻnggi qidiruvlar',
      clearHistory: 'Tarixni tozalash',
      noResultsTitle: 'Hech qanday film topilmadi',
      noResultsBody: 'Boshqa film nomi yoki aniq kodni kiritib koʻring.',
      exactCodeMatch: 'Kod boʻyicha aniq moslik',
      page: 'Sahifa',
      prev: 'Oldingi',
      next: 'Keyingi',
      allCategories: 'Barcha janrlar',
      sortNewest: 'Eng yangi',
      sortPopular: 'Ommabop',
      sortRating: 'Yuqori reyting',
    },
    movie: {
      watchMovie: 'FILMNI TOMOSHA QILISH',
      addToFavorites: 'Saralanganlarga qoʻshish',
      removeFromFavorites: 'Saralanganlardan olish',
      rateMovie: 'Baholash',
      shareMovie: 'Ulashish',
      copied: 'Havola nusxalandi',
      codeLabel: 'Film kodi',
      yearLabel: 'Chiqarilgan yili',
      durationLabel: 'Davomiyligi',
      languageLabel: 'Tili',
      ratingLabel: 'Oʻrtacha reyting',
      viewsLabel: 'Koʻrishlar',
      opensLabel: 'Telegram ochilishlar',
      genresLabel: 'Janrlar',
      telegramSource: 'Telegram kanal manbasi',
      yourRating: 'Sizning bahoyingiz',
      ratingSaved: 'Bahoyingiz saqlandi',
      favoriteAdded: 'Saralanganlarga qoʻshildi',
      favoriteRemoved: 'Saralanganlardan oʻchirildi',
      favoritesLimitReached: 'Saralanganlar limiti tugadi. Koʻproq joy uchun Premiumga oʻting.',
      premiumRequired: 'Ushbu film faqat Premium obunachilar uchun mavjud.',
      goToPremium: 'Premiumga oʻtish',
      noMoviesTitle: 'Katalogda hali filmlar yoʻq',
      noMoviesBody: 'Administrator rasmiy Telegram kanal post havolasini kiritib birinchi filmni qoʻshgach, katalog avtomatik toʻldiriladi.',
      addFirstMovie: 'Birinchi filmni qoʻshish',
      back: 'Orqaga',
    },
    favorites: {
      title: 'Saralangan filmlar',
      subtitle: 'Barcha qurilmalarda sinxronlashtirilgan shaxsiy toʻplamingiz.',
      emptyTitle: 'Saralanganlar roʻyxati boʻsh',
      emptyBody: 'Yoqqan filmlarni saqlab qoʻyish uchun film sahifasidagi "Saralanganlarga qoʻshish" tugmasini bosing.',
      signInRequired: 'Saralangan filmlaringizni koʻrish uchun hisobingizga kiring.',
    },
    top: {
      title: 'Top filmlar reytingi',
      subtitle: 'Haqiqiy koʻrishlar, qidiruvlar va foydalanuvchi baholari asosida hisoblangan roʻyxatlar.',
      weekly: 'Haftalik Top 10',
      monthly: 'Oylik Top 10',
      allTime: 'Barcha davrlar Top 10',
      mostSearched: 'Eng koʻp qidirilgan',
      highestRated: 'Eng yuqori baholangan',
      recentlyAdded: 'Yaqinda qoʻshilgan',
      noData: 'Bu boʻlimda hali yetarli maʼlumot yoʻq.',
    },
    premium: {
      title: 'PLAYX KINO Premium',
      subtitle: 'Reklamasiz tajriba, eksklyuziv kategoriyalar va kengaytirilgan saralanganlar limiti.',
      activeUntil: 'Premium amal qilish muddati',
      noPlans: 'Hozircha faol Premium tariflari qoʻshilmagan.',
      perksTitle: 'Premium afzalliklari',
      perk1: 'Maxsus Premium nishoni va profil maqomi',
      perk2: 'Sayt va botda reklamasiz tomosha katalogi',
      perk3: 'Eksklyuziv Premium filmlar va kategoriyalarga kirish',
      perk4: 'Kengaytirilgan saralanganlar limiti',
      selectPlan: 'Tarifni tanlash',
      paymentModalTitle: 'Toʻlov soʻrovini yuborish',
      paymentMethod: 'Toʻlov usuli',
      referenceNote: 'Chek raqami yoki izoh',
      referencePlaceholder: 'Masalan: Click / Payme tranzaksiya ID...',
      submitPayment: 'Soʻrov yuborish',
      paymentSubmitted: 'Toʻlov soʻrovingiz qabul qilindi. Administrator tasdiqlagach Premium faollashtiriladi.',
      pendingNotice: 'Barcha toʻlovlar administrator tomonidan xavfsiz tekshirilgandan soʻng faollashtiriladi.',
      days: 'kun',
      uzs: "so'm",
      myPayments: 'Mening toʻlovlarim',
      statusPending: 'Kutilmoqda',
      statusVerified: 'Tasdiqlangan',
      statusRejected: 'Rad etilgan',
    },
    profile: {
      title: 'Shaxsiy profil',
      displayName: 'Koʻrsatiladigan ism',
      username: 'Foydalanuvchi nomi',
      telegramId: 'Telegram ID',
      languagePref: 'Interfeys tili',
      joinedAt: 'Roʻyxatdan oʻtgan sana',
      membership: 'Obuna maqomi',
      saveProfile: 'Oʻzgarishlarni saqlash',
      profileSaved: 'Profil yangilandi',
      referralTitle: 'Referal dasturi',
      referralSubtitle: 'Doʻstlaringizni taklif qiling va bonus kunlariga ega boʻling.',
      referralLink: 'Sizning referal havolangiz',
      copyLink: 'Nusxalash',
      invitedCount: 'Taklif qilinganlar',
      favoritesCount: 'Saralangan filmlar',
      searchHistoryTitle: 'Qidiruv tarixi',
      noHistory: 'Qidiruv tarixi hozircha boʻsh.',
    },
    common: {
      loading: 'Yuklanmoqda...',
      save: 'Saqlash',
      cancel: 'Bekor qilish',
      delete: 'Oʻchirish',
      edit: 'Tahrirlash',
      create: 'Yaratish',
      preview: 'Koʻrib chiqish',
      confirm: 'Tasdiqlash',
      close: 'Yopish',
      enabled: 'Faol',
      disabled: 'Oʻchirilgan',
      error: 'Xatolik yuz berdi',
      retry: 'Qayta urinish',
      optional: 'ixtiyoriy',
      all: 'Barchasi',
      actions: 'Amallar',
      openTelegram: 'Telegramda ochish',
      premiumOnly: 'Premium',
      freeAccess: 'Bepul',
    },
    admin: {
      title: 'Boshqaruv paneli',
      accessDeniedTitle: 'Kirish taqiqlangan',
      accessDeniedBody: 'Bu boʻlim faqat tasdiqlangan PLAYX KINO administratorlari uchun ochiq.',
      tabs: {
        overview: 'Umumiy',
        movies: 'Filmlar',
        addMovie: 'Film qoʻshish',
        categories: 'Kategoriyalar',
        channels: 'Telegram kanallar',
        users: 'Foydalanuvchilar',
        premium: 'Premium va toʻlov',
        ads: 'Reklamalar',
        referrals: 'Referallar',
        ratings: 'Reytinglar',
        analytics: 'Statistika',
        broadcast: 'Xabar tarqatish',
        settings: 'Sozlamalar',
      },
    },
    setup: {
      title: 'Telegram bot integratsiyasi qoʻllanmasi',
      subtitle: 'BotFather, movie kanal, majburiy obuna kanallari va webhook sozlash boʻyicha toʻliq yoʻriqnoma.',
    },
    footer: {
      tagline: 'Telegram kanali orqali filmlarni tezkor qidirish va tomosha qilish platformasi.',
      copyright: '© 2026 PLAYX KINO. Barcha huquqlar himoyalangan.',
    },
  },
  ru: {
    brand: 'PLAYX KINO',
    nav: {
      home: 'Главная',
      movies: 'Фильмы',
      categories: 'Категории',
      favorites: 'Избранное',
      top: 'Топ фильмов',
      ratings: 'Рейтинги',
      premium: 'Premium',
      profile: 'Профиль',
      admin: 'Админ',
      setup: 'Настройка бота',
    },
    auth: {
      signIn: 'Войти',
      signOut: 'Выйти',
      signInPromptTitle: 'Войдите в аккаунт',
      signInPromptBody: 'Войдите через Google, чтобы синхронизировать избранное, оценки, историю поиска и реферальные ссылки.',
      signingIn: 'Вход...',
      adminBadge: 'Администратор',
      premiumBadge: 'Premium',
      memberBadge: 'Участник',
    },
    hero: {
      kicker: 'Официальный Telegram-каталог кино',
      title: 'Находите любимые фильмы по коду за секунду',
      subtitle: 'Премиальный каталог фильмов на узбекском и русском языках. Каждый фильм открывает точный пост в официальном Telegram-канале.',
      searchPlaceholder: 'Введите название фильма или код (например: PX-1042)...',
      searchByTitle: 'По названию',
      searchByCode: 'По коду',
      searchBtn: 'Найти',
      exploreCatalog: 'Открыть каталог',
      botDocs: 'Настройка Telegram-бота',
      statMovies: 'Фильмов',
      statCategories: 'Категорий',
      statChannels: 'Каналов подписки',
      statRatings: 'Оценок',
    },
    sections: {
      featured: 'Рекомендуемые фильмы',
      newReleases: 'Новинки',
      popular: 'Популярные фильмы',
      topRated: 'Высокий рейтинг',
      recentlyAdded: 'Недавно добавленные',
      categories: 'Категории',
      premiumSection: 'Раздел Premium',
      allMovies: 'Все фильмы',
      genreShowcase: 'Основные жанры',
      sponsored: 'Реклама',
    },
    search: {
      resultsFor: 'Результаты поиска',
      recentSearches: 'Недавние запросы',
      clearHistory: 'Очистить историю',
      noResultsTitle: 'Фильмы не найдены',
      noResultsBody: 'Попробуйте другое название или введите точный код фильма.',
      exactCodeMatch: 'Точное совпадение по коду',
      page: 'Страница',
      prev: 'Назад',
      next: 'Далее',
      allCategories: 'Все жанры',
      sortNewest: 'Сначала новые',
      sortPopular: 'По популярности',
      sortRating: 'По рейтингу',
    },
    movie: {
      watchMovie: 'СМОТРЕТЬ ФИЛЬМ',
      addToFavorites: 'В избранное',
      removeFromFavorites: 'Убрать из избранного',
      rateMovie: 'Оценить',
      shareMovie: 'Поделиться',
      copied: 'Ссылка скопирована',
      codeLabel: 'Код фильма',
      yearLabel: 'Год выхода',
      durationLabel: 'Длительность',
      languageLabel: 'Язык',
      ratingLabel: 'Средний рейтинг',
      viewsLabel: 'Просмотры',
      opensLabel: 'Переходы в Telegram',
      genresLabel: 'Жанры',
      telegramSource: 'Источник в Telegram',
      yourRating: 'Ваша оценка',
      ratingSaved: 'Оценка сохранена',
      favoriteAdded: 'Добавлено в избранное',
      favoriteRemoved: 'Удалено из избранного',
      favoritesLimitReached: 'Достигнут лимит избранного. Оформите Premium для большего места.',
      premiumRequired: 'Этот фильм доступен только подписчикам Premium.',
      goToPremium: 'Перейти к Premium',
      noMoviesTitle: 'В каталоге пока нет фильмов',
      noMoviesBody: 'Как только администратор добавит фильм со ссылкой на реальный пост в Telegram-канале, он появится здесь.',
      addFirstMovie: 'Добавить первый фильм',
      back: 'Назад',
    },
    favorites: {
      title: 'Избранные фильмы',
      subtitle: 'Ваша личная коллекция, синхронизированная между устройствами.',
      emptyTitle: 'Список избранного пуст',
      emptyBody: 'Нажмите «В избранное» на странице фильма, чтобы сохранить его здесь.',
      signInRequired: 'Войдите в аккаунт, чтобы увидеть избранные фильмы.',
    },
    top: {
      title: 'Рейтинг топ-фильмов',
      subtitle: 'Подборки рассчитываются по реальным просмотрам, поискам и оценкам зрителей.',
      weekly: 'Топ-10 недели',
      monthly: 'Топ-10 месяца',
      allTime: 'Топ-10 за всё время',
      mostSearched: 'Самые искомые',
      highestRated: 'Высший рейтинг',
      recentlyAdded: 'Недавно добавленные',
      noData: 'В этом разделе пока недостаточно данных.',
    },
    premium: {
      title: 'PLAYX KINO Premium',
      subtitle: 'Просмотр каталога без рекламы, эксклюзивные категории и расширенный лимит избранного.',
      activeUntil: 'Premium активен до',
      noPlans: 'Активные тарифы Premium пока не добавлены.',
      perksTitle: 'Преимущества Premium',
      perk1: 'Значок Premium и особый статус профиля',
      perk2: 'Каталог без рекламных баннеров',
      perk3: 'Доступ к эксклюзивным категориям и фильмам',
      perk4: 'Увеличенный лимит избранных фильмов',
      selectPlan: 'Выбрать тариф',
      paymentModalTitle: 'Отправка заявки на оплату',
      paymentMethod: 'Способ оплаты',
      referenceNote: 'Номер чека или комментарий',
      referencePlaceholder: 'Например: ID транзакции Click / Payme...',
      submitPayment: 'Отправить заявку',
      paymentSubmitted: 'Заявка принята. Premium активируется после проверки администратором.',
      pendingNotice: 'Все платежи проверяются администратором вручную перед активацией.',
      days: 'дн.',
      uzs: 'сум',
      myPayments: 'Мои платежи',
      statusPending: 'На проверке',
      statusVerified: 'Подтверждён',
      statusRejected: 'Отклонён',
    },
    profile: {
      title: 'Личный профиль',
      displayName: 'Отображаемое имя',
      username: 'Имя пользователя',
      telegramId: 'Telegram ID',
      languagePref: 'Язык интерфейса',
      joinedAt: 'Дата регистрации',
      membership: 'Статус подписки',
      saveProfile: 'Сохранить изменения',
      profileSaved: 'Профиль обновлён',
      referralTitle: 'Реферальная система',
      referralSubtitle: 'Приглашайте друзей и получайте бонусные дни.',
      referralLink: 'Ваша реферальная ссылка',
      copyLink: 'Копировать',
      invitedCount: 'Приглашено друзей',
      favoritesCount: 'В избранном',
      searchHistoryTitle: 'История поиска',
      noHistory: 'История поиска пока пуста.',
    },
    common: {
      loading: 'Загрузка...',
      save: 'Сохранить',
      cancel: 'Отмена',
      delete: 'Удалить',
      edit: 'Изменить',
      create: 'Создать',
      preview: 'Предпросмотр',
      confirm: 'Подтвердить',
      close: 'Закрыть',
      enabled: 'Активен',
      disabled: 'Отключён',
      error: 'Произошла ошибка',
      retry: 'Повторить',
      optional: 'необязательно',
      all: 'Все',
      actions: 'Действия',
      openTelegram: 'Открыть в Telegram',
      premiumOnly: 'Premium',
      freeAccess: 'Бесплатно',
    },
    admin: {
      title: 'Панель администратора',
      accessDeniedTitle: 'Доступ ограничен',
      accessDeniedBody: 'Этот раздел доступен только подтверждённым администраторам PLAYX KINO.',
      tabs: {
        overview: 'Обзор',
        movies: 'Фильмы',
        addMovie: 'Добавить фильм',
        categories: 'Категории',
        channels: 'Telegram-каналы',
        users: 'Пользователи',
        premium: 'Premium и оплаты',
        ads: 'Реклама',
        referrals: 'Рефералы',
        ratings: 'Оценки',
        analytics: 'Аналитика',
        broadcast: 'Рассылка',
        settings: 'Настройки',
      },
    },
    setup: {
      title: 'Руководство по настройке Telegram-бота',
      subtitle: 'Пошаговая инструкция по BotFather, каналу фильмов, обязательной подписке и webhook.',
    },
    footer: {
      tagline: 'Платформа для быстрого поиска и просмотра фильмов через Telegram-канал.',
      copyright: '© 2026 PLAYX KINO. Все права защищены.',
    },
  },
};
