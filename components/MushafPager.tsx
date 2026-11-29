import React, { memo, useCallback, useMemo, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Virtual } from 'swiper/modules';
import type { Swiper as SwiperClass } from 'swiper';
import 'swiper/css/virtual';
import 'swiper/css';
import { TOTAL_PAGES } from '../constants';
import { setSwipeActive } from '../utils/swipeStore';

const modules = [Virtual];
const pages = Array.from({ length: TOTAL_PAGES }, (_, index) => index + 1);
// Keep two mounted pages on either side. More distant pages can prefetch
// their resources without building extra glyph and shadow trees.
const virtual = { enabled: true, addSlidesBefore: 1, addSlidesAfter: 1 };
const resetSwipe = () => setSwipeActive(false);

interface MushafPagerProps {
  pageRef: React.RefObject<number>;
  isLandscapeMode: boolean;
  onSwiper: (swiper: SwiperClass) => void;
  onFlipStart: () => void;
  onFlipEnd: (swiper: SwiperClass) => void;
  renderPage: (page: number) => React.ReactNode;
}

export default memo(function MushafPager({
  pageRef, isLandscapeMode, onSwiper, onFlipStart, onFlipEnd, renderPage,
}: MushafPagerProps) {
  const [initialPage] = useState(() => pageRef.current);
  const slides = useMemo(() => pages.map(page => (
    <SwiperSlide key={page} virtualIndex={page - 1} className="w-full h-full flex items-start justify-center">
      {renderPage(page)}
    </SwiperSlide>
  )), [renderPage]);

  const handleTouchEnd = useCallback((swiper: SwiperClass) => {
    requestAnimationFrame(() => {
      if (!swiper.destroyed && !swiper.animating) onFlipEnd(swiper);
    });
  }, [onFlipEnd]);

  return (
    <Swiper
      dir="rtl"
      modules={modules}
      onSwiper={onSwiper}
      onBeforeDestroy={resetSwipe}
      onSlideChangeTransitionStart={onFlipStart}
      onSliderFirstMove={onFlipStart}
      onTransitionEnd={onFlipEnd}
      onTouchEnd={handleTouchEnd}
      virtual={virtual}
      initialSlide={Math.max(0, initialPage - 1)}
      updateOnWindowResize={false}
      resizeObserver={false}
      speed={260}
      className="w-full h-full flex-1"
      resistance={true}
      resistanceRatio={0.85}
      touchAngle={35}
      touchMoveStopPropagation={false}
      simulateTouch={true}
      style={{ touchAction: isLandscapeMode ? 'pan-y' : 'pan-x' }}
    >
      {slides}
    </Swiper>
  );
});
