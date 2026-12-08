// Мысли мухи человеческим языком (разбор Fable 27.11, п.7): не мс и «оценила N ходов», а что делает выбранный ею ход.
// Честно: слова — из тех же датчиков хода, по которым она выбирала (sensors-v2 для Линий, tetFeatures для Тетколора),
// и из её же выбора: сколько вариантов было и бросала ли монетку между равными. Решение мухи эти слова не меняют.
import {t} from './i18n.mjs?v=19';
const r5=v=>Math.round(v*5);
export function mysliLines(d){const f=d.f||[],posle=r5(f[0]),gorit=f[1]>0,razryv=r5(f[2]),bomba=Math.round((f[7]||0)*9),dzhoker=f[6]>0;
  let s=bomba?t('mBomba',bomba):gorit?t('mPyaterka'):posle===4?t('mChetvyorka'):posle===3?t('mTroyka'):razryv>=3&&posle<razryv?t('mZhertva',razryv)
    :dzhoker?t('mDzhoker'):(f[3]||0)>0?t('mRyadom'):t('mMesto');
  return s+' · '+(d.ties>1?t('mMonetka',d.ties,d.n):t('mVybrala',d.n))}
export function mysliTet(d){const f=d.f||[],sgorit=Math.round((f[0]||0)*9),kaskad=Math.round((f[1]||0)*3),vys=f[4]||0,dyry=Math.round((f[5]||0)*10),svoi=Math.round((f[6]||0)*8);
  let s=kaskad>1?t('mKaskad',sgorit):sgorit>0?t('mSzhigayu',sgorit):vys>.7?t('mTesno'):svoi>=2?t('mKSvoim'):dyry>0?t('mDyra'):t('mNizko');
  return s+' · '+(d.ties>1?t('mMonetka',d.ties,d.n):t('mVybrala',d.n))}
