/**
 * @file Structured multilingual translation dictionaries for English, Hindi, and Marathi.
 * Designed for easy extension to additional Indian languages without paid APIs.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import type { SupportedLocale } from "@/config/app";

export interface TranslationDictionary {
  appName: string;
  tagline: string;
  attribution: string;
  nav: {
    map: string;
    statistics: string;
    routes: string;
    emergency: string;
    report: string;
    advisories: string;
    methodology: string;
    sources: string;
    coverage: string;
    about: string;
    creator: string;
    settings: string;
    admin: string;
  };
  safetyModes: {
    womens_safety: string;
    general_public_safety: string;
    environmental: string;
  };
  riskBands: {
    green: string;
    yellow: string;
    orange: string;
    red: string;
    grey: string;
  };
  confidence: {
    high: string;
    moderate: string;
    low: string;
    insufficient: string;
  };
  emergency: {
    buttonLabel: string;
    call112: string;
    policeStations: string;
    hospitals: string;
    copyLocation: string;
    shareLocation: string;
    disclaimer: string;
  };
  messages: {
    insufficientData: string;
    offlineNotice: string;
    locationDenied: string;
    loadingMap: string;
    searchPlaceholder: string;
    webglFallback: string;
  };
  settings: {
    title: string;
    language: string;
    theme: string;
    lowBandwidth: string;
    reducedMotion: string;
  };
}

export const DICTIONARIES: Record<SupportedLocale, TranslationDictionary> = {
  en: {
    appName: "RakshaMap",
    tagline: "Navigate India with Confidence",
    attribution: "Designed and Developed by Atharv Hatwar",
    nav: {
      map: "Safety Map",
      statistics: "Statistics",
      routes: "Routes",
      emergency: "Emergency",
      report: "Report",
      advisories: "Advisories",
      methodology: "Methodology",
      sources: "Data Sources",
      coverage: "Data Coverage",
      about: "About",
      creator: "Creator",
      settings: "Settings",
      admin: "Admin",
    },
    safetyModes: {
      womens_safety: "Women's Safety",
      general_public_safety: "General Public Safety",
      environmental: "Environmental Safety",
    },
    riskBands: {
      green: "Lower documented risk with sufficient evidence",
      yellow: "Moderate documented risk",
      orange: "Elevated documented risk",
      red: "High documented risk",
      grey: "Insufficient reliable data",
    },
    confidence: {
      high: "High confidence (official multi-period verified records)",
      moderate: "Moderate confidence (official district/city aggregates)",
      low: "Low confidence (limited or older reporting periods)",
      insufficient: "Insufficient data to classify reliably",
    },
    emergency: {
      buttonLabel: "SOS / 112",
      call112: "Call National Emergency 112",
      policeStations: "Nearby Police Stations",
      hospitals: "Nearby Hospitals",
      copyLocation: "Copy Current Coordinates",
      shareLocation: "Share Live Location",
      disclaimer:
        "RakshaMap opens your device dialer or share sheet only on your explicit tap. It never automatically contacts authorities.",
    },
    messages: {
      insufficientData: "Insufficient verified data available for this location.",
      offlineNotice: "You are offline. Viewing cached safety shell; live map updates paused.",
      locationDenied: "Location permission was denied. Search or tap any place on the map instead.",
      loadingMap: "Loading interactive India safety map...",
      searchPlaceholder: "Search city, district, street, or PIN code in India...",
      webglFallback: "WebGL 3D unavailable on this device. Switched to lightweight 2D safety view.",
    },
    settings: {
      title: "Application Settings",
      language: "Interface Language",
      theme: "Color Theme",
      lowBandwidth: "Low-Bandwidth Mode",
      reducedMotion: "Reduced Motion",
    },
  },
  hi: {
    appName: "रक्षामैप (RakshaMap)",
    tagline: "विश्वास के साथ भारत की यात्रा करें",
    attribution: "अथर्व हटवार द्वारा डिज़ाइन और विकसित",
    nav: {
      map: "सुरक्षा मानचित्र",
      statistics: "आँकड़े",
      routes: "मार्ग तुलना",
      emergency: "आपातकालीन",
      report: "रिपोर्ट करें",
      advisories: "सरकारी सलाह",
      methodology: "कार्यप्रणाली",
      sources: "डेटा स्रोत",
      coverage: "डेटा कवरेज",
      about: "परिचय",
      creator: "निर्माता",
      settings: "सेटिंग्स",
      admin: "प्रशासन",
    },
    safetyModes: {
      womens_safety: "महिला सुरक्षा",
      general_public_safety: "सामान्य जन सुरक्षा",
      environmental: "पर्यावरणीय सुरक्षा",
    },
    riskBands: {
      green: "पर्याप्त प्रमाण के साथ कम दर्ज जोखिम",
      yellow: "मध्यम दर्ज जोखिम",
      orange: "उच्च-मध्यम दर्ज जोखिम",
      red: "उच्च दर्ज जोखिम",
      grey: "अपर्याप्त विश्वसनीय डेटा",
    },
    confidence: {
      high: "उच्च विश्वसनीयता (आधिकारिक सत्यापित रिकॉर्ड)",
      moderate: "मध्यम विश्वसनीयता (जिला/शहर आँकड़े)",
      low: "कम विश्वसनीयता (सीमित या पुराने आँकड़े)",
      insufficient: "वर्गीकरण के लिए अपर्याप्त डेटा",
    },
    emergency: {
      buttonLabel: "आपातकालीन 112",
      call112: "राष्ट्रीय आपातकालीन 112 पर कॉल करें",
      policeStations: "नज़दीकी पुलिस स्टेशन",
      hospitals: "नज़दीकी अस्पताल",
      copyLocation: "वर्तमान लोकेशन कॉपी करें",
      shareLocation: "लोकेशन साझा करें",
      disclaimer:
        "रक्षामैप केवल आपके क्लिक पर ही डायलर या शेयर विकल्प खोलता है। यह स्वचालित रूप से कॉल नहीं करता।",
    },
    messages: {
      insufficientData: "इस स्थान के लिए पर्याप्त सत्यापित डेटा उपलब्ध नहीं है।",
      offlineNotice: "आप ऑफ़लाइन हैं। सहेजा गया डेटा दिखाया जा रहा है।",
      locationDenied: "लोकेशन अनुमति अस्वीकृत है। कृपया शहर या जिला खोजें।",
      loadingMap: "भारत सुरक्षा मानचित्र लोड हो रहा है...",
      searchPlaceholder: "भारत में शहर, जिला, सड़क या पिन कोड खोजें...",
      webglFallback: "इस डिवाइस पर 3D WebGL उपलब्ध नहीं है। हल्का 2D दृश्य सक्रिय है।",
    },
    settings: {
      title: "ऐप सेटिंग्स",
      language: "भाषा",
      theme: "थीम",
      lowBandwidth: "कम डेटा मोड",
      reducedMotion: "कम एनीमेशन",
    },
  },
  mr: {
    appName: "रक्षामॅप (RakshaMap)",
    tagline: "आत्मविश्वासाने भारताचा प्रवास करा",
    attribution: "अथर्व हटवार यांनी डिझाइन व विकसित केले",
    nav: {
      map: "सुरक्षा नकाशा",
      statistics: "आकडेवारी",
      routes: "मार्ग तुलना",
      emergency: "आणीबाणी",
      report: "तक्रार नोंदवा",
      advisories: "अधिकृत सूचना",
      methodology: "पद्धत",
      sources: "डेटा स्रोत",
      coverage: "डेटा व्याप्ती",
      about: "माहिती",
      creator: "निर्माता",
      settings: "सेटिंग्ज",
      admin: "प्रशासन",
    },
    safetyModes: {
      womens_safety: "महिला सुरक्षा",
      general_public_safety: "सार्वजनिक सुरक्षा",
      environmental: "पर्यावरणीय सुरक्षा",
    },
    riskBands: {
      green: "पुरेशा पुराव्यासह कमी नोंदवलेला धोका",
      yellow: "मध्यम नोंदवलेला धोका",
      orange: "वाढीव नोंदवलेला धोका",
      red: "उच्च नोंदवलेला धोका",
      grey: "अपुरा विश्वसनीय डेटा",
    },
    confidence: {
      high: "उच्च विश्वासार्हता (अधिकृत पडताळलेली आकडेवारी)",
      moderate: "मध्यम विश्वासार्हता (जिल्हा/शहर आकडेवारी)",
      low: "कमी विश्वासार्हता (मर्यादित किंवा जुना डेटा)",
      insufficient: "वर्गीकरणासाठी अपुरा डेटा",
    },
    emergency: {
      buttonLabel: "आणीबाणी 112",
      call112: "राष्ट्रीय आणीबाणी 112 वर कॉल करा",
      policeStations: "जवळची पोलीस ठाणी",
      hospitals: "जवळची रुग्णालये",
      copyLocation: "सध्याचे स्थान कॉपी करा",
      shareLocation: "स्थान शेअर करा",
      disclaimer:
        "रक्षामॅप केवळ तुमच्या क्लिकवरच डायलर किंवा शेअर पर्याय उघडतो. तो आपोआप कॉल करत नाही.",
    },
    messages: {
      insufficientData: "या ठिकाणासाठी पुरेसा पडताळलेला डेटा उपलब्ध नाही.",
      offlineNotice: "तुम्ही ऑफलाइन आहात. जतन केलेली माहिती दिसत आहे.",
      locationDenied: "लोकेशन परवानगी नाकारली आहे. कृपया शहर किंवा जिल्हा शोधा.",
      loadingMap: "भारताचा सुरक्षा नकाशा लोड होत आहे...",
      searchPlaceholder: "भारतातील शहर, जिल्हा, रस्ता किंवा पिन कोड शोधा...",
      webglFallback: "या डिव्हाइसवर 3D WebGL उपलब्ध नाही. हलका 2D नकाशा सुरू आहे.",
    },
    settings: {
      title: "अॅप सेटिंग्ज",
      language: "भाषा",
      theme: "थीम",
      lowBandwidth: "कमी इंटरनेट मोड",
      reducedMotion: "कमी अ‍ॅनिमेशन",
    },
  },
};

export function getDictionary(locale: string | undefined): TranslationDictionary {
  if (locale === "hi") return DICTIONARIES.hi;
  if (locale === "mr") return DICTIONARIES.mr;
  return DICTIONARIES.en;
}

