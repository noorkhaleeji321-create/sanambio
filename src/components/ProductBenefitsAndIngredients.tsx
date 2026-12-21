import React from 'react';
import { Leaf, Award, ShieldAlert, Sparkles, Check, HeartHandshake } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCachedImageUrl } from '../lib/videoUtils';

export const ProductBenefitsAndIngredients: React.FC = () => {
  const { settings, isMediaHydrated } = useStore();
  const lifestyleImg = isMediaHydrated ? getCachedImageUrl(settings.media?.lifestyleImage, '') : '';

  return (
    <section id="benefits" className="py-12 px-3.5 sm:px-6 lg:px-8 bg-white relative">
      <div className="max-w-6xl mx-auto w-full">
        
        {/* Section Header */}
        <div className="text-center mb-8 p-0 mr-0 -mt-[77px]">
          <span className="text-[10px] sm:text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full uppercase">
            المكونات والفعالية الموضعية
          </span>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 mt-2 mb-1.5">
            سر تركيبة كريم المعجزة (Miracle Cream)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            تركيبة مركزة من Afrique Soap للتدليك الموضعي للمفاصل والعضلات وراحة الركبتين والظهر والرقبة
          </p>
        </div>

        {/* 4 Feature Columns */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-8">
          
          <div className="bg-[#FDFBF7] p-4 rounded-2xl border-2 border-amber-300/80 border-r-4 border-r-amber-600 shadow-xs text-right hover:border-amber-500 transition-all">
            <div className="text-2xl mb-1.5">🌿</div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 mb-1">
              مستخلصات عشبية مركزة
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              تستهدف مواضع الإجهاد والتشنج لتهدئة المفاصل والعضلات بفعالية.
            </p>
          </div>

          <div className="bg-[#FDFBF7] p-4 rounded-2xl border-2 border-amber-300/80 border-r-4 border-r-amber-600 shadow-xs text-right hover:border-amber-500 transition-all">
            <div className="text-2xl mb-1.5">🌿</div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 mb-1">
              الأوكالبتوس وإكليل الجبل
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              زيوت مهدئة ترخي العضلات وتنشط الدورة الدموية.
            </p>
          </div>

          <div className="bg-[#FDFBF7] p-4 rounded-2xl border-2 border-amber-300/80 border-r-4 border-r-amber-600 shadow-xs text-right hover:border-amber-500 transition-all">
            <div className="text-2xl mb-1.5">✨</div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 mb-1">
              فيتامين E والزيوت المهدئة
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              تسهل الامتصاص السريع لعمق المفصل بدون ملمس دهني.
            </p>
          </div>

          <div className="bg-[#FDFBF7] p-4 rounded-2xl border-2 border-amber-300/80 border-r-4 border-r-amber-600 shadow-xs text-right hover:border-amber-500 transition-all">
            <div className="text-2xl mb-1.5">🛡️</div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 mb-1">
              نقاء 100% طبيعي
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              خالٍ من الكورتيزون والبارابين والمواد الكيميائية.
            </p>
          </div>

        </div>

        {/* Banner with Sourcing Visual */}
        <div className="rounded-3xl overflow-hidden shadow-xl border-2 border-amber-400 border-r-[6px] border-r-amber-600 relative bg-gradient-to-br from-slate-900 via-amber-950 to-slate-900 text-right min-h-[14rem] sm:min-h-[18rem]">
          {lifestyleImg && (
            <img
              src={lifestyleImg}
              alt="كريم المعجزة Rheumatoid Arthritis Miracle Cream"
              width={1200}
              height={300}
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="sync"
              className="w-full h-56 sm:h-72 object-cover opacity-60"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/60 to-transparent flex flex-col justify-center p-6 sm:p-10 text-white max-w-2xl">
            <span className="text-amber-400 font-bold text-xs mb-1.5 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>جودة أصلية من Afrique Soap</span>
            </span>
            <h3 className="text-lg sm:text-2xl font-black mb-2 leading-tight">
              لماذا تثق آلاف العائلات المغربية في كريم المعجزة؟
            </h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-4">
              كريم Rheumatoid Arthritis Miracle Cream مصمم بحجم 100ml بقوام خفيف وسريع الامتصاص يمنحك راحة مريحة للركبتين والظهر والرقبة بعد كل تدليك.
            </p>
            <div>
              <a
                href="#offers"
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs sm:text-sm py-2.5 px-5 rounded-xl shadow-md transition-all inline-block"
              >
                شاهد العروض المتوفرة اليوم
              </a>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};
