import { ArrowLeft, Clock, Lock, RefreshCw, AlertCircle } from 'lucide-react';
import type { AppLanguage } from '../lib/types';
import {
  hapticImpact,
  openTelegramLinkSafe,
  type MissingMandatoryChannel,
} from '../lib/telegramWebApp';
import { FilmplayxLogo } from './FilmplayxLogo';

interface SubscriptionGateProps {
  lang?: AppLanguage;
  userName?: string;
  movieTitle?: string;
  missingChannels: MissingMandatoryChannel[];
  verifying: boolean;
  errorMessage?: string | null;
  hasPendingRequest?: boolean;
  hasConfigErrors?: boolean;
  onBack?: () => void;
  onVerify: () => void;
}

export function SubscriptionGate({
  userName,
  movieTitle,
  missingChannels,
  verifying,
  errorMessage,
  hasPendingRequest,
  hasConfigErrors,
  onBack,
  onVerify,
}: SubscriptionGateProps) {
  const typeLabel = (channelType?: MissingMandatoryChannel['channelType']) => {
    if (channelType === 'join_request') return 'So‘rov orqali kanal';
    if (channelType === 'private') return 'Yopiq kanal';
    return 'Ochiq kanal';
  };

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col">
      <header className="sticky top-0 z-30 h-[52px] bg-[#08080A]/94 backdrop-blur-md border-b border-[#26262F] px-4 flex items-center justify-between">
        {onBack ? (
          <button
            type="button"
            onClick={() => {
              hapticImpact('light');
              onBack();
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] pr-3 text-sm text-[#9A9AA6] hover:text-[#F5F5F7] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Katalog</span>
          </button>
        ) : (
          <div className="w-12" />
        )}
        <FilmplayxLogo size="sm" />
        <div className="w-12" />
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-8 flex flex-col justify-center">
        <div className="rounded-2xl bg-[#111115] border border-[#26262F] p-5 sm:p-7">
          <div className="w-12 h-12 rounded-xl bg-[#C81E2B]/15 border border-[#C81E2B]/40 flex items-center justify-center mb-5">
            <Lock className="w-5 h-5 text-[#E11D2E]" />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F7] leading-tight">
            Obunani tasdiqlang
          </h1>

          <p className="mt-2.5 text-sm text-[#9A9AA6] leading-relaxed">
            {userName ? (
              <span className="text-[#F5F5F7] font-medium">{userName}, </span>
            ) : null}
            {movieTitle ? (
              <>
                <span className="text-[#F5F5F7] font-medium">«{movieTitle}»</span> filmini tomosha qilish uchun quyidagi majburiy kanallarga obuna bo‘ling.
              </>
            ) : (
              'Filmni tomosha qilish uchun quyidagi majburiy kanallarga obuna bo‘ling.'
            )}
          </p>

          {hasPendingRequest ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#1F1A10] border border-[#D4A84F]/40 p-3.5 text-xs sm:text-sm text-[#FDE68A] leading-relaxed">
              <Clock className="w-4 h-4 text-[#D4A84F] shrink-0 mt-0.5" />
              <span>
                ⏳ Arizangiz ko‘rib chiqilmoqda. Kanal administratori tasdiqlashini kuting.
              </span>
            </div>
          ) : null}

          <div className="mt-6 space-y-3">
            {missingChannels.map((ch) => {
              const isPending = ch.status === 'pending_approval';
              return (
                <div
                  key={ch.id}
                  className="rounded-xl bg-[#0B0B0E] border border-[#26262F] p-4 space-y-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F5F5F7] truncate">
                      {ch.title}
                    </div>
                    <div className="mt-0.5 text-xs text-[#9A9AA6]">
                      {typeLabel(ch.channelType)}
                    </div>
                  </div>

                  {isPending ? (
                    <div className="flex items-start gap-2 text-xs text-[#FDE68A] leading-relaxed">
                      <Clock className="w-3.5 h-3.5 text-[#D4A84F] shrink-0 mt-0.5" />
                      <span>
                        ⏳ Arizangiz ko‘rib chiqilmoqda. Kanal administratori tasdiqlashini kuting.
                      </span>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      hapticImpact('light');
                      openTelegramLinkSafe(ch.inviteUrl);
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#18181F] hover:bg-[#22222C] border border-[#32323E] hover:border-[#C81E2B]/60 text-[#F5F5F7] text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    <span>📢 Kanalga obuna bo‘lish</span>
                  </button>
                </div>
              );
            })}
          </div>

          {errorMessage && !hasPendingRequest ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#2A1014] border border-[#C81E2B]/50 p-3 text-xs text-[#FECACA]">
              <AlertCircle className="w-4 h-4 text-[#E11D2E] shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {hasConfigErrors ? (
            <p className="mt-3 text-xs text-[#D4A84F]/90 leading-relaxed">
              Eslatma: Kanal administratoriga bot huquqlarini tekshirish tavsiya etiladi.
            </p>
          ) : null}

          <button
            type="button"
            disabled={verifying}
            onClick={() => {
              hapticImpact('medium');
              onVerify();
            }}
            className="mt-6 w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] active:scale-[0.99] text-white text-sm font-bold rounded-xl transition-all cursor-pointer disabled:opacity-60"
          >
            {verifying ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
            <span>{verifying ? 'Tekshirilmoqda...' : '🔄 Tekshirish'}</span>
          </button>
        </div>
      </main>
    </div>
  );
}
