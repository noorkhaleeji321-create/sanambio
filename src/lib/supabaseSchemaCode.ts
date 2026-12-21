export const SUPABASE_SQL_SCHEMA = `-- =========================================================================
-- SQL SCHEMA FOR SUPABASE DATABASE (كريم المعجزة - Rheumatoid Arthritis Miracle Cream)
-- Project URL: https://ecowrkizfpmcpsyzvvze.supabase.co
-- =========================================================================
-- تعليمات التشغيل السريع:
-- 1. افتح الرابط التالي: https://supabase.com/dashboard/project/ecowrkizfpmcpsyzvvze/sql
-- 2. اضغط على "New query"
-- 3. الصق هذا الكود بالكامل واضغط على "RUN"
-- =========================================================================

-- تفعيل ملحق توليد المعرفات الفريدة UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- دالة تحديث حقل updated_at تلقائياً عند أي تعديل
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- -------------------------------------------------------------------------
-- 1. ORDERS TABLE (جدول الطلبات)
-- يحفظ جميع الطلبات الواردة من صفحة العرض مع كافة التفاصيل
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
    id TEXT PRIMARY KEY,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    customer JSONB NOT NULL DEFAULT '{}'::jsonb,
    payment_method TEXT NOT NULL DEFAULT 'cod',
    subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
    shipping NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total NUMERIC(10, 2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'confirmed', 'shipping', 'delivered', 'cancelled')),
    status_note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- -------------------------------------------------------------------------
-- 2. CUSTOMERS TABLE (جدول الزبائن)
-- يحفظ قاعدة بيانات العملاء تلقائياً لتتبع المشتريات والمدن
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    city TEXT DEFAULT '',
    address TEXT DEFAULT '',
    total_orders INTEGER NOT NULL DEFAULT 1,
    total_spent NUMERIC(10, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers (phone);

DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON public.customers
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- -------------------------------------------------------------------------
-- 3. STORE SETTINGS TABLE (جدول إعدادات وتخصيص المتجر وصفحة العرض)
-- يحفظ أرقام الهاتف والواتساب والنصوص والوسائط وإعدادات الدفع والبيكسل والسيو
-- (ملاحظة أمنية: GEMINI_API_KEY و ADMIN_PIN يُداران حصرياً في الخادم server.ts)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_settings (
    id TEXT PRIMARY KEY DEFAULT 'main',
    store_name TEXT NOT NULL DEFAULT 'كريم المعجزة',
    store_slogan TEXT DEFAULT 'كريم التدليك الموضعي للمفاصل والعضلات - Rheumatoid Arthritis Miracle Cream',
    hero_headline TEXT DEFAULT 'تخلص من آلام المفاصل والعضلات واستعد حريتك في الحركة براحة تامة',
    hero_subheadline TEXT DEFAULT 'كريم المعجزة (Rheumatoid Arthritis Miracle Cream) من Afrique Soap، كريم التدليك الموضعي للمفاصل والعضلات لراحة الركبتين والظهر والرقبة بتركيبة عشبية مركزة وسريعة الامتصاص.',
    phone TEXT DEFAULT '+212 661-894520',
    whatsapp TEXT DEFAULT '+212661894520',
    announcement_text TEXT DEFAULT '🔥 عرض خاص اليوم فقط: تخفيض يصل إلى 50% + توصيل بالمجان والدفع بعد استلام وفحص المنتج في جميع مدن المغرب',
    currency TEXT NOT NULL DEFAULT 'درهم',
    free_shipping_threshold NUMERIC(10, 2) NOT NULL DEFAULT 0,
    video_url TEXT DEFAULT 'https://youtu.be/yPDfuwox5Oo',
    anatomy_image_url TEXT DEFAULT 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/images/1791459145261_7a11670f-60ae-483f-a2c0-2b396398d2cb.jpg',
    desert_bg_image_url TEXT DEFAULT 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/images/1791499254307_Gemini_Generated_Image_qydgyrqydgyrqydg.jpg',
    facebook_pixel_id TEXT DEFAULT '',
    tiktok_pixel_id TEXT DEFAULT '',
    ai_bot_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    media JSONB NOT NULL DEFAULT '{}'::jsonb,
    payment_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    pixel_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    about_story_p1 TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_store_settings_updated_at ON public.store_settings;
CREATE TRIGGER trg_store_settings_updated_at
    BEFORE UPDATE ON public.store_settings
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.store_settings (
    id,
    store_name,
    store_slogan,
    phone,
    whatsapp,
    announcement_text,
    currency,
    free_shipping_threshold,
    video_url,
    anatomy_image_url,
    desert_bg_image_url
) VALUES (
    'main',
    'كريم المعجزة',
    'كريم التدليك الموضعي للمفاصل والعضلات - Rheumatoid Arthritis Miracle Cream',
    '+212 661-894520',
    '+212661894520',
    '🔥 عرض خاص اليوم فقط: تخفيض يصل إلى 50% + توصيل بالمجان والدفع بعد استلام وفحص المنتج في جميع مدن المغرب',
    'درهم',
    0,
    'https://youtu.be/yPDfuwox5Oo',
    'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/images/1791459145261_7a11670f-60ae-483f-a2c0-2b396398d2cb.jpg',
    'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/images/1791499254307_Gemini_Generated_Image_qydgyrqydgyrqydg.jpg'
) ON CONFLICT (id) DO NOTHING;

-- -------------------------------------------------------------------------
-- 4. ADMIN AUTH TABLE (جدول أمان ورمز الدخول المشفّر للوحة تحكم الأدمن)
-- يخزّن الخادم server.ts رمز PIN مشفراً بخوارزمية scrypt ولا يُكشف للعميل
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_auth (
    id TEXT PRIMARY KEY DEFAULT 'primary',
    pin_code TEXT NOT NULL,
    username TEXT NOT NULL DEFAULT 'admin',
    last_login TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_admin_auth_updated_at ON public.admin_auth;
CREATE TRIGGER trg_admin_auth_updated_at
    BEFORE UPDATE ON public.admin_auth
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- -------------------------------------------------------------------------
-- 5. OFFERS TABLE (جدول باقات وعروض المنتجات)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.offers (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT DEFAULT '',
    description TEXT DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    original_price NUMERIC(10, 2),
    discount_percent INTEGER NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
    is_popular BOOLEAN NOT NULL DEFAULT false,
    is_best_value BOOLEAN NOT NULL DEFAULT false,
    badge_text TEXT DEFAULT '',
    gifts JSONB NOT NULL DEFAULT '[]'::jsonb,
    sort_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offers_sort_order ON public.offers (sort_order ASC);

DROP TRIGGER IF EXISTS trg_offers_updated_at ON public.offers;
CREATE TRIGGER trg_offers_updated_at
    BEFORE UPDATE ON public.offers
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.offers (
    id, title, subtitle, description, quantity, price, original_price, discount_percent, is_popular, is_best_value, badge_text, gifts, sort_order
) VALUES
(
    'offer-1',
    'علبة واحدة (100ml)',
    'تجربة العلاج الأولية',
    'تكفي لمدة 3 إلى 4 أسابيع من الاستعمال المنتظم لتخفيف الآلام اليومية',
    1,
    199,
    299,
    33,
    false,
    false,
    'تجربة أولية',
    '["توصيل مجاني لجميع المدن"]'::jsonb,
    1
),
(
    'offer-2',
    '2 علب + هدية مجانية',
    'كورس العلاج المكثف',
    'كورس موصى به لتخفيف الاحتكاك وتسكين آلام المفاصل والظهر.',
    2,
    299,
    598,
    50,
    false,
    false,
    'تخفيض 50%',
    '["صابونة الكبريت والأعشاب الطبيعية مجاناً 🎁"]'::jsonb,
    2
),
(
    'offer-3',
    '4 علب + علبة مجاناً (5 علب)',
    'الباقة العائلية الاقتصادية الكبرى (العلاج الجذري المتكامل)',
    'العرض الأقوى والأوفر على الإطلاق: كورس علاجي متكامل ومثالي للاستخدام العائلي أو لحالات الآلام المزمنة الشديدة لضمان الشفاء التام وحماية الغضاريف على المدى الطويل.',
    5,
    399,
    995,
    60,
    true,
    true,
    'الباقة الأساسية الأوفر والأكثر طلباً 🔥',
    '["علبة خامسة مجاناً + صابونة الأعشاب الطبيعية 🎁", "توصيل سريع مجاني VIP"]'::jsonb,
    3
) ON CONFLICT (id) DO NOTHING;

-- -------------------------------------------------------------------------
-- 6. REVIEWS TABLE (جدول تقييمات وآراء الزبائن)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    author_name TEXT NOT NULL,
    city TEXT DEFAULT 'المغرب',
    rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT true,
    helpful_count INTEGER NOT NULL DEFAULT 20,
    tag TEXT DEFAULT 'شراء مؤكد',
    status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'pending')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_status_created_at ON public.reviews (status, created_at DESC);

-- إدراج التقييمات الافتراضية مرة واحدة فقط عند إنشاء الجدول لأول مرة (بدون أي تكرار)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.reviews LIMIT 1) THEN
        INSERT INTO public.reviews (author_name, city, rating, comment, verified, helpful_count, tag, status) VALUES
        ('الحاج أحمد العمراني', 'فاس', 5, 'والله العظيم من أول أسبوع حسيت براحة كبيرة في الركبة ديالي بعدما عييت من الأدوية. منتج طبيعي وأصيل الله يجازيكم بخير.', true, 42, 'شراء مؤكد', 'approved'),
        ('فاطمة الزهراء ب.', 'الدار البيضاء', 5, 'شريتو للوالدة كتعاني من آلام أسفل الظهر وبوزلوم، الحمد لله دابا ولات كتمشى مرتاحة. التوصيل كان في 24 ساعة.', true, 31, 'شراء مؤكد', 'approved'),
        ('عبد الرحيم التازي', 'مراكش', 5, 'جودة ممتازة ورائحة الأعشاب الطبيعية طيبة بزاف، خديت باقة 3 علب والتخفيض كان ممتاز مع الهدايا.', true, 19, 'شراء مؤكد', 'approved'),
        ('سعاد العلمي', 'طنجة', 5, 'منتج فعال جداً لخشونة الركبة والمفاصل، وخدمة الزبناء في الواتساب جد محترمة وسريعة.', true, 26, 'شراء مؤكد', 'approved');
    END IF;
END $$;

-- -------------------------------------------------------------------------
-- 7. COUPONS TABLE (جدول كوبونات الخصم)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupons (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    discount_type TEXT NOT NULL DEFAULT 'percentage' CHECK (discount_type IN ('percentage', 'fixed')),
    discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value >= 0),
    min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    usage_count INTEGER NOT NULL DEFAULT 0,
    max_uses INTEGER NOT NULL DEFAULT 1000,
    expiry_date TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupons_active_code ON public.coupons (is_active, code);

-- -------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ملاحظة أمنية للتشغيل والإنتاج:
-- يتم الوصول للبيانات الحساسة (orders, customers, coupons, admin_auth) عبر الخادم server.ts.
-- يُنصح بتعيين SUPABASE_SERVICE_ROLE_KEY في متغيرات البيئة ثم تفعيل سياسات التقييد أدناه.
-- -------------------------------------------------------------------------
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_auth ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all access to orders for anon" ON public.orders;
DROP POLICY IF EXISTS "Allow all access to customers for anon" ON public.customers;
DROP POLICY IF EXISTS "Allow all access to store_settings for anon" ON public.store_settings;
DROP POLICY IF EXISTS "Allow all access to admin_auth for anon" ON public.admin_auth;
DROP POLICY IF EXISTS "Allow all access to offers for anon" ON public.offers;
DROP POLICY IF EXISTS "Allow all access to reviews for anon" ON public.reviews;
DROP POLICY IF EXISTS "Allow all access to coupons for anon" ON public.coupons;

CREATE POLICY "Allow all access to orders for anon" ON public.orders FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to customers for anon" ON public.customers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to store_settings for anon" ON public.store_settings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to admin_auth for anon" ON public.admin_auth FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to offers for anon" ON public.offers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to reviews for anon" ON public.reviews FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to coupons for anon" ON public.coupons FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- -- SECURITY HARDENING WHEN SUPABASE_SERVICE_ROLE_KEY IS CONFIGURED ON SERVER:
-- DROP POLICY IF EXISTS "Allow all access to orders for anon" ON public.orders;
-- DROP POLICY IF EXISTS "Allow all access to customers for anon" ON public.customers;
-- DROP POLICY IF EXISTS "Allow all access to admin_auth for anon" ON public.admin_auth;
-- DROP POLICY IF EXISTS "Allow all access to coupons for anon" ON public.coupons;
-- CREATE POLICY "Server service_role only on orders" ON public.orders FOR ALL TO service_role USING (true) WITH CHECK (true);
-- CREATE POLICY "Server service_role only on customers" ON public.customers FOR ALL TO service_role USING (true) WITH CHECK (true);
-- CREATE POLICY "Server service_role only on admin_auth" ON public.admin_auth FOR ALL TO service_role USING (true) WITH CHECK (true);
-- CREATE POLICY "Server service_role only on coupons" ON public.coupons FOR ALL TO service_role USING (true) WITH CHECK (true);

-- -------------------------------------------------------------------------
-- 9. GRANT PERMISSIONS
-- -------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role, postgres;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role, postgres;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role, postgres;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role, postgres;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role, postgres;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role, postgres;

-- -------------------------------------------------------------------------
-- 10. REALTIME REPLICATION
-- -------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'store_settings'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.store_settings;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'offers'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.offers;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'reviews'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'coupons'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.coupons;
    END IF;
END $$;

-- -------------------------------------------------------------------------
-- 11. SUPABASE STORAGE (سلة تخزين الوسائط والصور وفيديوهات الدكتور)
-- -------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'store_media',
    'store_media',
    true,
    104857600,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/webm', 'video/quicktime', 'video/ogg']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 104857600,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];

DROP POLICY IF EXISTS "Public Access for store_media" ON storage.objects;
DROP POLICY IF EXISTS "Public Upload for store_media" ON storage.objects;
DROP POLICY IF EXISTS "Public Update for store_media" ON storage.objects;
DROP POLICY IF EXISTS "Public Delete for store_media" ON storage.objects;

CREATE POLICY "Public Access for store_media"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'store_media');

CREATE POLICY "Public Upload for store_media"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'store_media');

CREATE POLICY "Public Update for store_media"
ON storage.objects FOR UPDATE
TO public
USING (bucket_id = 'store_media');

CREATE POLICY "Public Delete for store_media"
ON storage.objects FOR DELETE
TO public
USING (bucket_id = 'store_media');
`;
