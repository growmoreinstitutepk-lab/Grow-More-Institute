import * as React from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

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
      className={`relative overflow-hidden rounded-2xl border border-[#37308B]/20 bg-gradient-to-r from-[#25205B] via-[#312A75] to-[#37308B] px-3.5 py-3 sm:px-5 sm:py-4 text-white shadow-xs ${className}`}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 text-white/5"
        viewBox="0 0 100 100"
        fill="none"
      >
        <polygon points="50,2 98,50 50,98 2,50" stroke="currentColor" strokeWidth="1.5" />
        <polygon points="50,14 86,50 50,86 14,50" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="50" cy="50" r="22" stroke="currentColor" strokeWidth="1.2" />
      </svg>

      <div className="relative flex flex-col gap-2.5 sm:gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-white/15 text-[#A5F3FC] shrink-0">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-1.5 font-semibold tracking-wide text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#FBBF24]" />
              <span>{current.surah}</span>
            </div>
            <div className="text-[11px] text-[#C4C2F0]">{current.theme}</div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="flex-1 text-center md:px-6"
          >
            <p
              dir="rtl"
              lang="ar"
              className="font-arabic text-lg sm:text-2xl font-bold leading-relaxed text-[#FEF3C7]"
            >
              {current.arabic}
            </p>
            <p
              dir="rtl"
              lang="ur"
              className="font-urdu mt-0.5 sm:mt-1 text-xs sm:text-base text-white/95"
            >
              {current.urdu}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous Ayat"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[40px] text-center font-mono text-[11px] text-[#C4C2F0] tabular-nums">
            {index + 1}/{VERIFIED_AYAT_LIST.length}
          </span>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next Ayat"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
