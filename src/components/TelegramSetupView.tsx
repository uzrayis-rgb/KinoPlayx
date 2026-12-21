import { Copy, Check } from 'lucide-react';
import { useState } from 'react';
import type { AppLanguage } from '../lib/types';

interface TelegramSetupViewProps {
  lang: AppLanguage;
}

const STEPS_UZ = [
  {
    num: '01',
    title: 'BotFather orqali Telegram bot yaratish',
    body: "Telegramda @BotFather botini oching, /newbot buyrug'ini yuboring, bot nomini PLAYX KINO deb kiriting va unik username tanlang (masalan: playxkino_bot). Olingan HTTP API tokenni hech kimga bermang va frontend kodiga yozmang.",
  },
  {
    num: '02',
    title: 'Server muhitiga maxfiy tokenlarni qo‘shish',
    body: "AI Studio Secrets paneli yoki server .env fayliga quyidagi o'zgaruvchilarni kiriting:",
    code: `TELEGRAM_BOT_TOKEN=123456:ABC...\nTELEGRAM_BOT_USERNAME=playxkino_bot\nTELEGRAM_WEBHOOK_SECRET=tasodifiy_maxfiy_kalit\nTELEGRAM_MODE=auto\nAPP_URL=https://sizning-servis.onrender.com\nADMIN_EMAIL=uzrayis@gmail.com`,
  },
  {
    num: '03',
    title: 'Filmlar uchun Telegram kanal yaratish',
    body: "Asosiy kino kanalini yarating va barcha video fayllarni to'g'ridan-to'g'ri shu kanalga yuklang. Platforma video fayllarni serverda saqlamaydi — faqat kanal ID, xabar ID va aniq post havolasi saqlanadi (masalan: https://t.me/kanal_nomi/42 yoki shaxsiy kanal uchun https://t.me/c/1234567890/42).",
  },
  {
    num: '04',
    title: 'Botni kanallarga administrator qilish',
    body: "Kino kanalingiz va barcha majburiy obuna kanallariga PLAYX KINO botini administrator sifatida qo'shing (foydalanuvchi obunasini getChatMember orqali tekshirish uchun administrator huquqi shart).",
  },
  {
    num: '05',
    title: 'Majburiy obuna kanallarini Admin panelda qo‘shish',
    body: "Admin → Telegram kanallar bo'limiga o'ting, har bir kanalning @username yoki -100... ID sini va rasmiy taklif havolasini kiriting. \"Bot huquqini tekshirish\" tugmasi orqali real Telegram API tekshiruvini bajaring.",
  },
  {
    num: '06',
    title: 'Telegram webhookni ulash',
    body: "Platformangiz HTTPS manzilga deploy qilingandan so'ng Admin → Sozlamalar bo'limida Webhook URL (https://sizning-domen.com/api/telegram/webhook) manzilini kiriting va \"Webhookni sozlash\" tugmasini bosing.",
  },
  {
    num: '07',
    title: 'Birinchi filmni qo‘shish va sinash',
    body: "Admin → Film qo'shish bo'limida haqiqiy Telegram post havolasi, O'zbek va Rus tillaridagi nomlar, tavsif, janr, yil va poster havolasini kiriting. Saqlangan film darhol saytda va Telegram bot qidiruvida paydo bo'ladi.",
  },
];

const STEPS_RU = [
  {
    num: '01',
    title: 'Создание бота через @BotFather',
    body: 'Откройте @BotFather в Telegram, отправьте /newbot, укажите имя PLAYX KINO и уникальный username (например: playxkino_bot). Полученный токен храните только на сервере и никогда не размещайте в коде фронтенда.',
  },
  {
    num: '02',
    title: 'Настройка секретов на сервере',
    body: 'Добавьте следующие переменные окружения в панель Secrets или файл .env на сервере:',
    code: `TELEGRAM_BOT_TOKEN=123456:ABC...\nTELEGRAM_BOT_USERNAME=playxkino_bot\nTELEGRAM_WEBHOOK_SECRET=random_secret_key_change_me\nTELEGRAM_MODE=auto\nAPP_URL=https://ваш-сервис.onrender.com\nADMIN_EMAIL=uzrayis@gmail.com`,
  },
  {
    num: '03',
    title: 'Создание Telegram-канала для фильмов',
    body: 'Загружайте видеофайлы напрямую в свой Telegram-канал. Платформа не хранит видео — сохраняются только ID канала, ID сообщения и точная ссылка на пост (например: https://t.me/channel_name/42 или https://t.me/c/1234567890/42 для приватных каналов).',
  },
  {
    num: '04',
    title: 'Назначение бота администратором каналов',
    body: 'Добавьте бота PLAYX KINO администратором во все каналы обязательной подписки. Это необходимо для реальной проверки подписки через Telegram getChatMember.',
  },
  {
    num: '05',
    title: 'Добавление обязательных каналов в админ-панели',
    body: 'Перейдите в Админ → Telegram-каналы, укажите @username или ID (-100...) и пригласительную ссылку. Проверьте права бота кнопкой реальной проверки.',
  },
  {
    num: '06',
    title: 'Подключение Webhook',
    body: 'После публикации приложения по HTTPS перейдите в Админ → Настройки, укажите URL webhook (https://ваш-домен.com/api/telegram/webhook) и нажмите «Установить webhook».',
  },
  {
    num: '07',
    title: 'Добавление первого фильма',
    body: 'Откройте Админ → Добавить фильм, вставьте реальную ссылку на пост в Telegram, заполните названия и описания на узбекском и русском языках, выберите жанры и сохраните. Фильм сразу появится на сайте и в поиске бота.',
  },
];

export function TelegramSetupView({ lang }: TelegramSetupViewProps) {
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null);
  const steps = lang === 'uz' ? STEPS_UZ : STEPS_RU;

  const copyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIdx(id);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="mb-10">
        <p className="text-xs font-semibold tracking-wider text-[#D4A84F]">
          {lang === 'uz' ? 'Integratsiya qoʻllanmasi' : 'Руководство по интеграции'}
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-[#F5F5F7]">
          {lang === 'uz'
            ? 'Telegram bot va kanal sozlamalari'
            : 'Настройка Telegram-бота и канала'}
        </h1>
        <p className="mt-3 text-[15px] text-[#9A9AA6] max-w-[65ch]">
          {lang === 'uz'
            ? 'Barcha maxfiy tokenlar faqat server qismida (Express backend) ishlatiladi. Frontend kodida hech qanday bot token saqlanmaydi.'
            : 'Все секретные токены используются исключительно на сервере (Express backend). Во фронтенде нет ни одного токена бота.'}
        </p>
      </div>

      <div className="divide-y divide-[#26262F] border-y border-[#26262F]">
        {steps.map((step) => (
          <section key={step.num} className="py-7 grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-2 font-display text-3xl text-[#C81E2B] tabular-nums">
              {step.num}
            </div>
            <div className="md:col-span-10">
              <h2 className="text-lg font-semibold text-[#F5F5F7]">{step.title}</h2>
              <p className="mt-2 text-sm text-[#9A9AA6] leading-relaxed max-w-[65ch]">
                {step.body}
              </p>
              {step.code ? (
                <div className="mt-4 relative rounded-lg bg-[#111115] border border-[#26262F] p-4">
                  <pre className="font-mono text-xs text-[#F5F5F7]/90 overflow-x-auto leading-relaxed">
                    {step.code}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyCode(step.num, step.code!)}
                    className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#18181F] hover:bg-[#26262F] text-xs text-[#F5F5F7] transition-colors cursor-pointer"
                  >
                    {copiedIdx === step.num ? (
                      <Check className="w-3.5 h-3.5 text-[#D4A84F]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedIdx === step.num ? 'OK' : lang === 'uz' ? 'Nusxa' : 'Копия'}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
