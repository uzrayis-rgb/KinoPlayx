import { CheckCircle2, Lock, Megaphone, RefreshCw, AlertCircle } from 'lucide-react';
import type { AppLanguage } from '../lib/types';
import {
  hapticImpact,
  openTelegramLinkSafe,
  type MissingMandatoryChannel,
} from '../lib/telegramWebApp';

interface SubscriptionGateProps {
  lang: AppLanguage;
  userName?: string;
  missingChannels: MissingMandatoryChannel[];
  verifying: boolean;
  errorMessage?: string | null;
  hasConfigErrors?: boolean;
  onChangeLang: (lang: AppLanguage) => void;
  onVerify: () => void;
}

export function SubscriptionGate({
  lang,
  userName,
  missingChannels,
  verifying,
  errorMessage,
  hasConfigErrors,
  onChangeLang,
  onVerify,
}: SubscriptionGateProps) {
  const isUz = lang === 'uz';

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col justify-between px-4 py-8 pb-safe">
      <div className="max-w-md w-full mx-auto">
        {/* Top bar inside gate */}
        <div className="flex items-center justify-between mb-10">
          <div className="font-display text-2xl font-bold tracking-wider text-[#F5F5F7]">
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

        {/* Lock hero */}
        <div className="rounded-2xl bg-[#111115] border border-[#26262F] p-6 sm:p-7">
          <div className="w-12 h-12 rounded-xl bg-[#C81E2B]/15 border border-[#C81E2B]/40 flex items-center justify-center mb-5">
            <Lock className="w-6 h-6 text-[#C81E2B]" />
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F5F5F7] leading-tight">
            {isUz ? 'Majburiy kanal obunasi' : 'Обязательная подписка'}
          </h1>
          <p className="mt-2.5 text-sm text-[#9A9AA6] leading-relaxed">
            {userName ? (
              <span className="text-[#F5F5F7] font-medium">{userName}, </span>
            ) : null}
            {isUz
              ? "PLAYX KINO Mini App katalogini ochish uchun quyidagi rasmiy kanallarga a'zo bo'ling. Obuna serverda avtomatik tekshiriladi."
              : 'Чтобы открыть каталог PLAYX KINO Mini App, подпишитесь на все обязательные каналы. Проверка выполняется на сервере.'}
          </p>

          {/* Missing channels list */}
          {missingChannels.length > 0 ? (
            <div className="mt-6 space-y-2.5">
              <div className="text-xs font-medium text-[#D4A84F] tabular-nums">
                {isUz
                  ? `Qolgan kanallar: ${missingChannels.length}`
                  : `Осталось каналов: ${missingChannels.length}`}
              </div>
              {missingChannels.map((ch) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0B0E] border border-[#26262F] px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F5F5F7] truncate">
                      {ch.title}
                    </div>
                    <div className="text-xs font-mono text-[#9A9AA6] truncate">
                      {ch.channelId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      hapticImpact('light');
                      openTelegramLinkSafe(ch.inviteUrl);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] bg-[#18181F] hover:bg-[#26262F] border border-[#D4A84F]/50 text-[#D4A84F] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    <span>{isUz ? 'Aʼzo boʻlish' : 'Вступить'}</span>
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {errorMessage ? (
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#2A1014] border border-[#C81E2B]/60 p-3 text-xs text-[#F5F5F7]">
              <AlertCircle className="w-4 h-4 text-[#C81E2B] shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {hasConfigErrors ? (
            <p className="mt-3 text-xs text-[#D4A84F]/90 leading-relaxed">
              {isUz
                ? "Eslatma: Ba'zi kanallarda bot administrator huquqlari tekshirilishi kerak."
                : 'Примечание: в некоторых каналах администратору нужно проверить права бота.'}
            </p>
          ) : null}

          <button
            type="button"
            disabled={verifying}
            onClick={() => {
              hapticImpact('medium');
              onVerify();
            }}
            className="mt-6 w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
          >
            {verifying ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>
              {verifying
                ? isUz
                  ? 'Tekshirilmoqda...'
                  : 'Проверка...'
                : isUz
                ? 'OBUNANI TEKSHIRISH'
                : 'ПРОВЕРИТЬ ПОДПИСКУ'}
            </span>
          </button>
        </div>
      </div>

      <p className="text-center text-xs text-[#9A9AA6] mt-8">
        {isUz
          ? '© 2026 PLAYX KINO · Telegram Mini App'
          : '© 2026 PLAYX KINO · Telegram Mini App'}
      </p>
    </div>
  );
}
