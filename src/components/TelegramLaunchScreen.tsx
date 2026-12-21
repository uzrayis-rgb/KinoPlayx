import { Send, Shield } from 'lucide-react';
import type { AppLanguage } from '../lib/types';
import { FilmplayxLogo } from './FilmplayxLogo';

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
      <div className="max-w-lg w-full mx-auto flex items-center justify-between">
        <FilmplayxLogo size="md" />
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

      <main className="max-w-lg w-full mx-auto my-auto py-8">
        <div className="rounded-2xl bg-[#111115] border border-[#26262F] overflow-hidden shadow-2xl">
          <div className="relative aspect-[16/9] w-full bg-[#08080A]">
            <img
              src="/filmplayx-welcome-banner.jpg"
              alt="FILMPLAYX — Kino olami bir joyda"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 sm:p-7 text-center">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F7]">
              {isUz ? 'Kino olami bir joyda' : 'Мир кино в одном месте'}
            </h1>
            <p className="mt-2.5 text-sm text-[#9A9AA6] leading-relaxed">
              {isUz
                ? "FILMPLAYX faqat Telegram ichida ishlaydi. Filmlar olamiga kirish uchun rasmiy botni oching va «FILMLAR OLAMIGA KIRISH» tugmasini bosing."
                : 'FILMPLAYX работает внутри Telegram. Откройте официального бота и нажмите кнопку «FILMLAR OLAMIGA KIRISH», чтобы войти в каталог.'}
            </p>

            {botUrl ? (
              <a
                href={botUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-xl transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isUz ? 'FILMLAR OLAMIGA KIRISH' : 'Открыть в Telegram'}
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
        </div>
      </main>

      <footer className="max-w-lg w-full mx-auto flex items-center justify-between text-xs text-[#9A9AA6]">
        <span>© 2026 FILMPLAYX</span>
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
