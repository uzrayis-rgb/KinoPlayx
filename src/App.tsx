import { useEffect, useState } from 'react';
import { ExternalLink, Send } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FilmplayxLogo } from './components/FilmplayxLogo';

function TelegramBotRedirect() {
  const [botUsername, setBotUsername] = useState('PlayxFilm_bot');

  useEffect(() => {
    void fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { botUsername?: string } | null) => {
        if (data?.botUsername) {
          setBotUsername(data.botUsername.replace(/^@/, ''));
        }
      })
      .catch(() => {});
  }, []);

  const botUrl = `https://t.me/${botUsername}`;

  return (
    <main className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-[#111115] border border-[#26262F] p-8 sm:p-10 text-center shadow-2xl">
        <div className="flex justify-center mb-5">
          <FilmplayxLogo size="lg" />
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F7]">
          FILMPLAYX
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#9A9AA6]">
          FILMPLAYX to‘liq Telegram bot ichida ishlaydi. Kinolarni qidirish, kategoriyalarni ko‘rish va sevimlilarni saqlash uchun botga o‘ting.
        </p>

        <a
          href={botUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-7 inline-flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-[#C81E2B] hover:bg-[#A81622] px-6 py-3 text-sm font-bold text-white transition-colors"
        >
          <Send className="w-4 h-4" />
          <span>@{botUsername} ni ochish</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-80" />
        </a>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TelegramBotRedirect />
    </ErrorBoundary>
  );
}
