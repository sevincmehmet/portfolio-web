import { lazy, Suspense, useEffect, type ComponentType } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useNavigate,
  useLocation,
  useParams,
  matchPath,
} from "react-router-dom";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { About } from "./components/About";
import { Contact } from "./components/Contact";
import { Footer } from "./components/Footer";
import Hero from "./components/Hero";
import Navbar from "./components/Navbar";
import { Projects } from "./components/Projects";
import { SectionDivider } from "./components/SectionDivider";
import { TechMarquee } from "./components/TechMarquee";
import { ModeSwitcher } from "./components/ModeSwitcher";
import { AiProjects } from "./components/AiProjects";
import { LiveProjects } from "./components/LiveProjects";
import { Experience } from "./components/Experience";
import { ArchiveProjects } from "./components/ArchiveProjects";
import { MobileTabBar } from "./components/MobileTabBar";
import { ViewProvider } from "./context/ViewContext";
import { useView } from "./context/useView";

// Proje detay sayfası ayrı parça olarak yüklenir: ana sayfanın JS'i küçük kalsın
const ProjectDetail = lazy(() =>
  import("./components/ProjectDetail").then((m) => ({
    default: m.ProjectDetail,
  })),
);

// Asistan ilk ekranla bant genişliği için yarışmasın: sayfa yüklenince iner
const pageLoaded = () =>
  new Promise<void>((resolve) => {
    if (document.readyState === "complete") resolve();
    else window.addEventListener("load", () => resolve(), { once: true });
  });

// Asistan yalnız MAS sayfalarında: diğer sayfalar kodunu indirmez.
// Parça inemezse (ör. yeni yayından sonra eski sekme) site asistansız sürer
const AgentDock = lazy<ComponentType>(() =>
  pageLoaded()
    .then(() => import("./agent/ui/AgentDock"))
    .then((m) => ({ default: m.AgentDock }))
    .catch(() => ({ default: () => null })),
);

import twinPic from "./assets/twins.jpg";
import { heroContent } from "./assets/heroData";
import {
  projectsData,
  getProject,
  isProfileId,
  tierOf,
} from "./data/projectsData";
import { aboutData } from "./data/aboutData";

// --- DİNAMİK SEKME BAŞLIĞI BİLEŞENİ ---
const DynamicTitle = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    // "/mas" ve "/mas/..." alt yolları mas profiline aittir
    const profileSegment = pathname.split("/")[1];
    const isMas = profileSegment === "mas";
    const isDas = profileSegment === "das";

    // Normal durum başlıkları
    let originalTitle = "Twin_Core | Dijital Mimari";
    if (isMas) originalTitle = "Mehmet Ali Sevinç | Product Engineer";
    if (isDas) originalTitle = "Dursun Ali Sevinç | Software Developer";

    // Proje detay sayfası: "<Proje> | MAS."
    const detailMatch = matchPath("/:profileId/proje/:slug", pathname);
    if (detailMatch && isProfileId(detailMatch.params.profileId)) {
      const project = getProject(
        detailMatch.params.profileId,
        detailMatch.params.slug,
      );
      if (project)
        originalTitle = `${project.title} | ${isMas ? "Mehmet Ali Sevinç" : "DAS."}`;
    }

    document.title = originalTitle;

    // Arama motorları için profil sayfasında kişiye özel açıklama
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (meta) {
      if (!meta.dataset.default) meta.dataset.default = meta.content;
      meta.content = isMas
        ? "Mehmet Ali Sevinç, Product Engineer: tasarım, frontend ve AI destekli geliştirme. 4 yıldır React, Next.js ve TypeScript ile ürün geliştiriyor; şu an Jollin etkinlik platformunda. Jollin, Mini-ERP ve Org Tree Asistanı projeleri."
        : meta.dataset.default;
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Sekmeden çıkılınca
        if (isMas) {
          document.title = "DAS'a mı bakacaksın? 👀";
        } else if (isDas) {
          document.title = "MAS kodu mu bozdu? 💻";
        } else {
          document.title = "Sistem Uyku Modunda 💤";
        }
      } else {
        // Sekmeye geri dönünce
        if (isMas) {
          document.title = "MAS Kontrolü Devraldı ⚡";
        } else if (isDas) {
          document.title = "DAS Kontrolü Devraldı ⚡";
        } else {
          document.title = "Bağlantı Kuruldu 🚀";
        }

        // 2 saniye sonra orijinal başlığa dön
        setTimeout(() => {
          document.title = originalTitle;
        }, 2000);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pathname]);

  return null; // Görsel bir şey render etmez, sadece arka planda çalışır
};

// --- LANDING PAGE ÖZEL NAVBAR ---
const LandingNavbar = () => {
  return (
    <nav className="absolute top-0 w-full z-50 flex justify-center pt-8 px-4 pointer-events-none">
      <div className="bg-white/[0.03] md:backdrop-blur-xl border border-white/10 rounded-full px-8 py-3 flex gap-8 items-center pointer-events-auto shadow-2xl transform-gpu">
        <span
          lang="en"
          className="font-bold text-sm tracking-widest text-amber-500 uppercase"
        >
          Twin_Core
        </span>
        <div className="w-[1px] h-4 bg-white/20"></div>
        <span className="text-[0.65rem] font-bold tracking-[0.2em] text-white/60 uppercase">
          Sivas Merkezli Dijital Mimari
        </span>
      </div>
    </nav>
  );
};

// --- EFSANEVİ LANDING PAGE (GİRİŞ KAPISI) ---
const LandingPage = () => {
  const navigation = useNavigate();
  const { viewMode, setViewMode } = useView();

  return (
    <div className="relative min-h-screen bg-[#0A0A0F] text-white overflow-hidden flex flex-col font-sans selection:bg-amber-500/30">
      {/* --- 1. PERFORMANSLI ARKA PLAN --- */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-black">
        <motion.img
          src={twinPic}
          alt="DAS ve MAS"
          className={`absolute inset-0 w-full h-full object-cover object-[center_bottom] transition-opacity duration-1000 transform-gpu
            ${viewMode === "zen" ? "opacity-20" : "opacity-85"}
          `}
        />
        <div
          className={`absolute inset-0 transition-colors duration-1000 ${viewMode === "zen" ? "bg-[#0A0A0F]/60" : "bg-transparent"}`}
        />
        <div className="absolute top-0 inset-x-0 h-[55%] bg-gradient-to-b from-[#0A0A0F] via-[#0A0A0F]/80 to-transparent transform-gpu" />
        <div className="absolute bottom-0 inset-x-0 h-1/5 bg-gradient-to-t from-[#0A0A0F] to-transparent transform-gpu" />
      </div>

      <div className="relative z-50">
        <LandingNavbar />
      </div>

      {/* --- 3. ANA İÇERİK --- */}
      <div className="relative z-30 flex-1 flex flex-col justify-start items-center w-full pt-28 md:pt-32 px-6 text-center">
        <AnimatePresence mode="wait">
          {viewMode === "vizyon" && (
            <motion.div
              key="vizyon"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="flex flex-col items-center transform-gpu"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/40 md:bg-white/5 border border-white/10 w-fit mb-4 md:backdrop-blur-md">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shadow-none md:shadow-[0_0_10px_rgba(245,158,11,0.6)]"></span>
                <span className="text-[0.6rem] font-bold text-amber-500/80 tracking-[0.2em] uppercase">
                  Çift Çekirdek Aktif
                </span>
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-7xl font-semibold tracking-tighter leading-[1.05] mb-3 text-[#F8F9FA] md:drop-shadow-2xl">
                İki Zihin.
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-amber-500">
                  Tek Vizyon.
                </span>
              </h1>
              <p className="text-sm md:text-base text-white/60 font-light max-w-xl mx-auto md:drop-shadow-lg">
                İki geliştirici, tek çatı. Beraber kurguluyor, kendi
                projelerimizde derinleşiyoruz.
              </p>
            </motion.div>
          )}

          {viewMode === "bento" && (
            <motion.div
              key="bento"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="bg-black/80 md:bg-black/40 border border-white/10 rounded-[2rem] p-6 md:p-8 md:backdrop-blur-xl shadow-none md:shadow-2xl flex flex-col items-center max-w-2xl mx-auto transform-gpu"
            >
              <p className="text-[0.6rem] font-bold tracking-[0.2em] text-[#9CA3AF] uppercase mb-3">
                Sistem Yapılandırması
              </p>
              <h1 className="text-3xl md:text-5xl font-bold tracking-tighter text-[#F8F9FA] mb-3 leading-tight">
                Ortak Mimari.
                <br />
                Farklı Disiplinler.
              </h1>
              <p className="text-white/50 font-light text-xs md:text-sm max-w-md">
                DAS ve MAS: iki yazılım geliştirici, iki ayrı portfolyo. Kimin
                neyi yaptığı projelerde.
              </p>
            </motion.div>
          )}

          {viewMode === "zen" && (
            <motion.div
              key="zen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1 }}
              className="flex flex-col items-center mt-2 md:mt-4 transform-gpu"
            >
              <h1 className="text-[12vw] md:text-[9rem] font-extralight tracking-[-0.05em] text-white/90 leading-none md:drop-shadow-2xl">
                Birlik.
              </h1>
              <div className="w-16 h-[1px] bg-white/20 my-5 md:my-6"></div>
              <p className="text-sm md:text-base font-light tracking-[0.4em] uppercase text-white/50 md:drop-shadow-lg">
                Sessiz Güç
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- PORTFOLYO SEÇİM BUTONLARI --- */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.8 }}
          className="flex flex-wrap justify-center gap-4 md:gap-8 mt-6 md:mt-8 z-30 transform-gpu"
        >
          <button
            onClick={() => {
              setViewMode("vizyon");
              navigation("/das");
            }}
            className={`px-5 py-3 md:px-8 md:py-3.5 transition-all text-xs md:text-sm font-bold tracking-wider flex items-center gap-2.5 group md:backdrop-blur-md
            ${viewMode === "zen" ? "rounded-none border-b border-cyan-500/30 hover:border-cyan-500 text-white/50 hover:text-white bg-transparent" : ""}
            ${viewMode === "bento" ? "rounded-xl bg-black/60 border border-white/10 hover:border-cyan-500/50 md:shadow-2xl" : ""}
            ${viewMode === "vizyon" ? "rounded-full bg-cyan-500/10 border border-cyan-500/20 hover:bg-cyan-500 hover:text-black md:shadow-[0_0_20px_rgba(6,182,212,0.15)]" : ""}
          `}
          >
            {viewMode !== "zen" && (
              <span
                className={`w-1.5 h-1.5 rounded-full transition-colors ${viewMode === "vizyon" ? "bg-cyan-400 group-hover:bg-black" : "bg-cyan-500"}`}
              ></span>
            )}
            DAS Portfolio
          </button>

          <button
            onClick={() => {
              setViewMode("bento");
              navigation("/mas");
            }}
            className={`px-5 py-3 md:px-8 md:py-3.5 transition-all text-xs md:text-sm font-bold tracking-wider flex items-center gap-2.5 group md:backdrop-blur-md
            ${viewMode === "zen" ? "rounded-none border-b border-amber-500/30 hover:border-amber-500 text-white/50 hover:text-white bg-transparent" : ""}
            ${viewMode === "bento" ? "rounded-xl bg-black/60 border border-white/10 hover:border-amber-500/50 md:shadow-2xl" : ""}
            ${viewMode === "vizyon" ? "rounded-full bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500 hover:text-black md:shadow-[0_0_20px_rgba(245,158,11,0.15)]" : ""}
          `}
          >
            {viewMode !== "zen" && (
              <span
                className={`w-1.5 h-1.5 rounded-full transition-colors ${viewMode === "vizyon" ? "bg-amber-400 group-hover:bg-black" : "bg-amber-500"}`}
              ></span>
            )}
            MAS Portfolio
          </button>
        </motion.div>
      </div>

      <div className="relative z-50">
        <ModeSwitcher />
      </div>
    </div>
  );
};

const PortfolioLayout = () => {
  const { profileId } = useParams();
  const { hash } = useLocation();
  const isMas = profileId === "mas";
  const profile = isMas ? "mas" : "das";
  const mas = projectsData.mas;
  const { viewMode } = useView();

  // Hash ile gelindiğinde (ör. detay sayfasından "/mas#projeler") ilgili bölüme kaydır;
  // hash yoksa sayfanın en üstünden başla
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    const id = decodeURIComponent(hash.slice(1));
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [hash, profile]);

  return (
    <div className="bg-[#0A0A0F] text-white selection:bg-amber-500/30 pb-32">
      <Navbar />
      <Hero data={heroContent[profile]} />
      <TechMarquee />
      {isMas ? (
        <>
          {/* MAS: öne çıkanlar → canlıdakiler → kariyer → AI → arşiv */}
          <Projects
            data={mas.filter((p) => tierOf(p) === "featured")}
            profileId="mas"
          />
          <SectionDivider />
          <LiveProjects data={mas.filter((p) => p.live)} profileId="mas" />
          <SectionDivider />
          <Experience profileId="mas" />
          <SectionDivider />
          <AiProjects
            data={mas.filter((p) => p.aiAgent && tierOf(p) !== "featured")}
            profileId="mas"
          />
          <SectionDivider />
          <ArchiveProjects
            data={mas.filter((p) => tierOf(p) === "archive" && !p.company)}
            profileId="mas"
          />
          <SectionDivider />
        </>
      ) : (
        <>
          <Projects data={projectsData[profile]} profileId={profile} />
          <SectionDivider />
          <LiveProjects
            data={projectsData[profile].filter((p) => p.live)}
            profileId={profile}
          />
          <SectionDivider />
          <Experience profileId="das" />
          <SectionDivider />
        </>
      )}
      <About data={aboutData[profile]} />
      {/* Vizyon'da Hakkımda gösterilmiyor (yerini Kariyer Geçmişi alır); çift ayraç olmasın */}
      {viewMode !== "vizyon" && <SectionDivider />}
      <Contact />
      <SectionDivider />
      <Footer />

      <ModeSwitcher />
      <MobileTabBar profileId={profile} />

      <div className="fixed inset-0 pointer-events-none z-0 hidden md:block">
        <div className="absolute top-[20%] right-[-10%] w-[40vw] h-[40vw] bg-amber-500/[0.02] blur-[120px] rounded-full transform-gpu" />
        <div className="absolute bottom-[20%] left-[-10%] w-[40vw] h-[40vw] bg-cyan-500/[0.02] blur-[120px] rounded-full transform-gpu" />
      </div>
    </div>
  );
};

const MasAgent = () => {
  const { pathname } = useLocation();
  const isMasPage =
    matchPath("/mas", pathname) ?? matchPath("/mas/proje/:slug", pathname);
  if (!isMasPage) return null;
  return (
    <Suspense fallback={null}>
      <AgentDock />
    </Suspense>
  );
};

// --- ANA UYGULAMA ---
function App() {
  return (
    <Router>
      {/* Varsayılan görünüm adrese göre değişir; bu yüzden Router'ın içinde */}
      <ViewProvider>
        {/* İşletim sisteminde "hareketi azalt" açıksa Framer Motion animasyonları sadeleşir */}
        <MotionConfig reducedMotion="user">
          {/* Router'ın içi, useLocation'ı çağırabilmemiz için güvenli bölge */}
          <DynamicTitle />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/:profileId" element={<PortfolioLayout />} />
            <Route
              path="/:profileId/proje/:slug"
              element={
                <Suspense
                  fallback={<div className="min-h-screen bg-[#0A0A0F]" />}
                >
                  <ProjectDetail />
                </Suspense>
              }
            />
          </Routes>
          {/* Sayfaların kardeşi: kendi durumu değişince hiçbir bölüm yeniden çizilmez */}
          <MasAgent />
        </MotionConfig>
      </ViewProvider>
    </Router>
  );
}

export default App;
