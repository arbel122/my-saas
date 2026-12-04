'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { uploadSiteAssetWithError } from '@/app/utils/upload';
import { ClockIcon, ImageIcon, PinIcon } from '@/app/components/SiteIcons';
import { FONT_OPTIONS, STYLE_OPTIONS, SITE_BODY_FONT, detectPreset, heroLayoutOf, sectionTint, siteLook, siteModeOf, servicesStyleOf, aboutStyleOf } from '@/app/utils/site-theme';
import { accentOnDark } from '@/app/utils/color';
import { BRAND_SWATCHES, QUICK_SWATCHES } from '@/app/utils/site-theme';
import GallerySection from '@/app/components/GallerySection';
import '@/app/site.css';
import { supabase } from '@/app/utils/supabase';
import { getAuthHeader } from '@/app/utils/auth-client';
import ScheduleEditor from '@/app/components/ScheduleEditor';
import CatalogEditor from '@/app/components/CatalogEditor';
import ServiceWizard, { type NewService } from '@/app/components/ServiceWizard';
import BookingModal from '@/app/components/BookingModal';
import { SiteLangContext } from '@/app/components/SiteLangContext';
import { dirOf, siteLangOf, siteTextsOf, translationOf, tr, withTexts, type SiteTexts } from '@/app/utils/site-lang';
import { useUiT } from '@/app/components/SiteLangContext';
import LangSwitch from '@/app/components/LangSwitch';
import ServicePricesStep, { type PriceRow } from '@/app/components/ServicePricesStep';
import { DEFAULT_SCHEDULE, formatSchedule, getClosures, getOverrides, getSchedule, toMinutes, type Schedule } from '@/app/utils/schedule';

export default function CreatePage() {
  const [formData, setFormData] = useState({
    businessName: '',
    industry: '',
    superpower: '',
    services: '',
    location: '',
    businessType: 'physical',
    // 'yes' / 'no' / '' (עוד לא נענה). חובה לענות על שתי השאלות לפני יצירת האתר.
    needsBooking: '',
    sellsProducts: '',
    productCategories: '',
    // שפת האתר ללקוחות: he / en
    language: 'he'
  });

  const [hours, setHours] = useState<Schedule>(DEFAULT_SCHEDULE);

  const [isLoading, setIsLoading] = useState(false);
  const [siteData, setSiteData] = useState<any>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [isEditing, setIsEditing] = useState(true);

  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState('');

  // === אזור הסטוריז ===
  const [activeStoryGroupIndex, setActiveStoryGroupIndex] = useState<number | null>(null);
  const [activeStoryImageIndex, setActiveStoryImageIndex] = useState<number>(0);
  const [isStoryEditorOpen, setIsStoryEditorOpen] = useState(false);
  const [newStoryTitle, setNewStoryTitle] = useState('');
  const [newStoryImages, setNewStoryImages] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // === ניהול שעות פעילות ===
  const [isHoursModalOpen, setIsHoursModalOpen] = useState(false);

  // === מודל הגדרת מבצע ===
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [saleConfigForm, setSaleConfigForm] = useState({
    serviceIndex: 0,
    discountPercentage: 20,
    urgencyType: 'people',
    peopleLeft: 15,
    endDate: '',
    endTime: '23:59'
  });

  const router = useRouter();
  // t: שפת הממשק של העורך (כפתור עברית/English של Opnyx). s: השפה הראשית של האתר, לטקסטים שהלקוחות רואים.
  const t = useUiT();
  const siteLang = siteLangOf(siteData);
  const s = (he: string, en: string) => tr(siteLang, he, en);

  const [isSaving, setIsSaving] = useState(false);
  const [showServiceWizard, setShowServiceWizard] = useState(false);
  const [isPro, setIsPro] = useState(false);

  // משתמש Pro לא צריך לשלם שוב, ולכן הכפתור שלו רק שומר.
  useEffect(() => {
    async function loadProStatus() {
      const { data: { user } } = await supabase.auth.getUser();
      // יוצרים אתר רק אחרי הרשמה או התחברות
      if (!user) {
        router.replace('/login?next=/create');
        return;
      }
      const { data } = await supabase.from('pro_users').select('is_active').eq('user_id', user.id).maybeSingle();
      setIsPro(data?.is_active === true);
    }
    loadProStatus();
  }, []);

  // צבעים מהירים בפס התחתון; הפלטה המלאה (עם שמות) בחלון "עיצוב"
  const themeColors = QUICK_SWATCHES;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const nameFromUrl = searchParams.get('name');
      if (nameFromUrl) {
        setFormData((prev) => ({ ...prev, businessName: nameFromUrl }));
      }
    }

    const saved = localStorage.getItem('generatedSite');
    if (saved) {
      setSiteData(JSON.parse(saved));
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // שלב המחירים: אחרי השאלות, ה-AI מציע שירותים (או לוקח את מה שהוקלד), ובעל העסק קובע כמה הוא לוקח על כל אחד
  const [priceRows, setPriceRows] = useState<PriceRow[] | null>(null);

  // בעל העסק כותב בחופשיות, וה-AI מפרק לשירותים (או קטגוריות) נפרדים. אם ה-AI לא זמין, מפרקים לפי פסיקים.
  const splitWithAi = async (text: string, kind: 'services' | 'categories'): Promise<string[]> => {
    const fallback = text.split(/[,\n،;]/).map((name) => name.trim()).filter(Boolean);
    if (!text.trim()) return [];
    try {
      const res = await fetch('/api/generate-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
        body: JSON.stringify({
          action: 'split_list',
          kind,
          text,
          businessDescription: `שם העסק: ${formData.businessName}. תחום הפעילות: ${formData.industry}.`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.items) && data.items.length > 0) return data.items;
    } catch {
      // נופלים לפירוק לפי פסיקים
    }
    return fallback;
  };

  const startPriceStep = async () => {
    setIsLoading(true);
    let names = (await splitWithAi(formData.services, 'services')).slice(0, 8);
    if (names.length === 0) {
      try {
        const res = await fetch('/api/generate-site', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
          body: JSON.stringify({
            action: 'suggest_services',
            businessDescription: `שם העסק: ${formData.businessName}. תחום הפעילות: ${formData.industry}. מיקום: ${formData.location}.`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data.services)) names = data.services;
      } catch {
        // בלי הצעות ממשיכים עם שורה ריקה, ובעל העסק כותב בעצמו
      }
    }
    setPriceRows((names.length ? names : ['']).map((name) => ({ name, price: '' })));
    setIsLoading(false);
  };

  const handleGenerate = async (e?: React.FormEvent, ownerServices?: PriceRow[]) => {
    if (e) e.preventDefault();
    if (!formData.businessName || !formData.industry) {
      alert(t('אנא מלאו את שם העסק ותחום הפעילות', 'Please fill in the business name and field'));
      return;
    }
    if (!formData.needsBooking || !formData.sellsProducts) {
      alert(t('אנא ענו על השאלות: האם לקוחות קובעים אצלכם תור, והאם אתם מוכרים מוצרים.', 'Please answer the questions: do customers book appointments with you, and do you sell products.'));
      return;
    }

    if (hours.days.length === 0 || toMinutes(hours.open) >= toMinutes(hours.close)) {
      alert(t('אנא בחרו לפחות יום פעילות אחד, ושעת פתיחה שקודמת לשעת הסגירה.', 'Please choose at least one open day, and an opening time before the closing time.'));
      return;
    }

    const wantsBooking = formData.needsBooking === 'yes';
    const sellsProducts = formData.sellsProducts === 'yes';
    // סעיף השירותים נחוץ כשיש תורים, או כשהעסק לא מוכר מוצרים. עסק של מוצרים בלבד מקבל קטגוריות במקומו.
    const showServices = wantsBooking || !sellsProducts;

    // קודם קובעים מחירים: ה-AI לא ממציא מחירים לשירותים
    if (showServices && !ownerServices) {
      await startPriceStep();
      return;
    }

    setIsLoading(true);

    const productCategories = sellsProducts
      ? (await splitWithAi(formData.productCategories, 'categories'))
          .slice(0, 8)
          .map((name, i) => ({ id: `cat-${Date.now()}-${i}`, name, items: [] }))
      : [];

    const combinedDescription = `
      שם העסק: ${formData.businessName}.
      תחום הפעילות: ${formData.industry}.
      סוג שירות: ${formData.businessType === 'physical' ? 'מקום פיזי (הלקוח מגיע לעסק)' : 'עד בית הלקוח'}.
      שעות פעילות: ${formatSchedule(hours)}.
      היתרון המרכזי / למה לבחור בנו: ${formData.superpower}.
      ${showServices ? `שירותים עיקריים: ${formData.services}.` : 'העסק מוכר מוצרים בלבד ואין בו שירותים או תורים. כתוב את הטקסטים סביב המוצרים.'}
      ${sellsProducts ? `העסק מוכר גם מוצרים בקטגוריות: ${formData.productCategories || 'לא צוין'}. אלה מוצרים ולא שירותים, ולכן אל תכלול אותם ברשימת השירותים.` : ''}
      ${wantsBooking ? 'הלקוחות קובעים תור מראש.' : 'הלקוחות מגיעים או מזמינים בלי לקבוע תור, ולכן אל תכתוב על קביעת תור.'}
      אזור/כתובת מתן שירות: ${formData.location}.
    `;

    try {
      const res = await fetch('/api/generate-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
        body: JSON.stringify({ businessDescription: combinedDescription, services: ownerServices, language: formData.language })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('שגיאה ביצירה', 'Could not create the site'));

      const newSiteData = {
        ...data.site,
        heroTitle: data.site.title,
        heroSubtitle: data.site.subtitle,
        generatedImageUrl: data.site.hero_image,
        aboutText: data.site.aboutText || '',
        location: data.site.location || formData.location,
        industry: formData.industry,
        businessType: formData.businessType,
        language: formData.language === 'en' ? 'en' : 'he',
        workingHours: formatSchedule(hours),
        schedule: hours,
        closures: [],
        bookingEnabled: wantsBooking,
        showServices,
        showProducts: sellsProducts,
        catalog: productCategories,
        services: (data.site.services && data.site.services.length > 0) ? data.site.services : [
          formData.language === 'en'
            ? { name: 'First service', description: 'Describe your service', price: '100 ₪', duration: '60 minutes' }
            : { name: 'שירות ראשון', description: 'תיאור השירות שלך', price: '100 ₪', duration: '60 דקות' }
        ],
        stories: [],
        // העיצוב שה-AI בחר לעסק הזה (אפשר לשנות בכפתור "עיצוב")
        themeColor: data.site.design?.color || '#2563eb',
        stylePreset: data.site.design?.style,
        headingFont: data.site.design?.font,
        siteMode: data.site.design?.mode,
        heroLayout: data.site.design?.hero,
        servicesStyle: data.site.design?.services,
        aboutStyle: data.site.design?.about,
        saleBannerActive: false,
        saleBannerText: formData.language === 'en' ? 'Special launch sale!' : 'מבצע השקה מיוחד!',
        saleConfig: null,
        contactPhone: ''
      } as Record<string, any>;

      // "עברית + English": האתר נכתב בעברית, וה-AI מוסיף תרגום לאנגלית לכפתור החלפת השפה.
      // אם התרגום נכשל, האתר נשאר בעברית ואפשר להוסיף את הכפתור אחר כך בהגדרות.
      if (formData.language === 'both') {
        try {
          const tr = await fetch('/api/generate-site', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
            body: JSON.stringify({ action: 'translate_site', to: 'en', texts: siteTextsOf(newSiteData) }),
          });
          const trData = await tr.json().catch(() => ({}));
          if (tr.ok && trData.texts) newSiteData.translation = { lang: 'en', texts: trData.texts };
        } catch {}
      }

      setSiteData(newSiteData);
      setIsEditing(true);
      localStorage.setItem('generatedSite', JSON.stringify(newSiteData));
      return true;
    } catch (error: any) {
      alert(error.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const updateField = (field: string, value: any) => {
    if (!isEditing) return;
    const newData = { ...siteData, [field]: value };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
  };

  // שפות האתר. ה-AI מתרגם את הטקסטים, ובעל העסק רואה את התוצאה ושומר.
  //   שפה ראשית: באיזו שפה האתר נפתח (ובאיזו שפה כותבים בעורך).
  //   כפתור עברית/English: תרגום נוסף שנשמר באתר, והגולשים מחליפים ביניהם בכפתור.
  const [isTranslating, setIsTranslating] = useState(false);
  const otherLang = siteLangOf(siteData) === 'en' ? 'he' : 'en';
  const hasLangSwitch = Boolean(translationOf(siteData));

  const requestTranslation = async (to: 'he' | 'en'): Promise<SiteTexts> => {
    const res = await fetch('/api/generate-site', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
      body: JSON.stringify({ action: 'translate_site', to, texts: siteTextsOf(siteData) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.texts) throw new Error(data.error || t('התרגום נכשל. נסו שוב.', 'The translation failed. Please try again.'));
    return data.texts as SiteTexts;
  };

  const runTranslation = async (work: () => Promise<void>) => {
    setShowSettings(false);
    setIsTranslating(true);
    try {
      await work();
    } catch (err) {
      alert(err instanceof Error ? err.message : t('התרגום נכשל. נסו שוב.', 'The translation failed. Please try again.'));
    } finally {
      setIsTranslating(false);
    }
  };

  // החלפת השפה הראשית. אם כבר יש תרגום לשפה השנייה, פשוט מחליפים ביניהם (בלי AI).
  const switchLanguage = () => {
    const to = otherLang;
    const existing = translationOf(siteData);
    const question = to === 'en'
      ? t('להפוך את האנגלית לשפה הראשית של האתר?\nהאתר ייפתח באנגלית, והכפתורים, חלון קביעת התור והמיילים ללקוחות יהיו באנגלית. אחרי זה בדקו את הטקסטים ושמרו.', 'Make English the main language of the site?\nThe site will open in English, and the buttons, booking window and customer e-mails will be in English. Then check the texts and save.')
      : t('להפוך את העברית לשפה הראשית של האתר?\nהאתר ייפתח בעברית. אחרי זה בדקו את הטקסטים ושמרו.', 'Make Hebrew the main language of the site?\nThe site will open in Hebrew. Then check the texts and save.');
    if (!confirm(question)) return;
    runTranslation(async () => {
      const current = siteTextsOf(siteData);
      const texts = existing ? existing.texts : await requestTranslation(to);
      updateFields({
        ...withTexts(siteData, texts),
        language: to,
        ...(existing ? { translation: { lang: siteLangOf(siteData), texts: current } } : {}),
      });
      alert(t('השפה הראשית הוחלפה. עברו על הטקסטים, ולחצו על "שמור" כדי שהשינוי יעלה לאתר.', 'The main language was changed. Go over the texts, and click "Save" to put the change on the site.'));
    });
  };

  // הוספה או עדכון של כפתור עברית/English לגולשים
  const addLangSwitch = () => {
    const update = hasLangSwitch;
    const question = update
      ? t('לעדכן את התרגום?\nה-AI יתרגם מחדש את כל הטקסטים של האתר, כולל מה ששיניתם מאז התרגום הקודם.', 'Update the translation?\nThe AI will translate all the site texts again, including what you changed since the last translation.')
      : t(`להוסיף לאתר כפתור ${otherLang === 'en' ? 'English' : 'עברית'}?\nה-AI יתרגם את כל הטקסטים של האתר (כותרות, אודות, שירותים ומוצרים), והגולשים יוכלו לעבור בין עברית לאנגלית בכפתור בראש האתר. אחרי זה לחצו על "שמור".`, `Add a${otherLang === 'en' ? 'n English' : ' Hebrew'} button to the site?\nThe AI will translate all the site texts (titles, about, services and products), and visitors can switch between Hebrew and English with a button at the top of the site. Then click "Save".`);
    if (!confirm(question)) return;
    runTranslation(async () => {
      const texts = await requestTranslation(otherLang);
      updateFields({ translation: { lang: otherLang, texts } });
      alert(update
        ? t('התרגום עודכן. לחצו על "שמור" כדי שהשינוי יעלה לאתר.', 'The translation was updated. Click "Save" to put the change on the site.')
        : t('נוסף כפתור עברית/English לאתר. לחצו על "שמור" כדי שהשינוי יעלה לאתר.', 'A Hebrew/English button was added to the site. Click "Save" to put the change on the site.'));
    });
  };

  const removeLangSwitch = () => {
    if (!confirm(t('להוריד את כפתור עברית/English מהאתר?\nהאתר יוצג רק בשפה הראשית. אפשר להוסיף אותו שוב בכל זמן.', 'Remove the Hebrew/English button from the site?\nThe site will show only in its main language. You can add it again any time.'))) return;
    setShowSettings(false);
    updateFields({ translation: null });
  };

  const updateFields = (fields: Record<string, any>) => {
    if (!isEditing) return;
    const newData = { ...siteData, ...fields };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
  };
  const calculateDiscount = (originalPriceStr: string, percentage: number) => {
    if (!originalPriceStr) return '0 ₪';
    const numMatch = originalPriceStr.match(/\d+/);
    if (!numMatch) return originalPriceStr;
    const oldPrice = parseInt(numMatch[0], 10);
    const newPrice = Math.round(oldPrice * (1 - percentage / 100));
    return `${newPrice} ₪`;
  };

  const handleSaveSaleConfig = () => {
    if (!saleConfigForm.discountPercentage || saleConfigForm.discountPercentage <= 0 || saleConfigForm.discountPercentage >= 100) {
      alert(t('נא להזין אחוז הנחה תקין (בין 1 ל-99)', 'Please enter a valid discount (between 1 and 99)'));
      return;
    }
    if (saleConfigForm.urgencyType === 'time' && !saleConfigForm.endDate) {
      alert(t('נא לבחור תאריך סיום למבצע', 'Please choose an end date for the sale'));
      return;
    }

    let urgencyText = '';
    if (saleConfigForm.urgencyType === 'people') {
      urgencyText = s(`נשארו ${saleConfigForm.peopleLeft} מקומות בלבד!`, `Only ${saleConfigForm.peopleLeft} spots left!`);
    } else {
      const dateParts = saleConfigForm.endDate.split('-');
      const formattedDate = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}` : saleConfigForm.endDate;
      urgencyText = s(`המבצע מסתיים ב-${formattedDate} בשעה ${saleConfigForm.endTime}!`, `The sale ends on ${formattedDate} at ${saleConfigForm.endTime}!`);
    }

    const defaultText = s(`מבצע השקה: ב-${saleConfigForm.discountPercentage}% הנחה! - ${urgencyText}`, `Launch sale: ${saleConfigForm.discountPercentage}% off! - ${urgencyText}`);

    const newData = {
      ...siteData,
      saleBannerActive: true,
      saleBannerText: defaultText,
      saleConfig: { ...saleConfigForm }
    };

    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
    setIsSaleModalOpen(false);
  };

  // העלאת התמונות ישירות ל-Supabase Storage בשרת
  const handleStoryImagesSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsLoading(true);
    const uploadedUrls: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const { url } = await uploadSiteAssetWithError(files[i]);
      if (url) {
        uploadedUrls.push(url);
      } else {
        alert(t(`העלאת התמונה ${files[i].name} נכשלה. נסה שוב.`, `Uploading ${files[i].name} failed. Please try again.`));
      }
    }

    setNewStoryImages((prev) => [...prev, ...uploadedUrls]);
    setIsLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeSelectedImage = (indexToRemove: number) => {
    setNewStoryImages((prev) => prev.filter((_, i) => i !== indexToRemove));
  };

  const handleSaveStoryGroup = () => {
    if (!newStoryTitle.trim()) { alert(t('נא להזין שם לסטורי', 'Please enter a name for the story')); return; }
    if (newStoryImages.length === 0) { alert(t('נא לבחור לפחות תמונה אחת', 'Please choose at least one image')); return; }
    const newStoryGroup = { title: newStoryTitle, images: newStoryImages };
    const updatedStories = [...(siteData.stories || []), newStoryGroup];
    const newData = { ...siteData, stories: updatedStories };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
    setNewStoryTitle('');
    setNewStoryImages([]);
    setIsStoryEditorOpen(false);
  };

  const deleteStoryGroup = (index: number) => {
    if (!isEditing) return;
    const newStories = siteData.stories.filter((_: any, i: number) => i !== index);
    const newData = { ...siteData, stories: newStories };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
    setActiveStoryGroupIndex(null);
  };

  const nextStoryImage = () => {
    if (activeStoryGroupIndex === null) return;
    const currentGroup = siteData.stories[activeStoryGroupIndex];
    if (activeStoryImageIndex < currentGroup.images.length - 1) {
      setActiveStoryImageIndex((prev) => prev + 1);
    } else if (activeStoryGroupIndex < siteData.stories.length - 1) {
      setActiveStoryGroupIndex((prev) => prev! + 1);
      setActiveStoryImageIndex(0);
    } else {
      setActiveStoryGroupIndex(null);
    }
  };

  const prevStoryImage = () => {
    if (activeStoryGroupIndex === null) return;
    if (activeStoryImageIndex > 0) {
      setActiveStoryImageIndex((prev) => prev - 1);
    } else if (activeStoryGroupIndex > 0) {
      const prevGroupIndex = activeStoryGroupIndex - 1;
      setActiveStoryGroupIndex(prevGroupIndex);
      setActiveStoryImageIndex(siteData.stories[prevGroupIndex].images.length - 1);
    }
  };

  const updateService = (index: number, field: string, value: string) => {
    if (!isEditing) return;
    const newServices = [...siteData.services];
    newServices[index][field] = value;
    const newData = { ...siteData, services: newServices };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
  };

  // העלאת תמונה לשירות או לתמונת הפתיחה (נשמרת בענן, מוגבלת ל-3MB)
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [showDesign, setShowDesign] = useState(false);
  const uploadImageTo = async (key: string, file: File | undefined, apply: (url: string) => void) => {
    if (!isEditing || !file) return;
    setUploadingKey(key);
    const { url, error } = await uploadSiteAssetWithError(file);
    setUploadingKey(null);
    if (!url) return alert(error || t('שגיאה בהעלאת התמונה.', 'Could not upload the image.'));
    apply(url);
  };

  const addService = () => {
    if (!isEditing) return;
    const newService = { name: s('שירות חדש', 'New service'), description: s('לחץ כאן כדי לערוך את תיאור השירות.', 'Click here to edit the service description.'), price: '100 ₪', duration: s('60 דקות', '60 minutes') };
    const newData = { ...siteData, services: [...siteData.services, newService] };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
  };

  const addWizardService = (service: NewService) => {
    if (!isEditing) return;
    const newData = { ...siteData, services: [...siteData.services, service] };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
    setShowServiceWizard(false);
  };

  const removeService = (index: number) => {
    if (!isEditing) return;
    if (siteData.services.length <= 1) { alert(t('חייב להשאיר לפחות שירות אחד באתר.', 'The site must keep at least one service.')); return; }
    const newServices = siteData.services.filter((_: any, i: number) => i !== index);
    const newData = { ...siteData, services: newServices };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
  };

  const moveService = (index: number, direction: 'up' | 'down') => {
    if (!isEditing) return;
    const newServices = [...siteData.services];
    if (direction === 'up' && index > 0) {
      const temp = newServices[index];
      newServices[index] = newServices[index - 1];
      newServices[index - 1] = temp;
    } else if (direction === 'down' && index < newServices.length - 1) {
      const temp = newServices[index];
      newServices[index] = newServices[index + 1];
      newServices[index + 1] = temp;
    } else {
      return;
    }
    const newData = { ...siteData, services: newServices };
    setSiteData(newData);
    localStorage.setItem('generatedSite', JSON.stringify(newData));
  };

  const scrollToContact = () => document.getElementById('contact-section')?.scrollIntoView({ behavior: 'smooth' });
  const openBookingModal = (serviceName = '') => { setSelectedService(serviceName); setIsBookingModalOpen(true); };
  const handleFormSubmit = (e: any) => { e.preventDefault(); alert(t('במערכת האמיתית, הפרטים יישלחו כעת ישירות לבעל העסק!', 'On the live site, these details are sent straight to the business owner.')); };

  const resetAndGoHome = () => { localStorage.removeItem('generatedSite'); setSiteData(null); setShowSettings(false); };

  // שומר את האתר בשרת (חובה להתחבר), ורק אז ממשיך לתשלום או לדשבורד.
  const handlePublish = async () => {
    if (!siteData.contactPhone && !confirm(t('לא הגדרתם מספר טלפון לעסק (בתחתית העורך, "הגדרת וואטסאפ לעסק").\nבלי מספר, לקוחות שקובעים תור או מתעניינים במוצר לא יוכלו לשלוח לכם הודעה.\n\nלשמור בכל זאת?', 'You have not set a business phone number (at the bottom of the editor, "WhatsApp for your business").\nWithout a number, customers who book or ask about a product cannot message you.\n\nSave anyway?'))) return;
    setIsSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login?next=/create');
        return;
      }

      const { id, ...content } = siteData;
      const res = await fetch('/api/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ id, name: siteData.businessName, content }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t('שגיאה בשמירת האתר', 'Could not save the site'));

      const saved = { ...siteData, id: data.id };
      setSiteData(saved);
      localStorage.setItem('generatedSite', JSON.stringify(saved));

      router.push(isPro ? '/dashboard' : '/checkout');
    } catch (error) {
      alert(error instanceof Error ? error.message : t('שגיאה בשמירת האתר', 'Could not save the site'));
    } finally {
      setIsSaving(false);
    }
  };

  const getWhatsappLink = () => {
    if (!siteData.contactPhone) return "#";
    const cleanPhone = siteData.contactPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) {
      return `https://wa.me/972${cleanPhone.substring(1)}`;
    }
    return `https://wa.me/${cleanPhone}`;
  };

  if (siteData) {
    // מראה האתר לפי תחום העסק: אותו מראה שהלקוחות יראו (utils/site-theme.ts)
    const look = siteLook(siteData);
    const mode = siteModeOf(siteData);
    const heroKind = heroLayoutOf(siteData);
    const fullHero = heroKind === 'full';
    const splitHero = heroKind === 'split';
    const tint = sectionTint(siteData.themeColor, look.tint, mode);
    const accentText = mode === 'dark' ? accentOnDark(siteData.themeColor) : siteData.themeColor;
    const centered = look.heroAlign === 'center';

    return (
      <div dir={dirOf(siteLang)} data-site-mode={mode} data-hero={heroKind} data-services={servicesStyleOf(siteData)} data-about={aboutStyleOf(siteData)} className={`site-scope min-h-screen ${SITE_BODY_FONT} bg-slate-50 relative pb-32 selection:bg-blue-100 selection:text-blue-900`}>

        {/* === באנר מבצע עליון === */}
        {siteData.saleBannerActive && (
          <div className="bg-[#ff4500] text-white shadow-md relative z-[200] border-b-2 border-orange-600">
            <div className="max-w-6xl mx-auto flex items-center justify-center px-8 py-3">
              <input
                className="bg-transparent text-center text-white outline-none placeholder-white/70 w-full hover:bg-white/10 focus:bg-white/20 rounded px-2 py-1 transition-colors font-extrabold text-base md:text-xl tracking-wide"
                value={siteData.saleBannerText || ''}
                onChange={(e) => updateField('saleBannerText', e.target.value)}
                disabled={!isEditing}
                placeholder={s('כתוב כאן את המבצע שלך...', 'Write your sale here...')}
              />
              
              {isEditing && (
                <button
                  onClick={() => updateField('saleBannerActive', false)}
                  className="absolute end-4 top-1/2 -translate-y-1/2 bg-black/20 hover:bg-black/40 rounded-full w-8 h-8 flex items-center justify-center text-sm transition-colors shadow"
                  title={t('כבה מבצע', 'Turn off sale')}
                >×</button>
              )}
            </div>
          </div>
        )}

        {/* === מודל הגדרת מבצע באחוזים === */}
        {isSaleModalOpen && (
          <div className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-[2rem] w-full max-w-lg overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-200">
              <div className="bg-gray-50 px-6 py-5 border-b border-gray-100 flex justify-between items-center">
                <h3 className="text-xl font-extrabold text-gray-800">{t('הגדרת מבצע חדש', 'Set up a new sale')}</h3>
                <button onClick={() => setIsSaleModalOpen(false)} className="text-gray-400 hover:text-gray-800 text-3xl transition-colors">&times;</button>
              </div>

              <div className="p-8 flex flex-col gap-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{t('על איזה שירות תרצה להפעיל את המבצע?', 'Which service is the sale for?')}</label>
                  <select
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-800 outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    value={saleConfigForm.serviceIndex}
                    onChange={(e) => setSaleConfigForm({ ...saleConfigForm, serviceIndex: Number(e.target.value) })}
                  >
                    {siteData.services?.map((s: any, idx: number) => (
                      <option key={idx} value={idx}>{s.name} ({t('מחיר מקורי:', 'Original price:')} {s.price})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{t('כמה אחוזי הנחה?', 'What discount, in percent?')}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="99"
                      className="w-full bg-white border border-red-300 rounded-xl px-4 py-3 pr-10 text-red-700 outline-none focus:ring-2 focus:ring-red-500 font-extrabold text-lg"
                      placeholder="20"
                      value={saleConfigForm.discountPercentage}
                      onChange={(e) => setSaleConfigForm({ ...saleConfigForm, discountPercentage: Number(e.target.value) })}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 font-extrabold text-red-700 text-lg">%</span>
                  </div>

                  <div className="mt-3 bg-red-50 p-3 rounded-lg border border-red-100 flex justify-between items-center text-sm">
                    <span className="text-gray-600 font-medium">{t('מחיר חדש ללקוח:', 'New price for customers:')}</span>
                    <span className="font-extrabold text-red-600 text-lg">
                      {calculateDiscount(siteData.services[saleConfigForm.serviceIndex]?.price || '0', saleConfigForm.discountPercentage)}
                    </span>
                  </div>
                </div>

                <div className="bg-orange-50 p-5 rounded-2xl border border-orange-100">
                  <label className="block text-sm font-bold text-orange-900 mb-3">{t('איך תרצה להגביל את המבצע?', 'How do you want to limit the sale?')}</label>
                  <div className="flex gap-4 mb-4">
                    <label className={`flex-1 flex items-center gap-2 cursor-pointer bg-white p-3 rounded-xl border transition-all ${saleConfigForm.urgencyType === 'people' ? 'border-orange-500 ring-2 ring-orange-200' : 'border-orange-200 hover:border-orange-400'}`}>
                      <input type="radio" name="urgency" value="people" checked={saleConfigForm.urgencyType === 'people'} onChange={() => setSaleConfigForm({ ...saleConfigForm, urgencyType: 'people' })} className="hidden" />
                      <span className="text-sm font-bold text-gray-700 w-full text-center">{t('כמות אנשים', 'Number of people')}</span>
                    </label>
                    <label className={`flex-1 flex items-center gap-2 cursor-pointer bg-white p-3 rounded-xl border transition-all ${saleConfigForm.urgencyType === 'time' ? 'border-orange-500 ring-2 ring-orange-200' : 'border-orange-200 hover:border-orange-400'}`}>
                      <input type="radio" name="urgency" value="time" checked={saleConfigForm.urgencyType === 'time'} onChange={() => setSaleConfigForm({ ...saleConfigForm, urgencyType: 'time' })} className="hidden" />
                      <span className="text-sm font-bold text-gray-700 w-full text-center">{t('זמן מוגבל', 'Limited time')}</span>
                    </label>
                  </div>

                  {saleConfigForm.urgencyType === 'people' ? (
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1">{t('כמה נרשמים למבצע?', 'How many can sign up?')}</label>
                      <input type="number" className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-800 outline-none font-bold" min="1" value={saleConfigForm.peopleLeft} onChange={(e) => setSaleConfigForm({ ...saleConfigForm, peopleLeft: Number(e.target.value) })} />
                    </div>
                  ) : (
                    <div className="flex gap-4">
                      <div className="flex-1">
                        <label className="block text-xs font-bold text-gray-600 mb-1">{t('תאריך סיום:', 'End date:')}</label>
                        <input type="date" className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-800 outline-none font-medium" value={saleConfigForm.endDate} onChange={(e) => setSaleConfigForm({ ...saleConfigForm, endDate: e.target.value })} />
                      </div>
                      <div className="flex-1">
                        <label className="block text-xs font-bold text-gray-600 mb-1">{t('שעת סיום:', 'End time:')}</label>
                        <input type="time" className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-800 outline-none font-medium" value={saleConfigForm.endTime} onChange={(e) => setSaleConfigForm({ ...saleConfigForm, endTime: e.target.value })} />
                      </div>
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-3 text-center">{t('ההגבלה שתבחר תתווסף לטקסט הבאנר בראש העמוד.', 'The limit you choose is added to the banner text at the top of the page.')}</p>
                </div>

                <button onClick={handleSaveSaleConfig} className="w-full bg-gradient-to-r from-red-600 to-orange-500 text-white font-black py-4 rounded-xl shadow-lg hover:shadow-red-500/30 hover:scale-[1.02] transition-all text-lg">
                  {t('הפעל מבצע עכשיו', 'Start the sale now')}
                </button>
              </div>
            </div>
          </div>
        )}

        {isHoursModalOpen && (
          <ScheduleEditor
            schedule={getSchedule(siteData)}
            closures={getClosures(siteData)}
            overrides={getOverrides(siteData)}
            onClose={() => setIsHoursModalOpen(false)}
            onSave={(schedule, closures, overrides) => {
              updateFields({ schedule, closures, overrides, workingHours: formatSchedule(schedule) });
              setIsHoursModalOpen(false);
            }}
          />
        )}

{/* === מודל הוספת סטורי === */}
        {isStoryEditorOpen && (
          <div className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-[2rem] w-full max-w-lg overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-200">
              <div className="bg-gray-50 px-6 py-5 border-b border-gray-100 flex justify-between items-center">
                <h3 className="text-xl font-extrabold text-gray-800">{t('הוספת סטורי חדש', 'Add a new story')}</h3>
                <button onClick={() => setIsStoryEditorOpen(false)} className="text-gray-400 hover:text-gray-800 text-3xl transition-colors">&times;</button>
              </div>
              <div className="p-8 flex flex-col gap-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{t('איך נקרא לסטורי הזה?', 'What should this story be called?')}</label>
                  <input className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-5 py-4 text-gray-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all" placeholder={t('לדוגמה: לפני ואחרי / הלקוחות שלנו', 'For example: Before and after / Our customers')} value={newStoryTitle} onChange={(e) => setNewStoryTitle(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{t('בחר תמונות (אפשר לבחור כמה ביחד)', 'Choose images (you can pick several)')}</label>
                  <div onClick={() => fileInputRef.current?.click()} className="w-full border-2 border-dashed border-gray-300 rounded-2xl p-10 text-center cursor-pointer hover:bg-blue-50 hover:border-blue-400 transition-all flex flex-col items-center justify-center group">
                    <ImageIcon className="w-10 h-10 mb-3 text-gray-400" />
                    <span className="font-bold text-blue-600 text-lg">{t('לחץ כאן כדי לבחור תמונות', 'Click here to choose images')}</span>
                  </div>
                  <input type="file" accept="image/*" multiple ref={fileInputRef} onChange={handleStoryImagesSelect} className="hidden" />
                </div>
                {newStoryImages.length > 0 && (
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">{t('תמונות שנבחרו', 'Selected images')} ({newStoryImages.length}):</label>
                    <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                      {newStoryImages.map((img, idx) => (
                        <div key={idx} className="relative w-24 h-24 flex-shrink-0 rounded-xl overflow-hidden border border-gray-200 shadow-sm group">
                          <img src={img} className="w-full h-full object-cover" />
                          <button onClick={() => removeSelectedImage(idx)} className="absolute top-1 right-1 bg-red-500/90 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">&times;</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="bg-gray-50 px-8 py-5 border-t border-gray-100 flex gap-4">
                <button onClick={handleSaveStoryGroup} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg hover:shadow-blue-600/30 hover:-translate-y-0.5">{t('שמור והוסף לאתר', 'Save and add to the site')}</button>
                <button onClick={() => setIsStoryEditorOpen(false)} className="px-8 bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 font-bold py-4 rounded-2xl transition-all shadow-sm">{t('ביטול', 'Cancel')}</button>
              </div>
            </div>
          </div>
        )}

        {/* === צופה הסטוריז === */}
        {activeStoryGroupIndex !== null && siteData.stories?.[activeStoryGroupIndex] && (
          <div className="fixed inset-0 z-[400] bg-black/95 flex flex-col items-center justify-center animate-in fade-in duration-300">
            <button onClick={() => setActiveStoryGroupIndex(null)} className="absolute top-6 right-6 text-white text-4xl hover:text-gray-300 z-50 drop-shadow-md transition-colors">&times;</button>
            <div className="absolute top-6 left-1/2 -translate-x-1/2 w-full max-w-md px-4 z-40 flex flex-col gap-3">
              <div className="flex gap-1.5 w-full">
                {siteData.stories[activeStoryGroupIndex].images.map((_: any, idx: number) => (
                  <div key={idx} className={`h-1 flex-1 rounded-full transition-all duration-300 ${idx === activeStoryImageIndex ? 'bg-white' : 'bg-white/30'}`} />
                ))}
              </div>
              <div className="text-white text-center font-bold text-lg drop-shadow-md tracking-wide">{siteData.stories[activeStoryGroupIndex].title}</div>
            </div>
            <div className="relative w-full max-w-md h-[80vh] flex items-center justify-center">
              <button onClick={prevStoryImage} className="absolute right-0 w-1/2 h-full z-20 flex items-center justify-start px-4 sm:justify-center sm:w-auto sm:right-[-70px] sm:hover:bg-white/10 sm:rounded-full sm:h-14 sm:w-14 cursor-pointer group outline-none">
                <div className="text-white opacity-0 sm:opacity-100 group-hover:scale-110 transition-all drop-shadow-lg"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-10 h-10"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg></div>
              </button>
              <img src={siteData.stories[activeStoryGroupIndex].images[activeStoryImageIndex]} alt="Story content" className="max-w-full max-h-full object-contain rounded-2xl select-none relative z-10 shadow-2xl" />
              <button onClick={nextStoryImage} className="absolute left-0 w-1/2 h-full z-20 flex items-center justify-end px-4 sm:justify-center sm:w-auto sm:left-[-70px] sm:hover:bg-white/10 sm:rounded-full sm:h-14 sm:w-14 cursor-pointer group outline-none">
                <div className="text-white opacity-0 sm:opacity-100 group-hover:scale-110 transition-all drop-shadow-lg"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-10 h-10"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg></div>
              </button>
            </div>
            {isEditing && (
              <button onClick={() => deleteStoryGroup(activeStoryGroupIndex)} className="absolute bottom-10 bg-red-600/90 text-white px-8 py-4 rounded-full font-bold shadow-2xl hover:bg-red-500 hover:scale-105 transition-all z-50 backdrop-blur-md border border-red-400/30">{t('מחק את הקבוצה הזו', 'Delete this group')}</button>
            )}
          </div>
        )}

        {isTranslating && (
          <div className="fixed inset-0 z-[600] bg-black/50 flex items-center justify-center p-4" dir={t.dir} role="status">
            <div className="bg-white rounded-2xl px-8 py-6 font-bold text-gray-800 shadow-2xl">{t('מתרגם את האתר... זה לוקח כמה שניות', 'Translating the site... this takes a few seconds')}</div>
          </div>
        )}
        {isBookingModalOpen && siteData.id && (
          <SiteLangContext.Provider value={siteLangOf(siteData)}>
          <BookingModal
            preview
            siteId={siteData.id}
            businessName={siteData.businessName}
            services={siteData.services || []}
            themeColor={siteData.themeColor}
            title={siteData.bookingTitle}
            text={siteData.bookingText}
            contactPhone={siteData.contactPhone}
            initialService={selectedService}
            onClose={() => setIsBookingModalOpen(false)}
          />
          </SiteLangContext.Provider>
        )}
        {isBookingModalOpen && !siteData.id && (
          <div className="fixed inset-0 z-[500] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir={t.dir}>
            <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 text-center space-y-4">
              <ClockIcon className="w-10 h-10 mx-auto text-gray-400" />
              <h3 className="text-2xl font-extrabold text-gray-900">{t('קודם צריך לשמור את האתר', 'Save the site first')}</h3>
              <p className="text-gray-600">{t('קביעת תור אמיתית עובדת רק באתר שנשמר. לחצו על הכפתור הכהה בתחתית הדף ("שמור" או "פרסם"), ואז חזרו לכאן כדי לבדוק אותה.', 'Real booking works only on a saved site. Click the dark button at the bottom of the page ("Save" or "Publish"), then come back here to test it.')}</p>
              <button onClick={() => setIsBookingModalOpen(false)} className="w-full bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-black">{t('הבנתי', 'Got it')}</button>
            </div>
          </div>
        )}

{/* === הדר עליון === */}
        <header className="bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-200/50 py-4 px-6 md:px-12 flex justify-between items-center sticky top-0 z-[100] transition-all">
          <input
            className="text-2xl font-extrabold text-gray-900 bg-transparent outline-none w-auto max-w-[110px] sm:max-w-[200px] md:max-w-md transition-colors hover:bg-gray-100/50 focus:bg-gray-100 cursor-text rounded-lg px-2 py-1 tracking-tight"
            value={siteData.businessName || s('שם העסק', 'Business name')}
            onChange={(e) => updateField('businessName', e.target.value)}
          />

          <div className="flex items-center gap-2 md:gap-5 relative">
            <button
              type="button"
              onClick={() => { if (confirm(t('לחזור לדשבורד? שינויים שלא נשמרו יאבדו.', 'Back to the dashboard? Unsaved changes will be lost.'))) router.push('/dashboard'); }}
              className="bg-gray-50 text-gray-700 border border-gray-200 px-3 sm:px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm shadow-sm hover:bg-gray-100 transition-all whitespace-nowrap"
            >
              {t('לדשבורד', 'Dashboard')}
            </button>
            <button
              type="button"
              onClick={() => setShowDesign(true)}
              className="bg-gray-900 text-white px-3 sm:px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm shadow-sm hover:bg-black transition-all whitespace-nowrap"
            >
              {t('עיצוב', 'Design')}
            </button>
            <button onClick={() => setShowSettings(!showSettings)} className="bg-gray-50 p-2.5 rounded-full border border-gray-200 hover:bg-gray-100 hover:scale-105 transition-all text-xl shadow-sm text-gray-700" aria-label={t('הגדרות האתר', 'Site settings')}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg></button>
            {showSettings && (
              <div dir={t.dir} className="absolute top-14 end-0 bg-white border border-gray-100 shadow-2xl rounded-2xl w-64 overflow-hidden flex flex-col z-[100] animate-in slide-in-from-top-2">
                {!siteData.saleBannerActive && (
                  <button className="px-5 py-4 text-start hover:bg-orange-50 text-orange-600 font-bold flex justify-between items-center transition-colors border-b border-gray-50" onClick={() => { setIsSaleModalOpen(true); setShowSettings(false); }}>
                    <span>{t('הפעל סייל/מבצע', 'Start a sale')}</span>
                  </button>
                )}
                <button className="px-5 py-4 text-start hover:bg-blue-50 border-b border-gray-50 text-blue-700 font-bold flex justify-between items-center transition-colors" onClick={() => { updateField('bookingEnabled', siteData.bookingEnabled === false); setShowSettings(false); }}>
                  <span>{siteData.bookingEnabled === false ? t('הפעל קביעת תורים', 'Turn on booking') : t('כבה קביעת תורים', 'Turn off booking')}</span>
                </button>
                {siteData.bookingEnabled !== false && (
                  <button className="px-5 py-4 text-start hover:bg-blue-50 border-b border-gray-50 text-blue-700 font-bold flex justify-between items-center transition-colors" onClick={() => { updateField('emailNotifications', siteData.emailNotifications === false); setShowSettings(false); }}>
                    <span>{siteData.emailNotifications === false ? t('הפעל מייל על תור חדש', 'Turn on new booking e-mails') : t('כבה מייל על תור חדש', 'Turn off new booking e-mails')}</span>
                  </button>
                )}
                <button disabled={isTranslating} className="px-5 py-4 text-start hover:bg-blue-50 border-b border-gray-50 text-blue-700 font-bold flex justify-between items-center transition-colors disabled:opacity-50" onClick={switchLanguage}>
                  <span>{siteLangOf(siteData) === 'en' ? t('שפה ראשית: English (החלף לעברית)', 'Site main language: English (switch to Hebrew)') : t('שפה ראשית: עברית (החלף לאנגלית)', 'Site main language: Hebrew (switch to English)')}</span>
                </button>
                <button disabled={isTranslating} className="px-5 py-4 text-start hover:bg-blue-50 border-b border-gray-50 text-blue-700 font-bold flex justify-between items-center transition-colors disabled:opacity-50" onClick={addLangSwitch}>
                  <span>{hasLangSwitch ? t('כפתור עברית/English: פעיל (עדכן תרגום)', 'Hebrew/English button: on (update translation)') : t('הוסף לאתר כפתור עברית/English', 'Add a Hebrew/English button to the site')}</span>
                </button>
                {hasLangSwitch && (
                  <button className="px-5 py-4 text-start hover:bg-red-50 border-b border-gray-50 text-red-600 font-bold flex justify-between items-center transition-colors" onClick={removeLangSwitch}>
                    <span>{t('הסר את כפתור עברית/English', 'Remove the Hebrew/English button')}</span>
                  </button>
                )}
                <button className="px-5 py-4 text-start hover:bg-blue-50 border-b border-gray-50 text-blue-700 font-bold flex justify-between items-center transition-colors" onClick={() => { updateField('showServices', siteData.showServices === false); setShowSettings(false); }}>
                  <span>{siteData.showServices === false ? t('הצג סעיף שירותים', 'Show services section') : t('הסתר סעיף שירותים', 'Hide services section')}</span>
                </button>
                {(siteData.catalog || []).length === 0 && (
                  <button className="px-5 py-4 text-start hover:bg-blue-50 border-b border-gray-50 text-blue-700 font-bold flex justify-between items-center transition-colors" onClick={() => { updateField('showProducts', siteData.showProducts !== true); setShowSettings(false); }}>
                    <span>{siteData.showProducts === true ? t('הסתר סעיף מוצרים', 'Hide products section') : t('הוסף סעיף מוצרים', 'Add products section')}</span>
                  </button>
                )}
                <button className="px-5 py-4 text-start hover:bg-gray-50 border-b border-gray-50 text-gray-700 font-medium flex justify-between items-center transition-colors" onClick={() => setShowSettings(false)}><span>{t('המשך עריכה', 'Keep editing')}</span></button>
                <button className="px-5 py-4 text-start hover:bg-red-50 text-red-600 font-medium flex justify-between items-center transition-colors border-b border-gray-50" onClick={resetAndGoHome}><span>{t('יצירת אתר חדש', 'Create a new site')}</span></button>
                <div className="px-5 py-4 border-b border-gray-50 flex justify-between items-center text-gray-700 font-medium"><span>{t('שפת העורך', 'Editor language')}</span><LangSwitch className="text-sm font-bold text-blue-700" /></div>
                
                <button className="px-5 py-4 text-start hover:bg-red-100 text-red-700 font-bold flex justify-between items-center transition-colors bg-red-50/50" onClick={() => { setShowSettings(false); router.push('/dashboard?subscription=1'); }}>
                  <span>{t('הפסקת תשלום (ביטול מנוי)', 'Stop payment (cancel plan)')}</span>
                </button>
              </div>
            )}
            {siteData.bookingEnabled !== false && (
              <button onClick={() => openBookingModal()} className="hidden md:block bg-gray-50 text-gray-800 border border-gray-200 px-6 py-2.5 rounded-full font-bold shadow-sm hover:bg-gray-100 hover:shadow transition-all">{s('קביעת תור', 'Book now')}</button>
            )}
            <button onClick={scrollToContact} className="hidden sm:block text-white px-4 sm:px-7 py-2.5 rounded-full font-bold text-sm sm:text-base whitespace-nowrap shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all" style={{ backgroundColor: siteData.themeColor }}>{s('צור קשר', 'Contact')}</button>
          </div>
        </header>

        {/* === פאנל צבעים מרחף === */}
        <div className="fixed bottom-28 left-1/2 transform -translate-x-1/2 z-50 max-w-[calc(100vw-16px)] bg-white/90 backdrop-blur-md px-3 sm:px-6 py-3 sm:py-3.5 rounded-full shadow-2xl border border-gray-100 flex items-center gap-2 sm:gap-3 transition-all">
          <span className="hidden sm:inline text-sm font-bold text-gray-700 me-2">{t('צבע מותג:', 'Brand color:')}</span>
          {themeColors.map((color) => (
            <button key={color} onClick={() => updateField('themeColor', color)} aria-label={`${t('צבע', 'Color')} ${color}`} className={`w-8 h-8 rounded-full transition-all ${siteData.themeColor === color ? 'ring-4 ring-offset-2 ring-gray-200 scale-110 shadow-md' : 'border border-gray-200 shadow-sm hover:scale-110'}`} style={{ backgroundColor: color }} />
          ))}
          {/* כל צבע שרוצים: בורר הצבעים של המכשיר */}
          <label
            className={`relative w-8 h-8 rounded-full overflow-hidden cursor-pointer shadow-sm focus-within:ring-4 focus-within:ring-offset-2 focus-within:ring-gray-300 ${!themeColors.includes(siteData.themeColor) ? 'ring-4 ring-offset-2 ring-gray-200' : 'border border-gray-200'}`}
            title={t('צבע אחר', 'Other color')}
            style={{ background: !themeColors.includes(siteData.themeColor) && siteData.themeColor ? siteData.themeColor : 'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)' }}
          >
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(siteData.themeColor || '') ? siteData.themeColor : '#2563eb'} onChange={(e) => updateField('themeColor', e.target.value)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" aria-label={t('בחירת צבע מותג אחר', 'Choose another brand color')} />
          </label>
        </div>

        {/* === חלון עיצוב: סגנון, גופן וצבע === */}
        {showDesign && (
          <div className="fixed inset-0 z-[250] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowDesign(false)}>
            <div role="dialog" aria-modal="true" aria-labelledby="design-title" dir={t.dir} className="bg-white w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 space-y-7" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 id="design-title" className="text-2xl font-extrabold text-gray-900">{t('עיצוב האתר', 'Site design')}</h3>
                <button type="button" onClick={() => setShowDesign(false)} aria-label={t('סגירה', 'Close')} className="bg-gray-100 text-gray-600 hover:bg-gray-200 w-10 h-10 rounded-full text-xl">×</button>
              </div>

              <fieldset>
                <legend className="font-bold text-gray-900 mb-3">{t('מראה', 'Look')}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([['light', t('בהיר', 'Light'), t('רקע לבן ונקי', 'Clean white background')], ['dark', t('כהה ויוקרתי', 'Dark and luxurious'), t('רקע כהה, מתאים לצבע זהב', 'Dark background, suits a gold color')]] as const).map(([id, label, hint]) => {
                    const on = (siteData.siteMode === 'dark' ? 'dark' : 'light') === id;
                    return (
                      <button key={id} type="button" aria-pressed={on} onClick={() => updateField('siteMode', id)} className={`text-right p-3 rounded-xl border-2 ${on ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
                        <span className={`block h-8 rounded-lg mb-2 border ${id === 'dark' ? 'bg-[#14110f] border-[#14110f]' : 'bg-white border-gray-200'}`} aria-hidden="true" />
                        <span className="block font-bold text-gray-900">{label}</span>
                        <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="font-bold text-gray-900 mb-3">{t('פתיחת האתר', 'Site opening')}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([['card', t('תמונה במסגרת', 'Framed image'), t('תמונה עם פינות, מתחת לתפריט', 'Rounded image under the menu')], ['full', t('תמונה על כל המסך', 'Full-screen image'), t('גדולה ודרמטית, התפריט עליה', 'Big and dramatic, with the menu over it')], ['split', t('טקסט ותמונה בצד', 'Text with image beside it'), t('כותרת בצד אחד ותמונה גבוהה בשני', 'Title on one side, tall image on the other')]] as const).map(([id, label, hint]) => {
                    const on = heroKind === id;
                    return (
                      <button key={id} type="button" aria-pressed={on} onClick={() => updateField('heroLayout', id)} className={`text-right p-3 rounded-xl border-2 ${on ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
                        <span className="block font-bold text-gray-900">{label}</span>
                        <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="font-bold text-gray-900 mb-3">{t('חלק השירותים', 'Services section')}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {([['list', t('רשימה', 'List'), t('שורות עם תמונה קטנה', 'Rows with a small image')], ['cards', t('כרטיסים', 'Cards'), t('כרטיס עם תמונה גדולה', 'Card with a large image')], ['menu', t('תפריט', 'Menu'), t('שתי עמודות, בלי תמונות', 'Two columns, no images')]] as const).map(([id, label, hint]) => {
                    const on = servicesStyleOf(siteData) === id;
                    return (
                      <button key={id} type="button" aria-pressed={on} onClick={() => updateField('servicesStyle', id)} className={`text-right p-3 rounded-xl border-2 ${on ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
                        <span className="block font-bold text-gray-900">{label}</span>
                        <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="font-bold text-gray-900 mb-3">{t('חלק האודות', 'About section')}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([['split', t('טקסט ופרטים בצד', 'Text with details beside it'), t('פסקה, ולידה שעות וכתובת', 'A paragraph, with hours and address next to it')], ['centered', t('במרכז', 'Centered'), t('פסקה גדולה במרכז, פרטים מתחת', 'A large centered paragraph, details below')]] as const).map(([id, label, hint]) => {
                    const on = aboutStyleOf(siteData) === id;
                    return (
                      <button key={id} type="button" aria-pressed={on} onClick={() => updateField('aboutStyle', id)} className={`text-right p-3 rounded-xl border-2 ${on ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
                        <span className="block font-bold text-gray-900">{label}</span>
                        <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="font-bold text-gray-900 mb-1">{t('סגנון', 'Style')}</legend>
                <p className="text-sm text-gray-500 mb-3">{t('משנה פינות, יישור וגוון הרקע. ברירת המחדל נבחרת לפי סוג העסק.', 'Changes corners, alignment and background tone. The default is chosen by business type.')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {STYLE_OPTIONS.map((o) => {
                    const on = (siteData.stylePreset || detectPreset(siteData)) === o.id;
                    return (
                      <button key={o.id} type="button" aria-pressed={on} onClick={() => updateField('stylePreset', o.id)} className={`text-right p-3 rounded-xl border-2 ${on ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
                        <span className="block font-bold text-gray-900">{t.lang === 'en' ? o.labelEn : o.label}</span>
                        <span className="block text-xs text-gray-500 mt-0.5">{t.lang === 'en' ? o.hintEn : o.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="font-bold text-gray-900 mb-3">{t('גופן לכותרות', 'Heading font')}</legend>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" aria-pressed={!siteData.headingFont} onClick={() => updateField('headingFont', '')} className={`text-right p-3 rounded-xl border-2 ${!siteData.headingFont ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
                    <span className="block font-bold text-gray-900">{t('לפי הסגנון', 'Match the style')}</span>
                    <span className="block text-xs text-gray-500 mt-0.5">{t('הגופן שמתאים לסגנון שנבחר', 'The font that suits the chosen style')}</span>
                  </button>
                  {FONT_OPTIONS.map((f) => {
                    const on = siteData.headingFont === f.id;
                    return (
                      <button key={f.id} type="button" aria-pressed={on} onClick={() => updateField('headingFont', f.id)} className={`text-right p-3 rounded-xl border-2 ${on ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
                        <span className={`block text-2xl text-gray-900 leading-tight ${f.className}`}>{siteData.businessName || s('שם העסק', 'Business name')}</span>
                        <span className="block text-xs text-gray-500 mt-1">{t.lang === 'en' ? f.labelEn : f.label}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="font-bold text-gray-900 mb-3">{t('צבע המותג', 'Brand color')}</legend>
                <div className="flex flex-wrap items-center gap-2.5">
                  {BRAND_SWATCHES.map(({ hex: color, name }) => (
                    <button key={color} type="button" onClick={() => updateField('themeColor', color)} aria-label={name} title={name} aria-pressed={siteData.themeColor === color} className={`w-9 h-9 rounded-full ${siteData.themeColor === color ? 'ring-4 ring-offset-2 ring-gray-300' : 'border border-gray-200'}`} style={{ backgroundColor: color }} />
                  ))}
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-full border border-gray-200 cursor-pointer text-sm font-bold text-gray-700 focus-within:ring-4 focus-within:ring-gray-300">
                    <input type="color" value={/^#[0-9a-f]{6}$/i.test(siteData.themeColor || '') ? siteData.themeColor : '#2563eb'} onChange={(e) => updateField('themeColor', e.target.value)} className="w-7 h-7 rounded-full border-0 p-0 bg-transparent cursor-pointer" />
                    {t('כל צבע אחר', 'Any other color')}
                  </label>
                </div>
                <p className="text-xs text-gray-500 mt-2">{t('כל צבעי הפלטה קריאים עם טקסט לבן. צבע אחר שבהיר מדי יוכהה מעט בכפתורים כדי שהטקסט יישאר קריא.', 'All palette colors are readable with white text. Another color that is too light is darkened a little on buttons so the text stays readable.')}{siteData.siteMode === 'dark' ? t(' במראה הכהה עדיף צבע בהיר יחסית, כמו זהב, ורוד או טורקיז, כדי שהכפתורים יבלטו.', ' With the dark look, a fairly light color such as gold, pink or turquoise works best, so the buttons stand out.') : ''}</p>
              </fieldset>

              <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-4">
                {t('תמונות: אפשר להחליף את תמונת הפתיחה (בכפתור שעליה), להוסיף תמונה לכל שירות, ולהוסיף גלריה שלמה בחלק "גלריה" שמתחת לשירותים.', 'Images: you can replace the opening image (with the button on it), add an image to each service, and add a whole gallery in the "Gallery" part below the services.')}
              </p>

              <button type="button" onClick={() => setShowDesign(false)} className="w-full bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black">
                {t('סיום', 'Done')}
              </button>
            </div>
          </div>
        )}

        <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50 flex gap-4">
          <button onClick={handlePublish} disabled={isSaving} className="bg-gray-900 text-white px-5 sm:px-10 py-3 sm:py-4 rounded-full shadow-2xl flex items-center gap-2 sm:gap-3 whitespace-nowrap hover:bg-black hover:shadow-black/20 hover:-translate-y-1 transition-all border border-gray-800 disabled:opacity-60 disabled:cursor-not-allowed">
            <span className="font-bold text-base sm:text-lg">
              {isSaving ? t('שומר...', 'Saving...') : isPro ? t('שמור את האתר', 'Save the site') : (
                <>
                  <span className="sm:hidden">{t('פרסם ב-29 ₪ לחודש', 'Publish for 29 ₪ a month')}</span>
                  <span className="hidden sm:inline">{t('פרסם את האתר ב-29 ₪ לחודש', 'Publish the site for 29 ₪ a month')}</span>
                </>
              )}
            </span>
          </button>
        </div>

        {/* === Hero Section === */}
        {splitHero ? (
          <div className="pt-8 md:pt-14 pb-12 px-4 max-w-6xl mx-auto grid md:grid-cols-2 gap-8 md:gap-14 items-center">
            <div className={`order-2 md:order-1 flex flex-col ${centered ? 'items-center text-center' : 'items-start text-right'}`}>
              <h1 contentEditable={isEditing} suppressContentEditableWarning={true} className={`${look.heading} !text-4xl md:!text-6xl text-gray-900 w-full bg-transparent ${centered ? 'text-center' : 'text-right'} outline-none p-2 rounded-lg transition-all hover:bg-gray-100 focus:bg-gray-100 cursor-text break-words leading-[1.1]`} onBlur={(e) => updateField('heroTitle', e.currentTarget.textContent || '')}>{siteData.heroTitle}</h1>
              <textarea className={`text-lg md:text-xl mt-3 w-full max-w-xl text-gray-600 bg-transparent ${centered ? 'text-center' : 'text-right'} outline-none rounded-xl p-3 transition-all resize-none leading-relaxed hover:bg-gray-100 focus:bg-gray-100 cursor-text`} value={siteData.heroSubtitle} onChange={(e) => updateField('heroSubtitle', e.target.value)} rows={2} />
            </div>
            <div className={`order-1 md:order-2 relative w-full aspect-[4/3] md:aspect-[4/5] overflow-hidden bg-gray-100 ${look.hero}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={siteData.generatedImageUrl || `https://image.pollinations.ai/prompt/${siteData.imageKeywords || 'modern business'}?width=1200&height=1500&nologo=true`} alt={s('תמונת העסק', 'Business photo')} className="absolute inset-0 w-full h-full object-cover" />
              {isEditing && (
                <label className="absolute top-4 left-4 z-20 bg-white/95 hover:bg-white text-gray-800 text-sm font-bold px-4 py-2.5 rounded-full shadow-lg cursor-pointer flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" />
                  {uploadingKey === 'hero' ? t('מעלה...', 'Uploading...') : t('החלף תמונה', 'Replace image')}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploadingKey !== null} onChange={(e) => { uploadImageTo('hero', e.target.files?.[0], (url) => updateField('generatedImageUrl', url)); e.target.value = ''; }} />
                </label>
              )}
            </div>
          </div>
        ) : (
        <div className={fullHero ? 'pb-12' : 'pt-8 pb-12 px-4 max-w-7xl mx-auto'}>
          <div className={`relative w-full overflow-hidden bg-gray-900 flex flex-col justify-end ${fullHero ? 'h-[80svh] min-h-[520px] max-h-[880px]' : `h-[420px] md:h-[560px] border border-gray-200/50 ${look.hero}`}`}>
            <img src={siteData.generatedImageUrl || `https://image.pollinations.ai/prompt/${siteData.imageKeywords || 'modern business'}?width=1920&height=1080&nologo=true`} alt={s('תמונת רקע לעסק', 'Business background photo')} className="absolute inset-0 w-full h-full object-cover" />
            <div className={`absolute inset-0 ${centered ? 'bg-gradient-to-t from-black/75 via-black/25 to-black/5' : 'bg-gradient-to-l from-black/75 via-black/40 to-black/10'}`} />
            {isEditing && (
              <label className="absolute top-4 left-4 z-20 bg-white/95 hover:bg-white text-gray-800 text-sm font-bold px-4 py-2.5 rounded-full shadow-lg cursor-pointer flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                {uploadingKey === 'hero' ? t('מעלה...', 'Uploading...') : t('החלף תמונת רקע', 'Replace background image')}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploadingKey !== null} onChange={(e) => { uploadImageTo('hero', e.target.files?.[0], (url) => updateField('generatedImageUrl', url)); e.target.value = ''; }} />
              </label>
            )}
            <div className={`relative z-10 w-full flex flex-col ${fullHero ? 'max-w-6xl mx-auto px-5 md:px-10 pb-16 md:pb-24' : 'max-w-3xl p-6 md:p-12'} ${centered ? 'items-center text-center mx-auto' : 'items-start text-right'}`}>
              <h1 contentEditable={isEditing} suppressContentEditableWarning={true} className={`${look.heading} ${fullHero ? '!text-5xl md:!text-7xl' : '!text-4xl md:!text-6xl'} text-white w-full bg-transparent ${centered ? 'text-center' : 'text-right'} outline-none p-2 transition-all hover:bg-black/30 focus:bg-black/50 cursor-text break-words leading-[1.1]`} onBlur={(e) => updateField('heroTitle', e.currentTarget.textContent || '')}>{siteData.heroTitle}</h1>
              <textarea className={`text-lg md:text-xl mt-3 w-full max-w-xl text-white/90 bg-transparent ${centered ? 'text-center' : 'text-right'} outline-none rounded-xl p-3 transition-all resize-none leading-relaxed hover:bg-black/30 focus:bg-black/50 cursor-text`} value={siteData.heroSubtitle} onChange={(e) => updateField('heroSubtitle', e.target.value)} rows={2} />
            </div>
          </div>
        </div>
        )}

        {/* === סטוריז === */}
        <div className="w-full bg-transparent pb-12">
          <div className="max-w-5xl mx-auto px-4 flex gap-6 overflow-x-auto no-scrollbar items-start">
            {isEditing && (
              <div className="flex flex-col items-center gap-3 min-w-[90px]">
                <div onClick={() => setIsStoryEditorOpen(true)} className="w-[85px] h-[85px] rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center cursor-pointer hover:bg-white hover:border-gray-400 hover:shadow-md transition-all bg-gray-50 shadow-sm">
                  <span className="text-3xl text-gray-400">+</span>
                </div>
                <span className="text-xs font-bold text-gray-500 bg-white/50 px-2 py-1 rounded-full">{t('הוסף סטורי', 'Add story')}</span>
              </div>
            )}
            {siteData.stories?.map((storyGroup: any, index: number) => (
              <div key={index} className="flex flex-col items-center gap-3 min-w-[90px]">
                <div onClick={() => { setActiveStoryGroupIndex(index); setActiveStoryImageIndex(0); }} className="w-[85px] h-[85px] rounded-full p-[3px] cursor-pointer hover:scale-105 transition-transform shadow-md" style={{ background: `linear-gradient(to top right, ${siteData.themeColor}, #fcd34d)` }}>
                  <div className="w-full h-full rounded-full border-[3px] border-white overflow-hidden bg-white">
                    <img src={storyGroup.images[0]} alt={storyGroup.title} className="w-full h-full object-cover" />
                  </div>
                </div>
                <div className="text-xs font-bold text-center text-gray-700 w-full truncate px-1">{storyGroup.title}</div>
              </div>
            ))}
          </div>
        </div>

        {/* === על העסק + שעות פעילות === */}
        <section className="py-14 md:py-20 px-4" style={{ backgroundColor: tint }}>
          <div className="site-about max-w-5xl mx-auto grid md:grid-cols-5 gap-10 md:gap-14 items-start">
            <div className="site-about-text md:col-span-3">
              <h2 className={`${look.heading} text-4xl md:text-5xl text-gray-900 !mt-0 !mb-5`}>{s('על העסק', 'About us')}</h2>
              <textarea
                className="text-lg text-gray-700 w-full bg-transparent outline-none rounded-2xl p-3 -mr-3 transition-all resize-none hover:bg-white focus:bg-white focus:ring-4 focus:ring-gray-100 cursor-text leading-8"
                value={siteData.aboutText}
                onChange={(e) => updateField('aboutText', e.target.value)}
                rows={6}
              />
            </div>
            <div className={`site-about-info md:col-span-2 bg-white border border-gray-200 p-6 space-y-5 ${look.card}`}>
              <div className="flex gap-3">
                <ClockIcon className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-gray-900 !mb-0.5">{s('שעות פעילות', 'Opening hours')}</p>
                  <p className="text-gray-600 text-sm !mb-2">{siteData.workingHours || s('ימים א\'-ה\': 09:00 - 19:00', 'Sun-Thu: 09:00 - 19:00')}</p>
                  {isEditing && (
                    <button onClick={() => setIsHoursModalOpen(true)} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-4 py-2 rounded-full transition-all">
                      {t('עריכת שעות (קבוע או חד-פעמי)', 'Edit hours (regular or one-time)')}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex gap-3">
                <PinIcon className="w-5 h-5 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 !mb-0.5">{siteData.businessType === 'physical' ? s('כתובת', 'Address') : s('אזורי שירות', 'Service areas')}</p>
                  <input className="bg-transparent outline-none cursor-text hover:bg-gray-50 rounded px-1 -mr-1 w-full text-gray-600 text-sm focus:bg-gray-50 transition-colors" value={siteData.location} onChange={(e) => updateField('location', e.target.value)} />
                  {siteData.businessType === 'physical' && siteData.location && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      <a href={`https://waze.com/ul?q=${encodeURIComponent(siteData.location)}`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-1.5 rounded-full">Waze</a>
                      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(siteData.location)}`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-1.5 rounded-full">Google Maps</a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* === שירותים ומחירון === */}
        {siteData.showServices !== false && (
<div className="py-16 md:py-28 px-4 bg-white border-t border-gray-100">
          <div className="site-services max-w-6xl mx-auto grid md:grid-cols-12 gap-10 md:gap-16 items-start">
            <div className="site-services-head md:col-span-4 md:sticky md:top-28">
              <h2 className={`${look.heading} text-4xl md:text-5xl text-gray-900 !mt-0 !mb-8`}>{s('השירותים והמחירון', 'Services and prices')}</h2>
              <div className="flex flex-col gap-3">
                <button onClick={() => setShowServiceWizard(true)} className="bg-blue-50 border-2 border-blue-200 text-blue-700 hover:bg-blue-100 font-bold py-3.5 px-6 rounded-full transition-colors text-sm">
                  {t('הוסף שירות עם AI', 'Add a service with AI')}
                </button>
                <button onClick={addService} className="bg-white border-2 border-dashed border-gray-300 text-gray-600 hover:border-gray-500 hover:text-gray-900 font-bold py-3.5 px-6 rounded-full transition-colors text-sm">
                  {t('הוסף שירות חדש', 'Add a new service')}
                </button>
              </div>
            </div>

            <ul className="site-services-list md:col-span-8 divide-y divide-gray-200 border-y border-gray-200">
              {siteData.services?.map((service: any, index: number) => {
                const isServiceOnSale = siteData.saleBannerActive && siteData.saleConfig?.serviceIndex === index;

                return (
                  <li key={index} className="site-service group relative py-7 flex gap-5 md:gap-7 items-start">
                    {/* תמונת השירות */}
                    <div className={`site-service-img relative shrink-0 overflow-hidden ${service.image ? 'w-24 h-24 md:w-36 md:h-36' : 'w-24 h-24 md:w-36 md:h-36 bg-gray-50 border border-dashed border-gray-300'} ${look.card}`}>
                      {service.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={service.image} alt={service.name} className="w-full h-full object-cover" />
                      )}
                      {isEditing && (
                        <div className={`absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-1 text-center ${service.image ? 'opacity-0 group-hover:opacity-100 bg-black/40 transition-opacity' : ''}`}>
                          <label className="bg-white text-gray-800 hover:bg-gray-100 text-[11px] font-bold px-2.5 py-1.5 rounded-full shadow cursor-pointer flex items-center gap-1">
                            <ImageIcon className="w-3.5 h-3.5" />
                            {uploadingKey === `service-${index}` ? t('מעלה...', 'Uploading...') : service.image ? t('החלפה', 'Replace') : t('הוספת תמונה', 'Add image')}
                            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploadingKey !== null} onChange={(e) => { uploadImageTo(`service-${index}`, e.target.files?.[0], (url) => updateService(index, 'image', url)); e.target.value = ''; }} />
                          </label>
                          {service.image && (
                            <button type="button" onClick={() => updateService(index, 'image', '')} className="bg-white text-red-600 hover:bg-red-50 text-[11px] font-bold px-2.5 py-1 rounded-full shadow">{t('הסרה', 'Remove')}</button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-4">
                        <input className={`${look.heading} text-xl md:text-2xl flex-1 min-w-0 bg-transparent outline-none rounded-lg p-1 -mr-1 text-gray-900 hover:bg-gray-50 focus:bg-gray-50 cursor-text transition-colors`} value={service.name} onChange={(e) => updateService(index, 'name', e.target.value)} />
                        {isServiceOnSale ? (
                          <span className="whitespace-nowrap text-xl md:text-2xl font-extrabold text-red-600">
                            <span className="text-sm text-gray-400 line-through ml-2">{service.price}</span>
                            {calculateDiscount(service.price, siteData.saleConfig.discountPercentage)}
                          </span>
                        ) : (
                          <input
                            className="w-28 md:w-32 shrink-0 bg-transparent outline-none rounded-lg p-1 text-xl md:text-2xl font-extrabold text-left hover:bg-gray-50 focus:bg-gray-50 cursor-text transition-colors"
                            style={{ color: accentText }}
                            value={service.price}
                            onChange={(e) => updateService(index, 'price', e.target.value)}
                          />
                        )}
                      </div>
                      <textarea className="mt-1 text-gray-600 w-full bg-transparent outline-none rounded-lg p-1 -mr-1 text-[15px] md:text-base resize-none hover:bg-gray-50 focus:bg-gray-50 cursor-text transition-colors leading-relaxed" value={service.description} onChange={(e) => updateService(index, 'description', e.target.value)} rows={2} />
                      <div className={`${siteData.bookingEnabled === false ? 'hidden' : 'flex'} items-center gap-1.5 text-sm text-gray-500 mt-2`}>
                        <ClockIcon className="w-4 h-4" />
                        <input className="bg-transparent outline-none w-28 text-gray-600 hover:bg-gray-50 focus:bg-gray-50 cursor-text rounded px-1 transition-colors" value={service.duration || s('60 דקות', '60 minutes')} onChange={(e) => updateService(index, 'duration', e.target.value)} />
                      </div>
                    </div>

                    {isEditing && (
                      <div className="absolute top-2 left-0 flex gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        {index > 0 && <button onClick={() => moveService(index, 'up')} aria-label={t('העבר למעלה', 'Move up')} className="bg-gray-100 text-gray-600 w-8 h-8 rounded-full hover:bg-gray-200">↑</button>}
                        {index < siteData.services.length - 1 && <button onClick={() => moveService(index, 'down')} aria-label={t('העבר למטה', 'Move down')} className="bg-gray-100 text-gray-600 w-8 h-8 rounded-full hover:bg-gray-200">↓</button>}
                        <button onClick={() => removeService(index)} aria-label={t('מחיקת שירות', 'Delete service')} className="bg-red-50 text-red-500 w-8 h-8 rounded-full hover:bg-red-500 hover:text-white">×</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
)}

{showServiceWizard && (
          <ServiceWizard siteLang={siteLang} businessName={siteData.businessName} industry={formData.industry} onAdd={addWizardService} onClose={() => setShowServiceWizard(false)} />
        )}

{/* === גלריה === */}
        <GallerySection
          images={Array.isArray(siteData.gallery) ? siteData.gallery : []}
          headingClass={look.heading}
          cardClass={look.card}
          buttonClass={look.button}
          themeColor={siteData.themeColor}
          editable={isEditing}
          onChange={(gallery) => updateField('gallery', gallery)}
          onUpload={async (file) => {
            const { url, error } = await uploadSiteAssetWithError(file);
            if (!url) alert(error || t('שגיאה בהעלאת התמונה.', 'Could not upload the image.'));
            return url || null;
          }}
        />

{/* === קטגוריות מוצרים === */}
        {(siteData.showProducts === true || (siteData.catalog || []).length > 0) && (
          <CatalogEditor
            catalog={siteData.catalog || []}
            onChange={(catalog) => updateField('catalog', catalog)}
            themeColor={siteData.themeColor}
            businessName={siteData.businessName}
            industry={formData.industry}
          />
        )}

        {/* === צור קשר === */}
        <div id="contact-section" className="py-24 px-4 bg-gray-900 border-t border-gray-800">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-4xl md:text-5xl font-extrabold text-center text-white mb-16 tracking-tight">{s('דברו איתנו', 'Get in touch')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-24 items-center">
              <div className="text-center md:text-right">
                <textarea value={siteData.contactText || s('אשמח לשמוע מכם!', 'We would love to hear from you!')} onChange={(e) => updateField('contactText', e.target.value)} className="text-xl md:text-2xl text-gray-300 bg-transparent outline-none w-full resize-none hover:bg-gray-800 focus:bg-gray-800 p-4 rounded-2xl cursor-text font-medium leading-relaxed transition-colors" rows={3} />
                <div className="mt-8 p-8 bg-gray-800 rounded-[2rem] border border-gray-700 text-right shadow-xl">
                  <label className="block text-sm font-bold text-gray-400 mb-4 ">{t('הגדרת וואטסאפ לעסק:', 'WhatsApp for your business:')}</label>
                  <input className="w-full p-4 bg-gray-900 border border-gray-700 text-white rounded-xl outline-none text-left font-mono focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all" dir="ltr" placeholder="0501234567" value={siteData.contactPhone || ''} onChange={(e) => updateField('contactPhone', e.target.value)} />
                  <label className="block text-sm font-bold text-gray-400 mt-6 mb-2">{t('קישור לכתיבת ביקורת בגוגל (לא חובה):', 'Link for writing a Google review (optional):')}</label>
                  <input className="w-full p-4 bg-gray-900 border border-gray-700 text-white rounded-xl outline-none text-left font-mono text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all" dir="ltr" placeholder="https://g.page/r/..." value={siteData.googleReviewUrl || ''} onChange={(e) => updateField('googleReviewUrl', e.target.value)} />
                  <p className="text-xs text-gray-500 mt-2">{t('בפרופיל העסק בגוגל לוחצים על "בקשו ביקורות" ומעתיקים את הקישור. הוא יופיע באתר כשיש ביקורות.', 'In your Google business profile, click "Ask for reviews" and copy the link. It shows on the site when there are reviews.')}</p>
                </div>
              </div>
              <div className="bg-gray-800 p-10 md:p-12 rounded-[2.5rem] shadow-2xl border border-gray-700 relative overflow-hidden">
                <form onSubmit={handleFormSubmit} className="flex flex-col gap-5 relative z-10">
                  <input type="text" placeholder={s('שם מלא', 'Full name')} className="w-full p-4 rounded-xl border border-gray-700 bg-gray-900 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-all" required />
                  <input type="tel" placeholder={s('מספר טלפון', 'Phone number')} className="w-full p-4 rounded-xl border border-gray-700 bg-gray-900 text-white placeholder-gray-500 text-start transition-all" required />
                  <textarea placeholder={s('במה אפשר לעזור?', 'How can we help?')} className="w-full p-4 rounded-xl border border-gray-700 bg-gray-900 text-white placeholder-gray-500 resize-none transition-all" rows={4} />
                  <button type="submit" className="w-full py-5 mt-2 rounded-xl font-bold text-white shadow-xl text-lg hover:-translate-y-1 transition-all" style={{ backgroundColor: siteData.themeColor }}>{s('שלח פניה', 'Send')}</button>
                </form>
              </div>
            </div>
          </div>
        </div>

        {/* === כפתור וואטסאפ צף === */}
        {siteData.contactPhone && (
          <a
            href={getWhatsappLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="fixed bottom-6 end-6 bg-[#25D366] text-white w-16 h-16 rounded-full flex items-center justify-center shadow-2xl hover:scale-110 transition-all z-[300]"
            title={s('דברו איתנו בוואטסאפ', 'Message us on WhatsApp')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" fill="currentColor" viewBox="0 0 16 16">
              <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
            </svg>
          </a>
        )}

      </div>
    );
  }

  /* === טופס יצירת אתר ראשוני === */
  return (
    <div dir={t.dir} className="min-h-screen flex items-center justify-center bg-gray-50 p-4 font-sans py-12">
      <div className="max-w-2xl w-full bg-white rounded-[2.5rem] shadow-2xl shadow-gray-200/50 p-8 md:p-12 border border-gray-100 relative overflow-hidden">
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-2 text-center tracking-tight">{t('האתר המקצועי שלך בדרך', 'Your professional website is on its way')}</h1>
        <p className="text-gray-500 text-center mb-8 text-sm">{t('מלא את הפרטים הבאים כדי שה-AI שלנו יבנה לך אתר מעוצב בשניות', 'Fill in these details and our AI will build you a designed website in seconds')}</p>
        
        <form onSubmit={handleGenerate} className="space-y-5">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('שם העסק *', 'Business name *')}</label>
            <input
              type="text"
              name="businessName"
              required
              placeholder={t('לדוגמה: המספרה של יוסי / משרד עורכי דין כהן', 'For example: Joe\'s Barbershop / Cohen Law Office')}
              value={formData.businessName}
              onChange={handleChange}
              className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('תחום הפעילות *', 'Field of business *')}</label>
            <input
              type="text"
              name="industry"
              required
              placeholder={t('לדוגמה: עיצוב שיער לגברים / עורך דין לענייני משפחה', 'For example: Men\'s hairstyling / Family lawyer')}
              value={formData.industry}
              onChange={handleChange}
              className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('סוג השירות', 'Type of service')}</label>
            <select
              name="businessType"
              value={formData.businessType}
              onChange={handleChange}
              className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm"
            >
              <option value="physical">{t('מקום פיזי (הלקוחות מגיעים אליי)', 'A physical place (customers come to me)')}</option>
              <option value="home">{t('עד בית הלקוח / אונליין', 'At the customer\'s home / online')}</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('באיזו שפה האתר ללקוחות?', 'Which language is the site in, for your customers?')}</label>
            <select
              name="language"
              value={formData.language}
              onChange={handleChange}
              className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm"
            >
              <option value="he">{t('עברית', 'Hebrew')}</option>
              <option value="en">{t('English (אנגלית)', 'English')}</option>
              <option value="both">{t('עברית + English (הגולשים בוחרים בכפתור)', 'Hebrew + English (visitors choose with a button)')}</option>
            </select>
            <p className="text-xs text-gray-500 mt-1.5">{t('אפשר לענות על השאלות בעברית גם אם בחרתם אנגלית. אפשר להחליף שפה גם אחר כך, בהגדרות האתר.', 'You can answer the questions in Hebrew even if you chose English. You can also change the language later, in the site settings.')}</p>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('האם לקוחות קובעים אצלכם תור מראש? *', 'Do customers book appointments in advance? *')}</label>
            <div className="flex gap-3">
              {([['yes', t('כן, צריך קביעת תור', 'Yes, they book in advance')], ['no', t('לא, פשוט מגיעים', 'No, they just come in')]] as const).map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setFormData((prev) => ({ ...prev, needsBooking: value }))}
                  className={`flex-1 p-4 rounded-xl border-2 font-bold text-sm transition-all ${formData.needsBooking === value ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-gray-300'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('האם אתם מוכרים מוצרים? *', 'Do you sell products? *')}</label>
            <div className="flex gap-3">
              {([['yes', t('כן, אנחנו מוכרים מוצרים', 'Yes, we sell products')], ['no', t('לא, רק שירותים', 'No, only services')]] as const).map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setFormData((prev) => ({ ...prev, sellsProducts: value }))}
                  className={`flex-1 p-4 rounded-xl border-2 font-bold text-sm transition-all ${formData.sellsProducts === value ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-gray-300'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('מיקום / כתובת / אזורי שירות', 'Location / address / service areas')}</label>
            <input
              type="text"
              name="location"
              placeholder={t('לדוגמה: הרצל 15, תל אביב / אזור המרכז והשפלה', 'For example: 15 Herzl St, Tel Aviv / Central Israel')}
              value={formData.location}
              onChange={handleChange}
              className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('באילו ימים ושעות העסק פתוח? *', 'Which days and hours are you open? *')}</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {(t.lang === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']).map((label, d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => setHours((prev) => ({ ...prev, days: prev.days.includes(d) ? prev.days.filter((x) => x !== d) : [...prev.days, d].sort() }))}
                  className={`px-3 py-2 rounded-xl text-sm font-bold border-2 transition-all ${hours.days.includes(d) ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-500 border-gray-200'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-xs font-bold text-gray-600 mb-1">{t('פתיחה', 'Opens')}</label>
                <input type="time" value={hours.open} onChange={(e) => setHours((prev) => ({ ...prev, open: e.target.value }))} className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm" />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-bold text-gray-600 mb-1">{t('סגירה', 'Closes')}</label>
                <input type="time" value={hours.close} onChange={(e) => setHours((prev) => ({ ...prev, close: e.target.value }))} className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1.5">{t('לקוחות יוכלו לקבוע תור רק בשעות האלה. אפשר לשנות אחר כך, וגם להוסיף סגירות חד-פעמיות.', 'Customers can book only during these hours. You can change them later, and add one-time closures too.')}</p>
          </div>

          {(formData.needsBooking === 'yes' || formData.sellsProducts !== 'yes') && (
            <div>
              <label htmlFor="services-free" className="block text-sm font-bold text-gray-700 mb-1.5">{t('אילו שירותים אתם נותנים?', 'Which services do you offer?')}</label>
              <textarea
                id="services-free"
                name="services"
                rows={2}
                placeholder={t('לדוגמה: תספורות גברים וילדים, צבע ופן לנשים', 'For example: men\'s and kids\' haircuts, color and blow-dry for women')}
                value={formData.services}
                onChange={handleChange}
                aria-describedby="services-free-hint"
                className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm resize-none"
              />
              <p id="services-free-hint" className="text-xs text-gray-500 mt-1.5">{t('כתבו בחופשיות, איך שנוח לכם. ה-AI יפריד לשירותים נפרדים, ובשלב הבא תראו את הרשימה, תתקנו אם צריך ותקבעו מחיר לכל שירות.', 'Write freely, however you like. The AI will split it into separate services, and in the next step you will see the list, fix it if needed and set a price for each service.')}</p>
            </div>
          )}

          {formData.sellsProducts === 'yes' && (
            <div>
              <label htmlFor="categories-free" className="block text-sm font-bold text-gray-700 mb-1.5">{t('אילו מוצרים אתם מוכרים?', 'Which products do you sell?')}</label>
              <textarea
                id="categories-free"
                name="productCategories"
                rows={2}
                placeholder={t('לדוגמה: שמפו ומרכך, מסכות לשיער, מי מלח', 'For example: shampoo and conditioner, hair masks, salt spray')}
                value={formData.productCategories}
                onChange={handleChange}
                aria-describedby="categories-free-hint"
                className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm resize-none"
              />
              <p id="categories-free-hint" className="text-xs text-gray-500 mt-1.5">{t('כתבו בחופשיות. ה-AI יחלק לקטגוריות, ואחרי יצירת האתר ישאל כמה שאלות על כל קטגוריה ויבנה את רשימת המוצרים.', 'Write freely. The AI will sort them into categories, and after the site is created it will ask a few questions about each category and build the product list.')}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">{t('היתרון המרכזי / למה לבחור בנו?', 'Your main advantage / why choose you?')}</label>
            <input
              type="text"
              name="superpower"
              placeholder={t('לדוגמה: ניסיון של 15 שנה, יחס אישי ומחירים הוגנים', 'For example: 15 years of experience, personal service and fair prices')}
              value={formData.superpower}
              onChange={handleChange}
              className="w-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all font-medium text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-6 bg-blue-600 text-white font-extrabold py-5 rounded-2xl hover:bg-blue-700 transition-all text-lg shadow-xl shadow-blue-600/30 hover:-translate-y-1 disabled:opacity-50 flex items-center justify-center gap-3"
          >
            {isLoading ? (
              <>
                <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>{t('ה-AI יוצר את האתר שלך...', 'The AI is creating your site...')}</span>
              </>
            ) : (
              <span>{t('צור לי אתר עכשיו', 'Create my site now')}</span>
            )}
          </button>
        </form>

        {priceRows && (
          <ServicePricesStep
            rows={priceRows}
            busy={isLoading}
            onChange={setPriceRows}
            onBack={() => setPriceRows(null)}
            onConfirm={async () => {
              const rows = priceRows.filter((row) => row.name.trim());
              // אם היצירה נכשלה, החלון נשאר פתוח כדי שאפשר יהיה לנסות שוב בלי להקליד מחדש
              if (await handleGenerate(undefined, rows)) setPriceRows(null);
            }}
          />
        )}
      </div>
    </div>
  );
}