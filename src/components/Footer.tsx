import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { useLocation } from "react-router-dom";

interface FooterProps {
  className?: string;
}

export default function Footer({ className = "" }: FooterProps) {
  const location = useLocation();
  const isClientPage = location.pathname.startsWith('/order');
  const [isIntroActive, setIsIntroActive] = useState(isClientPage);
  const [isModalActive, setIsModalActive] = useState(false);

  useEffect(() => {
    // Check if the intro-active indicator is already in document
    const bodyHasIntro = document.body.classList.contains('intro-active') || !!document.querySelector('.intro-active');
    const bodyHasModal = document.body.classList.contains('modal-active') || !!document.querySelector('.modal-active');
    setIsIntroActive(bodyHasIntro);
    setIsModalActive(bodyHasModal);

    const handleIntroChange = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      setIsIntroActive(customEvent.detail);
    };

    const handleModalChange = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      setIsModalActive(customEvent.detail);
    };

    window.addEventListener('intro-change', handleIntroChange);
    window.addEventListener('modal-state-change', handleModalChange);
    
    return () => {
      window.removeEventListener('intro-change', handleIntroChange);
      window.removeEventListener('modal-state-change', handleModalChange);
    };
  }, [location.pathname, isClientPage]);

  if (isClientPage && (isIntroActive || isModalActive)) {
    return null;
  }

  return (
    <footer className={`w-full pt-8 ${isClientPage ? 'pb-48' : 'py-8'} flex flex-col items-center justify-center gap-4 ${className}`}>
      {isClientPage && (
        <div 
          className="flex flex-col items-center justify-center text-center mb-24 md:mb-28 px-10 py-6 rounded-[2.2rem] border border-white/20 bg-primary/80 backdrop-blur-md shadow-2xl gap-2 w-[90%] max-w-sm mx-auto"
          style={{
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
        >
          <p className="serif-italic text-white text-[16px] md:text-[20px] tracking-wide font-medium">
            Any questions: 323 403-7650
          </p>
          <p className="serif-italic text-accent text-[16px] md:text-[20px] tracking-wide font-medium">
            @raizzhomemade
          </p>
        </div>
      )}
      <div className="flex flex-col items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.4em] text-white/50 font-sans font-medium">
          DEVELOPED BY
        </p>
        <a 
          href="https://www.easybyzcreator.com" 
          target="_blank" 
          rel="noopener noreferrer"
          className="group transition-all duration-700"
        >
          <motion.img 
            src="https://i.ibb.co/Xf0T4snH/patitour-2026-01-27-T112542-860.png" 
            alt="Easy Byz Creator" 
            className="h-20 md:h-24 opacity-90 group-hover:opacity-100 transition-all duration-700"
            style={{ filter: "brightness(0) invert(1)" }}
            referrerPolicy="no-referrer"
          />
        </a>
      </div>
    </footer>
  );
}
