import React, { useState, useEffect, useCallback } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { IconButton } from "@mui/material";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import "./CustomCarousel.css";

const getArrowButtonSx = (side, isDisabled) => ({
  position: "absolute",
  top: "50%",
  [side]: 16,
  transform: "translateY(-50%)",
  zIndex: 3,
  width: 40,
  height: 40,
  backgroundColor: "rgba(255, 255, 255, 0.9)",
  backdropFilter: "blur(8px)",
  color: "#1e293b",
  boxShadow: 4,
  opacity: isDisabled ? 0.3 : 0.85,
  transition: "all 0.2s ease",
  "&:hover": {
    opacity: isDisabled ? 0.3 : 1,
    backgroundColor: "#ffffff",
    boxShadow: "0 6px 16px rgba(0,0,0,0.15)",
  },
  "&.Mui-disabled": {
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    color: "#1e293b",
    opacity: 0.3,
  },
  "&:focus-visible": {
    outline: "2px solid #0f172a",
    outlineOffset: 2,
  },
});

const CustomCarousel = ({
  children,
  className = "",
  slideClassName = "",
  slideStyle = {},
  slideBasis,
  slideGap,
  showArrows = true,
  showDots = true,
  dotColor,
  autoPlay = false,
  autoPlayInterval = 5000,
  loop = true,
  startIndex = 0,
  options = {},
  plugins = [],
  clickableSlides = false,
  onSlideClick,
  onSelectIndex,
  apiRef,
  fillHeight = false,
  ...props
}) => {
  const autoplayPlugin = React.useMemo(() => {
    if (!autoPlay) return null;
    return Autoplay({
      delay: autoPlayInterval,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    });
  }, [autoPlay, autoPlayInterval]);

  const emblaPlugins = React.useMemo(() => {
    return autoplayPlugin ? [autoplayPlugin, ...plugins] : [...plugins];
  }, [autoplayPlugin, plugins]);

  const emblaOptions = React.useMemo(() => {
    return { loop, startIndex, ...options };
  }, [loop, startIndex, options]);

  const [emblaRef, emblaApi] = useEmblaCarousel(emblaOptions, emblaPlugins);

  const [selectedIndex, setSelectedIndex] = useState(startIndex);
  const [scrollSnaps, setScrollSnaps] = useState([]);
  const [prevBtnDisabled, setPrevBtnDisabled] = useState(true);
  const [nextBtnDisabled, setNextBtnDisabled] = useState(true);

  useEffect(() => {
    if (!emblaApi) return;
    if (typeof apiRef === "function") {
      apiRef(emblaApi);
    } else if (apiRef && typeof apiRef === "object") {
      apiRef.current = emblaApi;
    }
  }, [emblaApi, apiRef]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const scrollTo = useCallback(
    (index) => {
      if (emblaApi) emblaApi.scrollTo(index);
    },
    [emblaApi]
  );

  const onSelect = useCallback((api) => {
    if (!api) return;
    const index = api.selectedScrollSnap();
    setSelectedIndex(index);
    setPrevBtnDisabled(!api.canScrollPrev());
    setNextBtnDisabled(!api.canScrollNext());
    if (onSelectIndex) {
      onSelectIndex(index);
    }
  }, [onSelectIndex]);

  useEffect(() => {
    if (!emblaApi) return;

    setScrollSnaps(emblaApi.scrollSnapList());
    onSelect(emblaApi);

    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);

    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  const slides = React.Children.toArray(children).filter(Boolean);

  const containerStyle = React.useMemo(() => {
    const style = {};
    if (slideGap) {
      style.marginLeft = `calc(-1 * ${slideGap})`;
    }
    return style;
  }, [slideGap]);

  const computedSlideStyle = React.useMemo(() => {
    const style = { ...slideStyle };
    if (slideGap) {
      style.paddingLeft = slideGap;
    }
    if (slideBasis) {
      style.flex = `0 0 ${slideBasis}`;
      style.maxWidth = slideBasis;
    }
    return style;
  }, [slideBasis, slideGap, slideStyle]);

  const handleSlideClick = (index, event) => {
    if (onSlideClick) {
      onSlideClick(index, event);
    } else if (clickableSlides) {
      scrollTo(index);
    }
  };

  return (
    <div
      className={`embla-wrapper carousel ${fillHeight ? "fill-height" : ""} ${className}`}
      {...props}
    >
      <div className="embla" ref={emblaRef}>
        <div className="embla__container" style={containerStyle}>
          {slides.map((child, index) => (
            <div
              className={`embla__slide ${slideClassName}`}
              style={computedSlideStyle}
              key={index}
              onClick={(e) => handleSlideClick(index, e)}
            >
              {child}
            </div>
          ))}
        </div>
      </div>

      {showArrows && slides.length > 1 && (
        <>
          <IconButton
            type="button"
            aria-label="이전 슬라이드"
            disabled={prevBtnDisabled && !loop}
            sx={getArrowButtonSx("left", prevBtnDisabled && !loop)}
            onClick={scrollPrev}
          >
            <NavigateBeforeIcon sx={{ width: 32, height: 32 }} />
          </IconButton>

          <IconButton
            type="button"
            aria-label="다음 슬라이드"
            disabled={nextBtnDisabled && !loop}
            sx={getArrowButtonSx("right", nextBtnDisabled && !loop)}
            onClick={scrollNext}
          >
            <NavigateNextIcon sx={{ width: 32, height: 32 }} />
          </IconButton>
        </>
      )}

      {showDots && scrollSnaps.length > 1 && (
        <div
          className="embla__dots"
          role="group"
          aria-label="슬라이드 인디케이터"
          style={dotColor ? { "--embla-dot-active": dotColor } : undefined}
        >
          {scrollSnaps.map((_, index) => {
            const isSelected = index === selectedIndex;
            return (
              <button
                key={index}
                type="button"
                aria-label={`${index + 1}번 슬라이드로 이동`}
                aria-current={isSelected ? "true" : undefined}
                onClick={() => scrollTo(index)}
                className={`embla__dot ${isSelected ? "embla__dot--selected" : ""}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CustomCarousel;
