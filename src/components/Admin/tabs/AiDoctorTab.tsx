import React, { useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { testGeminiServerConnection } from '../../../lib/geminiBot';
import {
  Bot,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Stethoscope,
  Users,
  TrendingUp,
  Plus,
  Trash2,
  MessageSquare
} from 'lucide-react';

export const AiDoctorTab: React.FC = () => {
  const { settings, updateSettings, saveAllSettingsToSupabase, adminToken, hasGeminiKey } = useStore();

  const [isTestingGemini, setIsTestingGemini] = useState(false);
  const [geminiTestStatus, setGeminiTestStatus] = useState<{ success?: boolean; message?: string } | null>(null);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [newQuestion, setNewQuestion] = useState('');

  const defaultBot = {
    enabled: true,
    botName: 'د. يونس — المستشار الطبي الذكي',
    botRoleTitle: 'استشاري المفاصل وخبير كريم المعجزة',
    welcomeMessage: 'وعليكم السلام ورحمة الله وبركاته 🩺 مرحباً بك! كيف يمكنني مساعدتك اليوم؟',
    tone: 'persuasive_doctor' as const,
    suggestedQuestions: [
      'أعاني من خشونة وألم حاد في الركبة والغضروف',
      'أشعر بتنميل وألم عرق النسا (بوزلوم) في الساق',
      'أريد نصيحة الطبيب لأفضل باقة علاجية مناسبة لحالتي',
      'هل كريم المعجزة آمن للاستعمال الخارجي؟'
    ]
  };

  const currentBot = { ...defaultBot, ...(settings.aiBot || {}) };
  const questions = currentBot.suggestedQuestions || [];

  const handleTestServerConnection = async () => {
    setIsTestingGemini(true);
    setGeminiTestStatus(null);
    try {
      const res = await testGeminiServerConnection(adminToken);
      setGeminiTestStatus(res);
    } catch (e: any) {
      setGeminiTestStatus({ success: false, message: e?.message || 'حدث خطأ أثناء الاتصال بالخادم' });
    } finally {
      setIsTestingGemini(false);
    }
  };

  const handleAddQuestion = () => {
    if (!newQuestion.trim()) return;
    updateSettings({
      aiBot: {
        ...currentBot,
        suggestedQuestions: [...questions, newQuestion.trim()]
      }
    });
    setNewQuestion('');
  };

  const handleUpdateQuestion = (idx: number, val: string) => {
    const updated = [...questions];
    updated[idx] = val;
    updateSettings({
      aiBot: {
        ...currentBot,
        suggestedQuestions: updated
      }
    });
  };

  const handleRemoveQuestion = (idx: number) => {
    updateSettings({
      aiBot: {
        ...currentBot,
        suggestedQuestions: questions.filter((_, i) => i !== idx)
      }
    });
  };

  const handleSaveAiSettings = async () => {
    setIsSavingSettings(true);
    const ok = await saveAllSettingsToSupabase();
    setIsSavingSettings(false);
    if (ok) {
      setSaveSuccessMsg('تم حفظ وتحديث إعدادات المستشار الطبي بنجاح! ✅');
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 text-white p-5 rounded-2xl border border-emerald-500/30 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-lg shrink-0">
            <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
              <Bot className="w-7 h-7 text-emerald-400" />
            </div>
          </div>
          <div>
            <h3 className="font-black text-base text-white flex items-center gap-2 flex-wrap">
              <span>المستشار الطبي الذكي (AI Medical Advisor)</span>
              <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-400/30">
                حماية الخادم مفعلة 🔒
              </span>
            </h3>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              يعمل المساعد الطبي عبر الخادم الآمن لمساعدة الزوار وإقناعهم بالباقة العلاجية المناسبة لحالتهم.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 shrink-0">
          <span className="text-xs font-bold text-slate-300">تشغيل الروبوت:</span>
          <button
            type="button"
            onClick={() =>
              updateSettings({
                aiBot: {
                  ...currentBot,
                  enabled: currentBot.enabled === false
                }
              })
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
              currentBot.enabled !== false
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'bg-slate-700 text-slate-400'
            }`}
          >
            {currentBot.enabled !== false ? 'مفعل 🟢' : 'معطل 🔴'}
          </button>
        </div>
      </div>

      {/* 1. Server Key Status & Diagnostics */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 text-xs">
        <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h4 className="font-black text-sm text-slate-900">حالة الاتصال الآمن بالذكاء الاصطناعي (Server Proxy)</h4>
          </div>
          {hasGeminiKey || geminiTestStatus?.success ? (
            <span className="text-[11px] bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full border border-emerald-200">
              متصل بالخادم بنجاح ✅
            </span>
          ) : (
            <span className="text-[11px] bg-amber-100 text-amber-800 font-bold px-2.5 py-1 rounded-full border border-amber-200">
              غير مفعّل بعد على الخادم — أضف GEMINI_API_KEY
            </span>
          )}
        </div>

        <p className="text-slate-600 leading-relaxed">
          لأمان متجرك ومنع أي تسريب في المتصفح، لا يُوضع المفتاح داخل الصفحة بل يُضبط مرة واحدة على الخادم تحت اسم متغير البيئة التالي:
          <code className="mx-1.5 bg-slate-100 px-2 py-0.5 rounded font-mono font-bold text-emerald-800 border border-slate-200 select-all" dir="ltr">
            GEMINI_API_KEY
          </code>
        </p>

        {!hasGeminiKey && !geminiTestStatus?.success && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-1.5 text-[11.5px] text-amber-950">
            <p className="font-black text-amber-900">خطوات تفعيل المحادثة المباشرة بالذكاء الاصطناعي على Vercel (30 ثانية):</p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              <li>افتح لوحة <strong>Vercel</strong> → مشروع <strong>المتجر</strong> → <strong>Settings</strong> → <strong>Environment Variables</strong>.</li>
              <li>أضف متغيراً جديداً بالاسم <code className="bg-white px-1.5 py-0.5 rounded font-mono font-bold border border-amber-200 select-all" dir="ltr">GEMINI_API_KEY</code> وضع فيه مفتاحك ثم اضغط <strong>Save</strong>.</li>
              <li>من تبويب <strong>Deployments</strong> اضغط <strong>Redeploy</strong> لآخر نسخة — وبعدها اضغط زر الفحص أسفله للتأكد من التفعيل الفوري.</li>
            </ol>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleTestServerConnection}
            disabled={isTestingGemini}
            className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-black px-4 py-2 rounded-xl text-xs transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isTestingGemini ? 'animate-spin' : ''}`} />
            <span>{isTestingGemini ? 'جارٍ اختبار الخادم...' : '⚡ فحص اتصال الذكاء الاصطناعي على الخادم'}</span>
          </button>

          {geminiTestStatus && (
            <div
              className={`p-2.5 rounded-xl text-xs flex items-center gap-2 font-bold ${
                geminiTestStatus.success
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {geminiTestStatus.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{geminiTestStatus.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* 2. Bot Identity & Persona */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 text-xs">
        <h4 className="font-black text-sm text-slate-900 border-b pb-2 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>شخصية المستشار الطبي وأسلوب الإقناع</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold text-slate-800 mb-1">اسم المستشار المعروض للزبون:</label>
            <input
              type="text"
              value={currentBot.botName}
              onChange={(e) =>
                updateSettings({
                  aiBot: { ...currentBot, botName: e.target.value }
                })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1">الصفة واللقب المهني:</label>
            <input
              type="text"
              value={currentBot.botRoleTitle}
              onChange={(e) =>
                updateSettings({
                  aiBot: { ...currentBot, botRoleTitle: e.target.value }
                })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>
        </div>

        {/* Persona Summary */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white p-4 rounded-2xl border border-emerald-500/30">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px]">
            <div className="bg-slate-800/80 p-3 rounded-xl border border-emerald-500/20">
              <span className="font-black text-emerald-400 flex items-center gap-1.5 mb-1">
                <Stethoscope className="w-3.5 h-3.5" />
                <span>طبيب مقنع وعلمي</span>
              </span>
              <p className="text-slate-300 text-[10.5px]">يفسر أسباب الخشونة وآلام المفاصل بأسلوب طبي مبسط.</p>
            </div>
            <div className="bg-slate-800/80 p-3 rounded-xl border border-emerald-500/20">
              <span className="font-black text-amber-400 flex items-center gap-1.5 mb-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>ناصح مستثمر</span>
              </span>
              <p className="text-slate-300 text-[10.5px]">يرشح الباقة العلاجية الأنسب والأكثر توفيراً للزبون.</p>
            </div>
            <div className="bg-slate-800/80 p-3 rounded-xl border border-emerald-500/20">
              <span className="font-black text-blue-400 flex items-center gap-1.5 mb-1">
                <Users className="w-3.5 h-3.5" />
                <span>مستشار ودود</span>
              </span>
              <p className="text-slate-300 text-[10.5px]">يرحب بالزائر بأسلوب مغربي راقٍ وإنساني دافئ.</p>
            </div>
            <div className="bg-slate-800/80 p-3 rounded-xl border border-emerald-500/20">
              <span className="font-black text-teal-400 flex items-center gap-1.5 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>بائع محترف</span>
              </span>
              <p className="text-slate-300 text-[10.5px]">يشجع على الطلب الفوري مع ضمان التوصيل المجاني والدفع عند الاستلام.</p>
            </div>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-800 mb-1">رسالة الترحيب الافتتاحية:</label>
          <textarea
            rows={3}
            value={currentBot.welcomeMessage}
            onChange={(e) =>
              updateSettings({
                aiBot: { ...currentBot, welcomeMessage: e.target.value }
              })
            }
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-800 mb-1">تعليمات وتوجيهات مخصصة للروبوت:</label>
          <textarea
            rows={3}
            value={currentBot.systemPrompt || ''}
            onChange={(e) =>
              updateSettings({
                aiBot: { ...currentBot, systemPrompt: e.target.value }
              })
            }
            placeholder="مثال: ركز على أن التوصيل خلال 24-48 ساعة للمدن الرئيسية..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
          />
        </div>
      </div>

      {/* 3. Suggested Questions Editor */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs">
        <div className="flex items-center justify-between border-b pb-2">
          <h4 className="font-black text-sm text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>الأسئلة المقترحة السريعة للزوار ({questions.length})</span>
          </h4>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="أضف سؤالاً مقترحاً جديداً للزائر..."
            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <button
            type="button"
            onClick={handleAddQuestion}
            className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة</span>
          </button>
        </div>

        <div className="space-y-2">
          {questions.map((q, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={q}
                onChange={(e) => handleUpdateQuestion(idx, e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
              />
              <button
                type="button"
                onClick={() => handleRemoveQuestion(idx)}
                className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                title="حذف السؤال"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Save All Button Card */}
      <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
        <div>
          <p className="font-black text-xs text-emerald-950">حفظ إعدادات المستشار الطبي</p>
          <p className="text-[11px] text-emerald-800">يتم تحديث اسم الروبوت ورسالته والأسئلة المقترحة فورياً لجميع الزوار.</p>
        </div>
        <button
          type="button"
          onClick={handleSaveAiSettings}
          disabled={isSavingSettings}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs py-2.5 px-5 rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isSavingSettings ? 'animate-spin' : ''}`} />
          <span>{isSavingSettings ? 'جارٍ الحفظ...' : '💾 حفظ التعديلات الآن'}</span>
        </button>
      </div>

      {saveSuccessMsg && (
        <div className="p-3 bg-emerald-100 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-bold flex items-center gap-2 animate-pulse">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}
    </div>
  );
};
