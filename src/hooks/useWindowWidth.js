import { useState, useEffect } from "react";

const VIEWPORT_BUCKET_WIDTH = {
  mobile: 375,
  tab: 768,
  desktop: 1280,
};

const getInitialWidth = () => {
  if (typeof window === "undefined") return 1280;
  const hydrateBucket = window.__ATLAS_HYDRATE_VP__;
  if (hydrateBucket && VIEWPORT_BUCKET_WIDTH[hydrateBucket]) {
    return VIEWPORT_BUCKET_WIDTH[hydrateBucket];
  }
  return window.innerWidth;
};

const useWindowWidth = () => {
  const [width, setWidth] = useState(getInitialWidth);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    if (window.__ATLAS_HYDRATE_VP__) {
      delete window.__ATLAS_HYDRATE_VP__;
    }

    let frameId = null;
    const handleResize = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      frameId = window.requestAnimationFrame(() => {
        setWidth(window.innerWidth);
        frameId = null;
      });
    };

    setWidth(window.innerWidth);
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return width;
};

export default useWindowWidth;
