import * as React from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';

export interface QuranAyatItem {
  id: string;
  surah: string;
  arabic: string;
  urdu: string;
  theme: string;
}

const VERIFIED_AYAT_LIST: QuranAyatItem[] = [
  {
    id: 'taha_114',
    surah: 'Surah Taha • Ayat 114',
    arabic: 'رَبِّ زِدْنِي عِلْمًا',
    urdu: 'اے میرے رب! میرے علم میں اضافہ فرما۔',
    theme: 'Seeking Knowledge',
  },
  {
    id: 'mujadila_11',
    surah: 'Surah Al-Mujadila • Ayat 11',
    arabic: 'يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ',
    urdu: 'تم میں سے جو لوگ ایمان لائے اور جنہیں علم دیا گیا، اللہ ان کے درجات بلند فرمائے گا۔',
    theme: 'Honor of Knowledge',
  },
  {
    id: 'alaq_1_5',
    surah: 'Surah Al-Alaq • Ayat 1 & 5',
    arabic: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ ۝ عَلَّمَ الْإِنسَانَ مَا لَمْ يَعْلَمْ',
    urdu: 'اپنے رب کے نام سے پڑھو جس نے پیدا کیا، جس نے انسان کو وہ سکھایا جو وہ نہیں جانتا تھا۔',
    theme: 'First Revelation',
  },
  {
    id: 'zumar_9',
    surah: 'Surah Az-Zumar • Ayat 9',
    arabic: 'قُلْ هَلْ يَسْتَوِي الَّذِينَ يَعْلَمُونَ وَالَّذِينَ لَا يَعْلَمُونَ',
    urdu: 'فرما دیجیے: کیا جاننے والے اور نہ جاننے والے برابر ہو سکتے ہیں؟',
    theme: 'Excellence in Learning',
  },
  {
    id: 'baqarah_269',
    surah: 'Surah Al-Baqarah • Ayat 269',
    arabic: 'يُؤْتِي الْحِكْمَةَ مَن يَشَاءُ ۚ وَمَن يُؤْتَ الْحِكْمَةَ فَقَدْ أُوتِيَ خَيْرًا كَثِيرًا',
    urdu: 'اللہ جسے چاہتا ہے حکمت عطا فرماتا ہے، اور جسے حکمت ملی اسے بہت بڑی بھلائی مل گئی۔',
    theme: 'Wisdom & Insight',
  },
  {
    id: 'sharh_5_6',
    surah: 'Surah Ash-Sharh • Ayat 5–6',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    urdu: 'پس بے شک مشکل کے ساتھ آسانی ہے، بے شک ہر مشکل کے ساتھ آسانی ہے۔',
    theme: 'Perseverance & Hope',
  },
];

export function IslamicAyatBanner({ className = '' }: { className?: string }) {
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % VERIFIED_AYAT_LIST.length);
    }, 12000);
    return () => window.clearInterval(timer);
  }, []);

  const current = VERIFIED_AYAT_LIST[index];

  const handlePrev = () =>
    setIndex((prev) => (prev - 1 + VERIFIED_AYAT_LIST.length) % VERIFIED_AYAT_LIST.length);
  const handleNext = () => setIndex((prev) => (prev + 1) % VERIFIED_AYAT_LIST.length);

  return (
    <section
      aria-label="Daily Quranic Inspiration"
      className={`relative overflow-hidden rounded-xl border border-[#4F46E5]/25 bg-gradient-to-r from-[#2E2674] via-[#4338CA] to-[#0284C7] px-3 py-2 sm:px-4 sm:py-2.5 text-white shadow-xs ${className}`}
    >
      <div className="relative flex flex-col gap-1.5 md:flex-row md:items-center md:justify-between md:gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 text-[#BAE6FD] shrink-0">
              <BookOpen className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1 font-semibold text-white truncate">
                <Sparkles className="h-3 w-3 text-[#FDE68A] shrink-0" />
                <span className="truncate">{current.surah}</span>
              </div>
              <div className="text-[10px] text-[#C7D2FE] truncate">{current.theme}</div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 md:hidden">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous Ayat"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[32px] text-center font-mono text-[10px] text-[#C7D2FE] tabular-nums">
              {index + 1}/{VERIFIED_AYAT_LIST.length}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next Ayat"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div key={current.id} className="flex-1 text-center md:px-4">
          <p
            dir="rtl"
            lang="ar"
            className="font-arabic text-base sm:text-lg font-bold leading-snug text-[#FEF3C7]"
          >
            {current.arabic}
          </p>
          <p
            dir="rtl"
            lang="ur"
            className="font-urdu mt-0.5 text-[11px] sm:text-sm text-white/90 leading-snug"
          >
            {current.urdu}
          </p>
        </div>

        <div className="hidden md:flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous Ayat"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[34px] text-center font-mono text-[10px] text-[#C7D2FE] tabular-nums">
            {index + 1}/{VERIFIED_AYAT_LIST.length}
          </span>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next Ayat"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
