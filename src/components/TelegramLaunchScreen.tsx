import { Send, Shield } from 'lucide-react';
import type { AppLanguage } from '../lib/types';

interface TelegramLaunchScreenProps {
  lang: AppLanguage;
  botUsername?: string;
  onChangeLang: (lang: AppLanguage) => void;
  onOpenAdmin: () => void;
}

export function TelegramLaunchScreen({
  lang,
  botUsername,
  onChangeLang,
  onOpenAdmin,
}: TelegramLaunchScreenProps) {
  const isUz = lang === 'uz';
  const cleanBot = (botUsername || '').trim().replace(/^@/, '');
  const botUrl = cleanBot ? `https://t.me/${cleanBot}` : '';

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col justify-between px-4 py-8">
      <div className="max-w-md w-full mx-auto flex items-center justify-between">
        <div className="font-display text-2xl font-bold tracking-wider">
          PLAYX <span className="text-[#C81E2B]">KINO</span>
        </div>
        <div className="inline-flex items-center border border-[#26262F] rounded-lg overflow-hidden text-xs font-semibold">
          <button
            type="button"
            onClick={() => onChangeLang('uz')}
            className={`px-3 py-1.5 min-h-[36px] transition-colors cursor-pointer ${
              isUz ? 'bg-[#18181F] text-[#F5F5F7]' : 'text-[#9A9AA6]'
            }`}
          >
            UZ
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('ru')}
            className={`px-3 py-1.5 min-h-[36px] transition-colors cursor-pointer ${
              !isUz ? 'bg-[#18181F] text-[#F5F5F7]' : 'text-[#9A9AA6]'
            }`}
          >
            RU
          </button>
        </div>
      </div>

      <main className="max-w-md w-full mx-auto my-auto py-12">
        <div className="rounded-2xl bg-[#111115] border border-[#26262F] p-7 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#C81E2B]/15 border border-[#C81E2B]/40 flex items-center justify-center mx-auto mb-5">
            <Send className="w-5 h-5 text-[#C81E2B]" />
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F5F5F7]">
            {isUz ? 'Telegram Mini App' : 'Telegram Mini App'}
          </h1>
          <p className="mt-3 text-sm text-[#9A9AA6] leading-relaxed">
            {isUz
              ? 'PLAYX KINO faqat Telegram ichida ishlaydi. Filmlarni ko‘rish uchun rasmiy botni oching va "PLAYX KINO’ni ochish" tugmasini bosing.'
              : 'PLAYX KINO работает внутри Telegram. Откройте официального бота и нажмите кнопку «Открыть PLAYX KINO», чтобы смотреть фильмы.'}
          </p>

          {botUrl ? (
            <a
              href={botUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-xl transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>
                {isUz ? 'Telegram’da ochish' : 'Открыть в Telegram'}
              </span>
            </a>
          ) : (
            <p className="mt-6 text-xs text-[#D4A84F]">
              {isUz
                ? 'Bot username server sozlamalarida (TELEGRAM_BOT_USERNAME) kiritilmagan.'
                : 'Имя бота (TELEGRAM_BOT_USERNAME) не указано в настройках сервера.'}
            </p>
          )}

          {cleanBot ? (
            <p className="mt-3 font-mono text-xs text-[#9A9AA6]">@{cleanBot}</p>
          ) : null}
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto flex items-center justify-between text-xs text-[#9A9AA6]">
        <span>© 2026 PLAYX KINO</span>
        <button
          type="button"
          onClick={onOpenAdmin}
          className="inline-flex items-center gap-1.5 text-[#9A9AA6] hover:text-[#D4A84F] transition-colors cursor-pointer"
        >
          <Shield className="w-3.5 h-3.5" />
          <span>{isUz ? 'Admin panel' : 'Админ-панель'}</span>
        </button>
      </footer>
    </div>
  );
}
