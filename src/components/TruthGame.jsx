import React, { useState, useEffect, useRef, useCallback } from 'react';

// Configuration for WhatsApp redirection
const WHATSAPP_MSG_YES = "Haan sach bol raha hoon 😂";
const WHATSAPP_MSG_TRUTH = "Haan sach bolunga ❤️😂";
const WHATSAPP_MSG_CLICKED_NO = "Haan sach bolunga ❤️😂"; // Same or similar message for edge-case

export default function TruthGame() {
  const [stage, setStage] = useState('question'); // 'question' | 'escaping' | 'truth' | 'redirecting'
  const [noPosition, setNoPosition] = useState({ x: 0, y: 0 });
  const [isEscaping, setIsEscaping] = useState(false);
  const [escapeStartTime, setEscapeStartTime] = useState(null);
  const [redirectMsg, setRedirectMsg] = useState("");

  const cardRef = useRef(null);
  const yesButtonRef = useRef(null);
  const noButtonRef = useRef(null);
  const cursorRef = useRef({ x: 0, y: 0 });

  const THRESHOLD_DISTANCE = 100; // pixels
  const ESCAPE_DURATION = 3000; // 3 seconds

  const whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER;
  const isEnvConfigured = whatsappNumber && whatsappNumber.replace(/\D/g, '').length >= 10;

  // Safe escape positioning function
  const escapeButton = useCallback(() => {
    if (stage === 'redirecting' || stage === 'truth') return;

    // Start timer on first escape attempt
    if (!escapeStartTime) {
      setEscapeStartTime(Date.now());
      setStage('escaping');
    }

    const padding = 24;
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Get current dimensions or fall back
    const noRect = noButtonRef.current ? noButtonRef.current.getBoundingClientRect() : { width: 120, height: 45 };
    const noWidth = noRect.width;
    const noHeight = noRect.height;

    const cardRect = cardRef.current ? cardRef.current.getBoundingClientRect() : null;
    const yesRect = yesButtonRef.current ? yesButtonRef.current.getBoundingClientRect() : null;

    let nextX = 0;
    let nextY = 0;
    let attempts = 0;
    let found = false;

    while (attempts < 50 && !found) {
      // Bounded random coordinates
      nextX = Math.random() * (w - noWidth - padding * 2) + padding;
      nextY = Math.random() * (h - noHeight - padding * 2) + padding;

      const proposedRect = {
        left: nextX,
        right: nextX + noWidth,
        top: nextY,
        bottom: nextY + noHeight
      };

      // Ensure it doesn't overlap the Yes button
      const overlapsYes = yesRect && !(
        proposedRect.right < yesRect.left - 40 ||
        proposedRect.left > yesRect.right + 40 ||
        proposedRect.bottom < yesRect.top - 40 ||
        proposedRect.top > yesRect.bottom + 40
      );

      // Avoid overlapping with the Card on desktop/large screens
      const isLargeScreen = w > 600 && h > 600;
      const overlapsCard = isLargeScreen && cardRect && !(
        proposedRect.right < cardRect.left - 20 ||
        proposedRect.left > cardRect.right + 20 ||
        proposedRect.bottom < cardRect.top - 20 ||
        proposedRect.top > cardRect.bottom + 20
      );

      // Avoid spawning directly under pointer
      const distToCursor = Math.hypot(
        (nextX + noWidth / 2) - cursorRef.current.x,
        (nextY + noHeight / 2) - cursorRef.current.y
      );
      const isTooCloseToCursor = distToCursor < 120;

      if (!overlapsYes && !overlapsCard && !isTooCloseToCursor) {
        found = true;
      }
      attempts++;
    }

    // Fallback if no clean position found
    if (!found) {
      nextX = Math.random() * (w - noWidth - padding * 2) + padding;
      nextY = Math.random() * (h - noHeight - padding * 2) + padding;
    }

    setNoPosition({ x: nextX, y: nextY });
    setIsEscaping(true);
  }, [stage, escapeStartTime]);

  // Redirect to WhatsApp helper
  const openWhatsApp = (message) => {
    if (!isEnvConfigured) {
      console.error("VITE_WHATSAPP_NUMBER is missing or invalid in .env!");
      return;
    }
    const sanitized = whatsappNumber.replace(/\D/g, '');
    const encodedMsg = encodeURIComponent(message);
    const url = `https://wa.me/${sanitized}?text=${encodedMsg}`;
    window.location.href = url;
  };

  // Handle Yes click
  const handleYes = () => {
    setRedirectMsg("Redirecting to WhatsApp... 😇");
    setStage('redirecting');
    setTimeout(() => {
      openWhatsApp(WHATSAPP_MSG_YES);
    }, 800);
  };

  // Handle Truth click
  const handleTruth = () => {
    setRedirectMsg("Redirecting to WhatsApp... ❤️");
    setStage('redirecting');
    setTimeout(() => {
      openWhatsApp(WHATSAPP_MSG_TRUTH);
    }, 800);
  };

  // Handle edge-case No click/tap
  const handleNoClick = (e) => {
    e.preventDefault();
    setRedirectMsg("Mujhe pata tha 😂 Chal sach bol!");
    setStage('redirecting');
    setTimeout(() => {
      openWhatsApp(WHATSAPP_MSG_CLICKED_NO);
    }, 1500);
  };

  // Tracking pointer approach on desktop
  useEffect(() => {
    const handlePointerMove = (e) => {
      cursorRef.current = { x: e.clientX, y: e.clientY };

      if (stage !== 'question' && stage !== 'escaping') return;

      if (!noButtonRef.current) return;
      const rect = noButtonRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dist = Math.hypot(e.clientX - centerX, e.clientY - centerY);
      if (dist < THRESHOLD_DISTANCE) {
        escapeButton();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [stage, escapeStartTime, escapeButton]);

  // Recalculate position on resize if currently escaping
  useEffect(() => {
    const handleResize = () => {
      if (isEscaping) {
        escapeButton();
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isEscaping, escapeButton]);

  // 3-second escape timer
  useEffect(() => {
    if (!escapeStartTime) return;

    let rafId;
    const checkTimer = () => {
      const elapsed = Date.now() - escapeStartTime;
      if (elapsed >= ESCAPE_DURATION) {
        setStage('truth');
        setIsEscaping(false);
      } else {
        rafId = requestAnimationFrame(checkTimer);
      }
    };

    rafId = requestAnimationFrame(checkTimer);
    return () => cancelAnimationFrame(rafId);
  }, [escapeStartTime]);

  return (
    <div className="game-container">
      {/* Dev warning banner if env is missing */}
      {!isEnvConfigured && (
        <div className="dev-banner" role="alert">
          <strong>Developer Notice:</strong> <code>VITE_WHATSAPP_NUMBER</code> is missing or invalid in <code>.env</code>. WhatsApp redirect will fail.
        </div>
      )}

      {stage === 'redirecting' ? (
        <div className="card redirect-card">
          <div className="emoji-pulse">📱</div>
          <h2>{redirectMsg}</h2>
          <div className="spinner"></div>
        </div>
      ) : (
        <div 
          ref={cardRef} 
          className={`card ${stage === 'truth' ? 'truth-stage' : 'question-stage'}`}
        >
          {stage === 'truth' ? (
            <>
              <div className="card-emoji">😏</div>
              <h1 className="title fade-in">Sach bolega?? 😏</h1>
              
              <div className="button-group single-btn-group">
                <button
                  type="button"
                  onClick={handleTruth}
                  className="btn btn-yes pulse-animation"
                  aria-label="Haan, sach bolunga"
                >
                  Haan, sach bolunga ❤️
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="card-emoji bounce-animation">👀</div>
              <h1 className="title">Tu jhut bol raha hai na?? 👀</h1>
              
              <div className="button-group">
                <button
                  ref={yesButtonRef}
                  type="button"
                  onClick={handleYes}
                  className="btn btn-yes"
                  aria-label="Yes"
                >
                  Yes 😇
                </button>

                {/* Placeholder button to maintain card layout while the real button escapes */}
                {isEscaping && (
                  <button 
                    type="button" 
                    className="btn btn-no placeholder-btn" 
                    aria-hidden="true"
                    disabled
                  >
                    No 😏
                  </button>
                )}

                {/* The actual No button */}
                <button
                  ref={noButtonRef}
                  type="button"
                  onPointerDown={() => {
                    escapeButton();
                  }}
                  onPointerEnter={() => {
                    escapeButton();
                  }}
                  onFocus={escapeButton}
                  onClick={handleNoClick}
                  className={`btn btn-no ${isEscaping ? 'escaping-active' : ''}`}
                  style={isEscaping ? {
                    position: 'fixed',
                    left: `${noPosition.x}px`,
                    top: `${noPosition.y}px`,
                    zIndex: 9999,
                    touchAction: 'none'
                  } : {}}
                  aria-label="No"
                >
                  No 😏
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
